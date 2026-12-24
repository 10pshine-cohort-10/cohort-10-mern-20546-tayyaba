import notesReducer, { setFilter, resetFilters, noteRemoved, fetchNotes, createNote, deleteNote, sortNotes, selectStats, initialFilters } from '../store/notesSlice';
import authReducer, { login, logout, fetchCurrentUser, clearAuthError } from '../store/authSlice';
import { makeNote } from './testUtils';

describe('notesSlice', () => {
  const base = notesReducer(undefined, { type: '@@init' });

  test('filters can be set and reset', () => {
    const s = notesReducer(base, setFilter({ search: 'milk', tag: 'home' }));
    expect(s.filters).toEqual({ ...initialFilters, search: 'milk', tag: 'home' });
    expect(notesReducer(s, resetFilters()).filters).toEqual(initialFilters);
  });

  test('fetch lifecycle sets status and items', () => {
    let s = notesReducer(base, { type: fetchNotes.pending.type });
    expect(s.status).toBe('loading');
    s = notesReducer(s, { type: fetchNotes.fulfilled.type, payload: [makeNote()] });
    expect(s).toMatchObject({ status: 'succeeded', loaded: true });
    expect(s.items).toHaveLength(1);
    s = notesReducer(s, { type: fetchNotes.rejected.type, payload: { message: 'Down' }, meta: {} });
    expect(s.error).toBe('Down');
  });

  test('created notes are upserted with pinned notes first', () => {
    let s = notesReducer(base, { type: fetchNotes.fulfilled.type, payload: [makeNote({ id: 1, isPinned: true })] });
    s = notesReducer(s, { type: createNote.fulfilled.type, payload: makeNote({ id: 2, updatedAt: '2030-01-01' }) });
    expect(s.items.map((n) => n.id)).toEqual([1, 2]);
  });

  test('deletes and real-time removals drop notes', () => {
    let s = notesReducer(base, { type: fetchNotes.fulfilled.type, payload: [makeNote({ id: 1 }), makeNote({ id: 2 })] });
    s = notesReducer(s, { type: deleteNote.fulfilled.type, payload: 1 });
    s = notesReducer(s, noteRemoved(2));
    expect(s.items).toEqual([]);
  });

  test('sortNotes respects pins then the chosen order', () => {
    const notes = [makeNote({ id: 1, title: 'b' }), makeNote({ id: 2, title: 'a' }), makeNote({ id: 3, title: 'z', isPinned: true })];
    expect(sortNotes(notes, 'title').map((n) => n.id)).toEqual([3, 2, 1]);
  });

  test('selectStats summarises the notebook', () => {
    const state = { notes: { items: [makeNote({ wordCount: 10, isPinned: true }), makeNote({ id: 2, wordCount: 5 })], tags: [{ name: 'home' }] } };
    expect(selectStats(state)).toEqual({ total: 2, pinned: 1, words: 15, tags: 1 });
  });
});

describe('authSlice', () => {
  const base = authReducer(undefined, { type: '@@init' });

  test('login success authenticates the user', () => {
    let s = authReducer(base, { type: login.pending.type });
    expect(s.submitting).toBe(true);
    s = authReducer(s, { type: login.fulfilled.type, payload: { id: 1, name: 'A' } });
    expect(s).toMatchObject({ submitting: false, status: 'authenticated', user: { id: 1 } });
  });

  test('login failure stores the error and it can be cleared', () => {
    let s = authReducer(base, { type: login.rejected.type, payload: { message: 'Incorrect email or password' } });
    expect(s.error.message).toBe('Incorrect email or password');
    s = authReducer(s, clearAuthError());
    expect(s.error).toBeNull();
  });

  test('session check and logout set guest state', () => {
    expect(authReducer(base, { type: fetchCurrentUser.rejected.type }).status).toBe('guest');
    const signedIn = authReducer(base, { type: fetchCurrentUser.fulfilled.type, payload: { id: 1 } });
    expect(authReducer(signedIn, { type: logout.fulfilled.type })).toMatchObject({ user: null, status: 'guest' });
  });
});
