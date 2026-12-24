import { screen, fireEvent, render } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { createStore } from '../store';
import NoteEditor from '../pages/NoteEditor';
import Profile from '../pages/Profile';
import Landing from '../pages/Landing';
import NotFound from '../pages/NotFound';
import AppShell from '../components/layout/AppShell';
import { renderWithProviders, makeNote, jsonResponse } from './testUtils';

jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() } }));

// The real TipTap editor needs browser layout APIs; a textarea stands in for it in unit tests.
jest.mock('../components/RichEditor', () => ({
  __esModule: true,
  default: ({ content, onChange }) => (
    <textarea aria-label="Note content" value={content}
      onChange={(e) => onChange({ html: `<p>${e.target.value}</p>`, text: e.target.value })} />
  ),
}));

const mockSocket = { on: jest.fn(), disconnect: jest.fn() };
jest.mock('socket.io-client', () => ({ io: jest.fn(() => mockSocket) }));

const signedIn = { auth: { user: { id: 1, name: 'Sara Ali', email: 'sara@test.dev' }, status: 'authenticated', submitting: false, error: null } };

const routeFetch = (routes) => jest.fn((url, opts = {}) => {
  const key = `${opts.method || 'GET'} ${url.split('?')[0]}`;
  return routes[key] ? routes[key](url, opts) : jsonResponse({ success: false, error: { message: `No mock for ${key}` } }, 404);
});

/** NoteEditor uses useBlocker, which needs a data router. */
const renderEditor = (path, routes) => {
  global.fetch = routeFetch(routes);
  const store = createStore(signedIn);
  const router = createMemoryRouter([
    { path: '/notes/new', element: <NoteEditor /> },
    { path: '/notes/:id', element: <NoteEditor /> },
    { path: '/dashboard', element: <div>Dashboard page</div> },
  ], { initialEntries: [path] });
  render(<Provider store={store}><RouterProvider router={router} /></Provider>);
  return { store, router };
};

const tagsRoute = { 'GET /api/notes/tags': () => jsonResponse({ success: true, data: { tags: [] } }) };

afterEach(() => { delete global.fetch; jest.clearAllMocks(); });

describe('NoteEditor', () => {
  test('requires a title before saving', async () => {
    renderEditor('/notes/new', tagsRoute);
    fireEvent.click(await screen.findByRole('button', { name: 'Create note' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Give your note a title');
    expect(global.fetch).not.toHaveBeenCalledWith('/api/notes', expect.anything());
  });

  test('creates a note with content, colour and tags, then returns to the dashboard', async () => {
    const create = jest.fn((_url, opts) => jsonResponse({ success: true, data: { note: makeNote({ id: 9, ...JSON.parse(opts.body) }) } }, 201));
    renderEditor('/notes/new', { ...tagsRoute, 'POST /api/notes': create });
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Weekend plan' } });
    fireEvent.change(await screen.findByLabelText('Note content'), { target: { value: 'hike and read' } });
    fireEvent.click(screen.getByRole('radio', { name: 'green' }));
    const tagInput = screen.getByLabelText('Add tag');
    fireEvent.change(tagInput, { target: { value: 'life' } });
    fireEvent.keyDown(tagInput, { key: 'Enter' });
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
    expect(screen.getByText(/3 words/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Create note' }));
    expect(await screen.findByText('Dashboard page')).toBeInTheDocument();
    expect(JSON.parse(create.mock.calls[0][1].body)).toEqual({
      title: 'Weekend plan', content: '<p>hike and read</p>', color: 'green', isPinned: false, tags: ['life'],
    });
  });

  test('loads an existing note and saves changes with PUT', async () => {
    const update = jest.fn((_url, opts) => jsonResponse({ success: true, data: { note: makeNote(JSON.parse(opts.body)) } }));
    renderEditor('/notes/1', {
      ...tagsRoute,
      'GET /api/notes/1': () => jsonResponse({ success: true, data: { note: makeNote() } }),
      'PUT /api/notes/1': update,
    });
    const title = await screen.findByLabelText('Title');
    expect(title).toHaveValue('Groceries');
    fireEvent.change(title, { target: { value: 'Groceries (weekly)' } });
    fireEvent.click(screen.getByRole('button', { name: 'Pin note' }));
    fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    expect(await screen.findByText('Dashboard page')).toBeInTheDocument();
    expect(JSON.parse(update.mock.calls[0][1].body)).toMatchObject({ title: 'Groceries (weekly)', isPinned: true });
  });

  test('asks before discarding unsaved changes', async () => {
    renderEditor('/notes/new', tagsRoute);
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Draft' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('Discard changes?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
    expect(await screen.findByText('Dashboard page')).toBeInTheDocument();
  });

  test('redirects when the note does not exist', async () => {
    renderEditor('/notes/42', tagsRoute);
    expect(await screen.findByText('Dashboard page')).toBeInTheDocument();
  });
});

describe('Profile', () => {
  const profile = {
    user: { id: 1, name: 'Sara Ali', email: 'sara@test.dev', bio: 'Writer', createdAt: '2026-01-05T00:00:00Z', lastLoginAt: null },
    stats: { total: 4, pinned: 1, words: 1200, tags: 2, lastEditedAt: null },
    topTags: [{ name: 'work', count: 3 }, { name: 'home', count: 1 }],
  };

  test('shows user details, stats and top tags', async () => {
    global.fetch = routeFetch({ 'GET /api/users/me': () => jsonResponse({ success: true, data: profile }) });
    renderWithProviders(<Profile />, { preloadedState: signedIn });
    expect(await screen.findByRole('heading', { name: 'Sara Ali' })).toBeInTheDocument();
    expect(screen.getByText('January 5, 2026')).toBeInTheDocument();
    expect(screen.getByText('1.2K')).toBeInTheDocument();
    expect(screen.getByText('#work')).toBeInTheDocument();
  });

  test('edits the profile', async () => {
    global.fetch = routeFetch({
      'GET /api/users/me': () => jsonResponse({ success: true, data: profile }),
      'PATCH /api/users/me': (_u, opts) => jsonResponse({ success: true, data: { user: { ...profile.user, ...JSON.parse(opts.body) } } }),
    });
    renderWithProviders(<Profile />, { preloadedState: signedIn });
    fireEvent.click(await screen.findByRole('button', { name: /Edit profile/ }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Sara A.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('heading', { name: 'Sara A.' })).toBeInTheDocument();
  });

  test('logs out', async () => {
    global.fetch = routeFetch({
      'GET /api/users/me': () => jsonResponse({ success: true, data: profile }),
      'POST /api/auth/logout': () => jsonResponse({ success: true, data: {} }),
    });
    const { store } = renderWithProviders(<Profile />, { preloadedState: signedIn });
    fireEvent.click(await screen.findByRole('button', { name: /Log out/ }));
    expect(await screen.findByText('Login page')).toBeInTheDocument();
    expect(store.getState().auth.status).toBe('guest');
  });
});

describe('AppShell', () => {
  test('shows navigation, the user and connects real-time sync', async () => {
    global.fetch = jest.fn();
    renderWithProviders(<AppShell />, { preloadedState: { ...signedIn, notes: { items: [], tags: [{ name: 'work', count: 2 }], status: 'idle', error: null, filters: { search: '', tag: '', sort: 'updated', pinned: 'all' }, loaded: false } } });
    expect(screen.getByRole('link', { name: /All notes/ })).toHaveAttribute('href', '/dashboard');
    expect(screen.getByText('sara@test.dev')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /#work/ })).toBeInTheDocument();
    const { io } = jest.requireMock('socket.io-client');
    expect(io).toHaveBeenCalledWith(expect.objectContaining({ withCredentials: true }));
    expect(mockSocket.on).toHaveBeenCalledWith('note:updated', expect.any(Function));
  });

  test('filters by tag from the sidebar', () => {
    const { store } = renderWithProviders(<AppShell />, { preloadedState: { ...signedIn, notes: { items: [], tags: [{ name: 'work', count: 2 }], status: 'idle', error: null, filters: { search: '', tag: '', sort: 'updated', pinned: 'all' }, loaded: false } } });
    fireEvent.click(screen.getByRole('button', { name: /#work/ }));
    expect(store.getState().notes.filters.tag).toBe('work');
  });
});

describe('public pages', () => {
  test('landing page has one h1, feature list and sign-up calls to action', () => {
    renderWithProviders(<Landing />, { preloadedState: { auth: { user: null, status: 'guest', submitting: false, error: null } } });
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Rich-text editor' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start writing for free' })).toHaveAttribute('href', '/signup');
  });

  test('landing page points signed-in users to the dashboard', () => {
    renderWithProviders(<Landing />, { preloadedState: signedIn });
    expect(screen.getByRole('link', { name: 'Go to my notes' })).toHaveAttribute('href', '/dashboard');
  });

  test('404 page offers a way home', () => {
    renderWithProviders(<NotFound />);
    expect(screen.getByRole('link', { name: 'Take me home' })).toHaveAttribute('href', '/');
  });
});

