import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createMemoryRouter, Link, RouterProvider } from 'react-router-dom';
import { createStore } from '../store';
import NoteEditor from '../pages/NoteEditor';
import AppShell from '../components/layout/AppShell';
import useSpeechRecognition from '../hooks/useSpeechRecognition';
import { applyTemplate, TEMPLATES } from '../utils/templates';
import { makeNote, jsonResponse } from './testUtils';

jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() } }));
jest.mock('../components/RichEditor', () => ({
  __esModule: true,
  default: ({ content, onChange }) => (
    <textarea aria-label="Note content" value={content}
      onChange={(e) => onChange({ html: `<p>${e.target.value}</p>`, text: e.target.value })} />
  ),
}));
jest.mock('socket.io-client', () => ({ io: jest.fn(() => ({ on: jest.fn(), disconnect: jest.fn() })) }));

const signedIn = { auth: { user: { id: 1, name: 'Sara Ali', email: 'sara@test.dev' }, status: 'authenticated', submitting: false, error: null } };
const ok = (data) => jsonResponse({ success: true, data });

const renderApp = (path, routes = {}) => {
  const all = { 'GET /api/notes/tags': () => ok({ tags: [] }), 'GET /api/notes': () => ok({ notes: [] }), ...routes };
  global.fetch = jest.fn((url, opts = {}) => {
    const key = `${opts.method || 'GET'} ${url.split('?')[0]}`;
    return all[key] ? all[key](url, opts) : jsonResponse({ success: false, error: { message: `No mock for ${key}` } }, 404);
  });
  const router = createMemoryRouter([{
    element: <><AppShell /><Link to="/notes/new">Fresh note</Link></>,
    children: [
      { path: '/notes/new', element: <NoteEditor /> },
      { path: '/notes/:id', element: <NoteEditor /> },
      { path: '/dashboard', element: <div>Dashboard page</div> },
    ],
  }], { initialEntries: [path] });
  render(<Provider store={createStore(signedIn)}><RouterProvider router={router} /></Provider>);
  return router;
};

const flush = (ms = 0) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const bodyOf = (mock, call = 0) => JSON.parse(mock.mock.calls[call][1].body);

beforeEach(() => jest.useFakeTimers());
afterEach(() => { jest.useRealTimers(); delete global.fetch; jest.clearAllMocks(); });

describe('autosave', () => {
  test('never saves a note without a title', async () => {
    const create = jest.fn(() => ok({ note: makeNote({ id: 9 }) }));
    renderApp('/notes/new', { 'POST /api/notes': create });
    await flush();
    type('Note content', 'no title yet');
    await flush(10_000);
    expect(create).not.toHaveBeenCalled();
    expect(screen.getByText('Add a title to autosave')).toBeInTheDocument();
  });

  test('creates once, then updates, and keeps text typed while a save is running', async () => {
    let finishCreate;
    const create = jest.fn(() => new Promise((resolve) => { finishCreate = () => resolve(ok({ note: makeNote({ id: 9 }) })); }));
    const update = jest.fn(() => ok({ note: makeNote({ id: 9 }) }));
    const load = jest.fn(() => ok({ note: makeNote({ id: 9, title: 'Stale' }) }));
    const router = renderApp('/notes/new', { 'POST /api/notes': create, 'PUT /api/notes/9': update, 'GET /api/notes/9': load });
    await flush();
    const title = screen.getByLabelText('Title');
    title.focus();
    type('Title', 'Demo');
    await flush(1500);
    expect(create).toHaveBeenCalledTimes(1);

    type('Title', 'Demo day');
    await flush(5000);
    expect(update).not.toHaveBeenCalled();
    finishCreate();
    await flush();
    await flush(1500);

    expect(create).toHaveBeenCalledTimes(1);
    expect(bodyOf(update).title).toBe('Demo day');
    expect(load).not.toHaveBeenCalled();
    expect(router.state.location.pathname).toBe('/notes/9');
    expect(screen.getByLabelText('Title')).toBe(title);
    expect(title).toHaveFocus();
    expect(title).toHaveValue('Demo day');
  });

  test('a manual save during an autosave does not create a duplicate', async () => {
    let finishCreate;
    const create = jest.fn(() => new Promise((resolve) => { finishCreate = () => resolve(ok({ note: makeNote({ id: 9 }) })); }));
    const update = jest.fn(() => ok({ note: makeNote({ id: 9 }) }));
    const router = renderApp('/notes/new', { 'POST /api/notes': create, 'PUT /api/notes/9': update });
    await flush();
    type('Title', 'Demo');
    await flush(1500);
    fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    finishCreate();
    await flush(100);
    expect(create).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledTimes(1);
    expect(router.state.location.pathname).toBe('/dashboard');
  });

  test('reports a failure and retries on the next edit only', async () => {
    const update = jest.fn(() => jsonResponse({ success: false, error: { message: 'Down' } }, 500));
    renderApp('/notes/1', { 'GET /api/notes/1': () => ok({ note: makeNote() }), 'PUT /api/notes/1': update });
    await flush();
    type('Title', 'Groceries 2');
    await flush(20_000);
    expect(update).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Autosave failed/)).toBeInTheDocument();
    type('Title', 'Groceries 3');
    await flush(1500);
    expect(update).toHaveBeenCalledTimes(2);
  });

  test('starting another new note after an autosave gives an empty editor', async () => {
    renderApp('/notes/new', { 'POST /api/notes': () => ok({ note: makeNote({ id: 9 }) }) });
    await flush();
    type('Title', 'First');
    await flush(1500);
    fireEvent.click(screen.getByText('Fresh note'));
    await flush();
    expect(screen.getByLabelText('Title')).toHaveValue('');
  });
});

describe('templates', () => {
  test('fill an empty note but keep a title and tags already entered', () => {
    const empty = { title: '', content: '', color: 'violet', isPinned: false, tags: [] };
    const filled = applyTemplate(empty, 'meeting', new Date(2026, 11, 24));
    expect(filled).toMatchObject({ title: 'Meeting notes: December 24, 2026', color: 'blue', tags: ['meeting'] });
    expect(applyTemplate({ ...empty, title: 'Standup', tags: ['team'] }, 'meeting')).toMatchObject({ title: 'Standup', tags: ['team'] });
    expect(applyTemplate(empty, 'unknown')).toBe(empty);
  });

  test('picking one in the editor fills the note and hides the picker', async () => {
    renderApp('/notes/new');
    await flush();
    fireEvent.click(screen.getByRole('button', { name: /To-do list/ }));
    await flush();
    expect(screen.getByLabelText('Title').value).toMatch(/^To-do: /);
    expect(screen.getByLabelText('Note content').value).toContain('Top priorities');
    expect(screen.queryByText('Start from a template')).not.toBeInTheDocument();
  });
});

describe('command palette', () => {
  const notes = [makeNote(), makeNote({ id: 2, title: 'Demo script', excerpt: 'hello', tags: ['work'] })];
  const openPalette = async () => {
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    await flush();
    return screen.getByRole('combobox', { name: 'Search notes and actions' });
  };

  test('finds a note by tag and opens it from the keyboard', async () => {
    const router = renderApp('/dashboard', { 'GET /api/notes': () => ok({ notes }), 'GET /api/notes/2': () => ok({ note: notes[1] }) });
    const input = await openPalette();
    fireEvent.change(input, { target: { value: '#work' } });
    expect(screen.getAllByRole('option')).toHaveLength(1);
    fireEvent.keyDown(input, { key: 'Enter' });
    await flush();
    expect(router.state.location.pathname).toBe('/notes/2');
    expect(screen.queryByRole('combobox', { name: 'Search notes and actions' })).not.toBeInTheDocument();
  });

  test('lists a new-note action per template and starts one', async () => {
    renderApp('/dashboard');
    const input = await openPalette();
    fireEvent.change(input, { target: { value: 'template' } });
    expect(screen.getAllByRole('option')).toHaveLength(TEMPLATES.length);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    await flush();
    expect(screen.getByLabelText('Title').value).toMatch(/^Journal: /);
  });

  test('Escape closes it without leaving the note', async () => {
    const router = renderApp('/notes/1', { 'GET /api/notes/1': () => ok({ note: makeNote() }) });
    await flush();
    const input = await openPalette();
    fireEvent.keyDown(input, { key: 'Escape' });
    await flush();
    expect(screen.queryByRole('combobox', { name: 'Search notes and actions' })).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/notes/1');
  });
});

describe('voice typing', () => {
  let session;
  beforeEach(() => {
    window.webkitSpeechRecognition = jest.fn(function Recognition() {
      session = this;
      Object.assign(this, { start: jest.fn(), stop: jest.fn(), abort: jest.fn() });
    });
  });
  afterEach(() => { delete window.webkitSpeechRecognition; });

  const result = (transcript, isFinal) => ({ resultIndex: 0, results: [Object.assign([{ transcript }], { isFinal })] });

  test('shows words in progress, delivers final phrases and carries on after a pause', () => {
    const onText = jest.fn();
    const { result: hook } = renderHook(() => useSpeechRecognition({ onText, onError: jest.fn() }));
    act(() => hook.current.start());
    act(() => session.onresult(result('hello wor', false)));
    expect(hook.current.interim).toBe('hello wor');
    act(() => session.onresult(result(' hello world', true)));
    expect(onText).toHaveBeenCalledWith('hello world');
    act(() => session.onend());
    expect(session.start).toHaveBeenCalledTimes(2);
    act(() => hook.current.stop());
    act(() => session.onend());
    expect(session.start).toHaveBeenCalledTimes(2);
    expect(hook.current.listening).toBe(false);
  });

  test('explains a blocked microphone and stops', () => {
    const onError = jest.fn();
    const { result: hook } = renderHook(() => useSpeechRecognition({ onText: jest.fn(), onError }));
    act(() => hook.current.start());
    act(() => { session.onerror({ error: 'not-allowed' }); session.onend(); });
    expect(onError).toHaveBeenCalledWith(expect.stringContaining('Microphone access is blocked'));
    expect(hook.current.listening).toBe(false);
  });

  test('reports when the browser has no speech recognition', () => {
    delete window.webkitSpeechRecognition;
    const { result: hook } = renderHook(() => useSpeechRecognition({ onText: jest.fn(), onError: jest.fn() }));
    expect(hook.current.supported).toBe(false);
  });
});
