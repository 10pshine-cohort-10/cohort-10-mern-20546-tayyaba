import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { notesApi } from '../api';

const toPayload = (err) => ({ message: err.message, details: err.details, status: err.status });
const wrap = (fn) => async (arg, { rejectWithValue, getState }) => {
  try {
    return await fn(arg, getState);
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    return rejectWithValue(toPayload(err));
  }
};

export const fetchNotes = createAsyncThunk('notes/fetch', wrap(async (_, getState) => {
  const { search, tag, sort, pinned } = getState().notes.filters;
  return (await notesApi.list({ search, tag, sort, pinned })).notes;
}));
export const fetchTags = createAsyncThunk('notes/tags', wrap(async () => (await notesApi.tags()).tags));
export const createNote = createAsyncThunk('notes/create', wrap(async (note) => (await notesApi.create(note)).note));
export const updateNote = createAsyncThunk('notes/update', wrap(async ({ id, changes }) => (await notesApi.update(id, changes)).note));
export const togglePin = createAsyncThunk('notes/pin', wrap(async (id) => (await notesApi.togglePin(id)).note));
export const deleteNote = createAsyncThunk('notes/delete', wrap(async (id) => { await notesApi.remove(id); return id; }));
export const importNotes = createAsyncThunk('notes/import', wrap(async (file) => (await notesApi.importFile(file)).imported));

export const initialFilters = { search: '', tag: '', sort: 'updated', pinned: 'all' };

/** Keeps pinned notes first, then the active sort order (mirrors the API's ORDER BY). */
export const sortNotes = (notes, sort) => {
  const by = {
    updated: (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt),
    created: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
    title: (a, b) => a.title.localeCompare(b.title),
  }[sort] || (() => 0);
  return [...notes].sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || by(a, b));
};

const upsert = (state, note) => {
  const i = state.items.findIndex((n) => n.id === note.id);
  if (i >= 0) state.items[i] = note;
  else state.items.unshift(note);
  state.items = sortNotes(state.items, state.filters.sort);
};

const notesSlice = createSlice({
  name: 'notes',
  initialState: { items: [], tags: [], status: 'idle', error: null, filters: initialFilters, loaded: false },
  reducers: {
    setFilter: (state, { payload }) => { state.filters = { ...state.filters, ...payload }; },
    resetFilters: (state) => { state.filters = initialFilters; },
    noteRemoved: (state, { payload }) => { state.items = state.items.filter((n) => n.id !== payload); },
    clearNotes: () => notesSlice.getInitialState(),
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchNotes.pending, (state) => { state.status = 'loading'; state.error = null; })
      .addCase(fetchNotes.fulfilled, (state, { payload }) => {
        state.items = payload;
        state.status = 'succeeded';
        state.loaded = true;
      })
      .addCase(fetchNotes.rejected, (state, { payload, meta }) => {
        if (meta.aborted) return;
        state.status = 'failed';
        state.error = payload?.message || 'Could not load notes';
      })
      .addCase(fetchTags.fulfilled, (state, { payload }) => { state.tags = payload; })
      .addCase(createNote.fulfilled, (state, { payload }) => upsert(state, payload))
      .addCase(updateNote.fulfilled, (state, { payload }) => upsert(state, payload))
      .addCase(togglePin.fulfilled, (state, { payload }) => upsert(state, payload))
      .addCase(deleteNote.fulfilled, (state, { payload }) => {
        state.items = state.items.filter((n) => n.id !== payload);
      });
  },
});

export const { setFilter, resetFilters, noteRemoved, clearNotes } = notesSlice.actions;

export const selectVisibleNotes = (state) => state.notes.items;
export const selectStats = (state) => {
  const items = state.notes.items;
  return {
    total: items.length,
    pinned: items.filter((n) => n.isPinned).length,
    words: items.reduce((sum, n) => sum + (n.wordCount || 0), 0),
    tags: state.notes.tags.length,
  };
};

export default notesSlice.reducer;
