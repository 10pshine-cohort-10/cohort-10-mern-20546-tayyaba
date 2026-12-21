import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import Seo from '../components/Seo';
import NoteCard from '../components/NoteCard';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';
import Spinner from '../components/Spinner';
import { IconPlus, IconSearch, IconGrid, IconList, IconDownload, IconUpload, IconX, IconPin } from '../components/Icons';
import { fetchNotes, fetchTags, setFilter, resetFilters, togglePin, deleteNote, importNotes, selectStats } from '../store/notesSlice';
import { notesApi } from '../api';
import useDebounce from '../hooks/useDebounce';
import useHotkeys from '../hooks/useHotkeys';
import { greeting, compactNumber } from '../utils/format';

export default function Dashboard() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const user = useSelector((s) => s.auth.user);
  const { items, status, error, filters, tags, loaded } = useSelector((s) => s.notes);
  const stats = useSelector(selectStats);
  const [search, setSearch] = useState(filters.search);
  const [view, setView] = useState(() => localStorage.getItem('inkwell:view') || 'grid');
  const [pendingDelete, setPendingDelete] = useState(null);
  const debounced = useDebounce(search, 300);
  const searchRef = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => { dispatch(setFilter({ search: debounced })); }, [debounced, dispatch]);

  useEffect(() => {
    const req = dispatch(fetchNotes());
    return () => req.abort();
  }, [dispatch, filters.search, filters.tag, filters.sort, filters.pinned]);

  useEffect(() => { dispatch(fetchTags()); }, [dispatch]);
  useEffect(() => { localStorage.setItem('inkwell:view', view); }, [view]);

  useHotkeys({
    '/': () => searchRef.current?.focus(),
    n: () => navigate('/notes/new'),
  });

  const onTogglePin = async (note) => {
    const res = await dispatch(togglePin(note.id));
    if (togglePin.fulfilled.match(res)) toast.success(res.payload.isPinned ? 'Pinned to the top' : 'Unpinned');
    else toast.error(res.payload?.message || 'Could not update note');
  };

  const confirmDelete = async () => {
    const note = pendingDelete;
    setPendingDelete(null);
    const res = await dispatch(deleteNote(note.id));
    if (deleteNote.fulfilled.match(res)) {
      toast.success(`“${note.title}” deleted`);
      dispatch(fetchTags());
    } else toast.error(res.payload?.message || 'Could not delete note');
  };

  const onExport = async () => {
    try {
      const data = await notesApi.exportAll();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = Object.assign(document.createElement('a'), { href: url, download: `inkwell-notes-${new Date().toISOString().slice(0, 10)}.json` });
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${data.notes.length} notes`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const onImport = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const res = await dispatch(importNotes(file));
    if (importNotes.fulfilled.match(res)) {
      toast.success(`Imported ${res.payload} notes`);
      dispatch(fetchNotes());
      dispatch(fetchTags());
    } else {
      const detail = res.payload?.details?.[0];
      toast.error(detail ? `${res.payload.message}: ${detail.field} ${detail.message}` : res.payload?.message);
    }
  };

  const filtering = Boolean(filters.search || filters.tag || filters.pinned !== 'all');
  const pinned = items.filter((n) => n.isPinned);
  const others = items.filter((n) => !n.isPinned);
  const firstName = user?.name?.split(' ')[0] || 'there';

  const renderGroup = (label, notes) => notes.length > 0 && (
    <section className="note-group" aria-label={label}>
      <h2 className="group-label">{label === 'Pinned' && <IconPin size={13} />} {label} <span>{notes.length}</span></h2>
      <div className={`notes-${view}`}>
        {notes.map((note) => (
          <NoteCard key={note.id} note={note} view={view} onTogglePin={onTogglePin} onDelete={setPendingDelete}
            onTagClick={(tag) => dispatch(setFilter({ tag }))} />
        ))}
      </div>
    </section>
  );

  return (
    <div className="page dashboard">
      <Seo title="Dashboard" path="/dashboard" noindex />

      <header className="page-header">
        <div>
          <p className="eyebrow-sm">{greeting()},</p>
          <h1>{firstName}<span className="accent">.</span></h1>
        </div>
        <div className="header-actions">
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onImport} data-testid="import-input" />
          <button type="button" className="btn btn-ghost" onClick={() => fileRef.current?.click()}><IconUpload size={16} /> Import</button>
          <button type="button" className="btn btn-ghost" onClick={onExport} disabled={!stats.total}><IconDownload size={16} /> Export</button>
          <Link to="/notes/new" className="btn btn-primary"><IconPlus size={16} /> New note</Link>
        </div>
      </header>

      <ul className="stats" aria-label="Your notebook at a glance">
        <li><strong>{stats.total}</strong><span>{filtering ? 'Matching notes' : 'Notes'}</span></li>
        <li><strong>{stats.pinned}</strong><span>Pinned</span></li>
        <li><strong>{compactNumber(stats.words)}</strong><span>Words written</span></li>
        <li><strong>{stats.tags}</strong><span>Tags</span></li>
      </ul>

      <div className="toolbar-row" role="search">
        <label className="search">
          <IconSearch size={17} />
          <span className="sr-only">Search notes</span>
          <input ref={searchRef} type="search" placeholder="Search titles and content…" value={search} onChange={(e) => setSearch(e.target.value)} />
          <kbd>/</kbd>
        </label>
        <select aria-label="Show" value={filters.pinned} onChange={(e) => dispatch(setFilter({ pinned: e.target.value }))}>
          <option value="all">All notes</option>
          <option value="true">Pinned only</option>
          <option value="false">Unpinned</option>
        </select>
        <select aria-label="Sort by" value={filters.sort} onChange={(e) => dispatch(setFilter({ sort: e.target.value }))}>
          <option value="updated">Last edited</option>
          <option value="created">Newest first</option>
          <option value="title">Title A–Z</option>
        </select>
        <div className="segmented" role="group" aria-label="Layout">
          <button type="button" aria-pressed={view === 'grid'} onClick={() => setView('grid')} aria-label="Grid view"><IconGrid size={16} /></button>
          <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')} aria-label="List view"><IconList size={16} /></button>
        </div>
      </div>

      {tags.length > 0 && (
        <div className="tag-filter" aria-label="Filter by tag">
          {tags.map((t) => (
            <button key={t.name} type="button" className={`chip ${filters.tag === t.name ? 'is-active' : ''}`}
              aria-pressed={filters.tag === t.name} onClick={() => dispatch(setFilter({ tag: filters.tag === t.name ? '' : t.name }))}>
              #{t.name} <span className="chip-count">{t.count}</span>
            </button>
          ))}
          {filtering && (
            <button type="button" className="chip chip-clear" onClick={() => { setSearch(''); dispatch(resetFilters()); }}>
              <IconX size={12} /> Clear filters
            </button>
          )}
        </div>
      )}

      {status === 'failed' && <div className="alert alert-error" role="alert">{error} <button type="button" className="link" onClick={() => dispatch(fetchNotes())}>Retry</button></div>}

      {!loaded && status === 'loading' ? (
        <div className="notes-grid">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="note-card skeleton" aria-hidden="true" />)}<Spinner label="Loading notes" /></div>
      ) : items.length === 0 ? (
        filtering ? (
          <EmptyState illustration="search" title="Nothing matches" message="Try a different search or clear your filters."
            action={<button type="button" className="btn btn-ghost" onClick={() => { setSearch(''); dispatch(resetFilters()); }}>Clear filters</button>} />
        ) : (
          <EmptyState title="Your notebook is empty" message="Capture your first idea. It only takes a second."
            action={<Link to="/notes/new" className="btn btn-primary"><IconPlus size={16} /> Write your first note</Link>} />
        )
      ) : (
        <>
          {renderGroup('Pinned', pinned)}
          {renderGroup(pinned.length ? 'Others' : 'All notes', others)}
        </>
      )}

      <ConfirmDialog open={Boolean(pendingDelete)} danger title="Delete this note?" confirmLabel="Delete"
        message={pendingDelete ? `“${pendingDelete.title}” will be permanently deleted. This cannot be undone.` : ''}
        onConfirm={confirmDelete} onCancel={() => setPendingDelete(null)} />
    </div>
  );
}
