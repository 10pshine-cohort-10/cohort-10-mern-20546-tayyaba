import { screen, fireEvent, waitFor, act } from '@testing-library/react';
import Login from '../pages/Login';
import Signup from '../pages/Signup';
import Dashboard from '../pages/Dashboard';
import { renderWithProviders, makeNote, jsonResponse } from './testUtils';

jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() } }));

const routeFetch = (routes) => jest.fn((url, opts = {}) => {
  const key = `${opts.method || 'GET'} ${url.split('?')[0]}`;
  const handler = routes[key];
  if (!handler) return jsonResponse({ success: false, error: { message: `No mock for ${key}` } }, 404);
  return handler(url, opts);
});

afterEach(() => { delete global.fetch; });

describe('Login page', () => {
  test('validates before calling the API', () => {
    global.fetch = jest.fn();
    renderWithProviders(<Login />);
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(screen.getByText('Please enter a valid email address')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('logs in and redirects to the dashboard', async () => {
    global.fetch = routeFetch({ 'POST /api/auth/login': () => jsonResponse({ success: true, data: { user: { id: 1, name: 'Sara Ali' } } }) });
    const { store } = renderWithProviders(<Login />);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'sara@test.dev' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText('Dashboard page')).toBeInTheDocument();
    expect(store.getState().auth.status).toBe('authenticated');
  });

  test('shows the server error for bad credentials', async () => {
    global.fetch = routeFetch({ 'POST /api/auth/login': () => jsonResponse({ success: false, error: { message: 'Incorrect email or password' } }, 401) });
    renderWithProviders(<Login />);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'sara@test.dev' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'nope' } });
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password');
  });
});

describe('Signup page', () => {
  test('shows mismatched passwords and strength feedback', () => {
    renderWithProviders(<Signup />);
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Abcdefgh1!xyz' } });
    expect(screen.getByText('Excellent')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'different' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
  });

  test('maps API field errors onto inputs', async () => {
    global.fetch = routeFetch({
      'POST /api/auth/register': () => jsonResponse({ success: false, error: { message: 'Validation failed', details: [{ field: 'email', message: 'Email already used' }] } }, 422),
    });
    renderWithProviders(<Signup />);
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Sara Ali' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'sara@test.dev' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password1' } });
    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'password1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Email already used')).toBeInTheDocument();
  });
});

describe('Dashboard', () => {
  const user = { auth: { user: { id: 1, name: 'Sara Ali' }, status: 'authenticated', submitting: false, error: null } };

  beforeEach(() => {
    jest.useFakeTimers();
    global.fetch = routeFetch({
      'GET /api/notes': (url) => {
        const search = new URL(url, 'http://x').searchParams.get('search');
        const notes = [makeNote({ id: 1, title: 'Groceries', isPinned: true }), makeNote({ id: 2, title: 'Sprint retro', excerpt: 'went well', tags: ['work'] })];
        return jsonResponse({ success: true, data: { notes: search ? notes.filter((n) => n.title.toLowerCase().includes(search)) : notes } });
      },
      'GET /api/notes/tags': () => jsonResponse({ success: true, data: { tags: [{ name: 'home', count: 1 }, { name: 'work', count: 1 }] } }),
      'DELETE /api/notes/2': () => Promise.resolve({ ok: true, status: 204 }),
    });
  });
  afterEach(() => jest.useRealTimers());

  test('greets the user and lists pinned and other notes with stats', async () => {
    renderWithProviders(<Dashboard />, { preloadedState: user });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Sara');
    expect(await screen.findByRole('link', { name: 'Groceries' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Pinned' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Others' })).toBeInTheDocument();
    expect(screen.getByText('Notes').previousSibling).toHaveTextContent('2');
  });

  test('searches the API after the user stops typing', async () => {
    renderWithProviders(<Dashboard />, { preloadedState: user });
    await screen.findByRole('link', { name: 'Groceries' });
    fireEvent.change(screen.getByPlaceholderText(/Search titles/), { target: { value: 'sprint' } });
    await act(async () => { jest.advanceTimersByTime(350); });
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Groceries' })).not.toBeInTheDocument());
    expect(screen.getByRole('link', { name: 'Sprint retro' })).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledWith('/api/notes?search=sprint&sort=updated', expect.anything());
  });

  test('confirms before deleting a note', async () => {
    renderWithProviders(<Dashboard />, { preloadedState: user });
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Sprint retro' }));
    expect(screen.getByText(/will be permanently deleted/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Sprint retro' })).not.toBeInTheDocument());
  });

  test('shows an empty state for a new user', async () => {
    global.fetch = routeFetch({
      'GET /api/notes': () => jsonResponse({ success: true, data: { notes: [] } }),
      'GET /api/notes/tags': () => jsonResponse({ success: true, data: { tags: [] } }),
    });
    renderWithProviders(<Dashboard />, { preloadedState: user });
    expect(await screen.findByText('Your notebook is empty')).toBeInTheDocument();
  });
});
