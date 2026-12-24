import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useBlocker } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import Seo from '../components/Seo';
import Spinner from '../components/Spinner';
import TagInput from '../components/TagInput';
import ColorPicker from '../components/ColorPicker';
import ConfirmDialog from '../components/ConfirmDialog';
import TemplatePicker from '../components/TemplatePicker';
import { IconArrowLeft, IconPin, IconTrash, IconCheck, IconCopy } from '../components/Icons';
import { createNote, updateNote, deleteNote, fetchTags } from '../store/notesSlice';
import { notesApi } from '../api';
import useHotkeys from '../hooks/useHotkeys';
import { countWords, readingTime, timeAgo } from '../utils/format';
import { applyTemplate } from '../utils/templates';

// The editor bundle (TipTap/ProseMirror) is only downloaded when a note is opened.
const RichEditor = lazy(() => import('../components/RichEditor'));

const htmlToText = (html = '') => new DOMParser().parseFromString(html.replace(/<\/(p|h[1-6]|li)>/g, '$& '), 'text/html').body.textContent || '';

const EMPTY = { title: '', content: '', color: 'violet', isPinned: false, tags: [] };

/** Pause in typing before a titled note is saved in the background. */
const AUTOSAVE_DELAY = 1500;

/**
 * Identifies one editing session. Opening another note starts a fresh editor, while the first
 * autosave of a new note (/notes/new -> /notes/12) carries its key along so typing is not interrupted.
 */
const sessionKey = (location) => location.state?.editorKey
  ?? (location.pathname === '/notes/new' ? location.key : location.pathname);

export default function NoteEditor() {
  const location = useLocation();
  const key = sessionKey(location);
  return <Editor key={key} editorKey={key} template={location.state?.template} />;
}

function Editor({ editorKey, template }) {
  const { id: routeId } = useParams();
  const [openedId] = useState(routeId);
  const [noteId, setNoteId] = useState(openedId ? Number(openedId) : null);
  const isNew = noteId === null;
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const tagSuggestions = useSelector((s) => s.notes.tags.map((t) => t.name));

  const [note, setNote] = useState(() => applyTemplate(EMPTY, template));
  const [original, setOriginal] = useState(EMPTY);
  const [plain, setPlain] = useState(() => htmlToText(note.content));
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [autosaving, setAutosaving] = useState(false);
  const [failedNote, setFailedNote] = useState(null);
  const [titleError, setTitleError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const savedId = useRef(noteId);
  const lastSave = useRef(Promise.resolve());

  useEffect(() => {
    dispatch(fetchTags());
    if (!openedId) return undefined;
    let cancelled = false;
    notesApi.get(openedId)
      .then(({ note: loaded }) => {
        if (cancelled) return;
        const data = { title: loaded.title, content: loaded.content, color: loaded.color, isPinned: loaded.isPinned, tags: loaded.tags };
        setNote(data);
        setOriginal(data);
        setPlain(htmlToText(loaded.content));
        setMeta(loaded);
      })
      .catch((err) => {
        toast.error(err.status === 404 ? 'That note does not exist (or is not yours).' : err.message);
        navigate('/dashboard', { replace: true });
      })
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [openedId, dispatch, navigate]);

  const dirty = useMemo(() => JSON.stringify(note) !== JSON.stringify(original), [note, original]);
  const words = countWords(plain);

  // Warn before leaving the page with unsaved changes (in-app navigation).
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && !saving && sessionKey(currentLocation) !== sessionKey(nextLocation));
  const leaving = blocker.state === 'blocked';

  // An autosave may finish while the "Discard changes?" prompt is open; nothing is left to discard then.
  useEffect(() => { if (leaving && !dirty) blocker.proceed(); }, [leaving, dirty, blocker]);

  useEffect(() => {
    const onBeforeUnload = (e) => { if (dirty) e.preventDefault(); };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const set = (patch) => setNote((n) => ({ ...n, ...patch }));

  /** Saves run one after another, so a new note is created once and only updated from then on. */
  const persist = useCallback((snapshot) => {
    const run = async () => {
      const id = savedId.current;
      const res = await dispatch(id === null ? createNote(snapshot) : updateNote({ id, changes: snapshot }));
      if (res.meta.requestStatus === 'fulfilled') {
        savedId.current = res.payload.id;
        setNoteId(res.payload.id);
        setOriginal(snapshot);
        setMeta(res.payload);
      }
      return res;
    };
    lastSave.current = lastSave.current.then(run);
    return lastSave.current;
  }, [dispatch]);

  // A failed autosave is retried on the next edit rather than in a loop.
  const titled = Boolean(note.title.trim());
  const canAutosave = dirty && titled && !loading && !saving && !autosaving && !leaving && !confirmDelete && note !== failedNote;
  useEffect(() => {
    if (!canAutosave) return undefined;
    const timer = setTimeout(async () => {
      setAutosaving(true);
      const res = await persist(note);
      setAutosaving(false);
      if (res.meta.requestStatus !== 'fulfilled') setFailedNote(note);
    }, AUTOSAVE_DELAY);
    return () => clearTimeout(timer);
  }, [canAutosave, note, persist]);

  // Once autosave has created the note, give it its own address so a refresh reopens it.
  useEffect(() => {
    if (noteId === null || routeId || saving || leaving) return;
    navigate(`/notes/${noteId}`, { replace: true, state: { editorKey } });
  }, [noteId, routeId, saving, leaving, editorKey, navigate]);

  const pickTemplate = (templateId) => {
    const next = applyTemplate(note, templateId);
    setNote(next);
    setPlain(htmlToText(next.content));
    setTitleError('');
    document.getElementById('note-title')?.focus();
  };

  const save = async () => {
    if (saving) return;
    if (!note.title.trim()) {
      setTitleError('Give your note a title');
      document.getElementById('note-title')?.focus();
      return;
    }
    setSaving(true);
    const res = await persist(note);
    if (res.meta.requestStatus === 'fulfilled') {
      toast.success(isNew ? 'Note created' : 'Changes saved');
      dispatch(fetchTags());
      navigate('/dashboard');
    } else {
      setSaving(false);
      toast.error(res.payload?.details?.[0]?.message || res.payload?.message || 'Could not save note');
    }
  };

  const remove = async () => {
    setConfirmDelete(false);
    setSaving(true);
    await lastSave.current;
    const res = await dispatch(deleteNote(savedId.current));
    if (deleteNote.fulfilled.match(res)) {
      toast.success('Note deleted');
      navigate('/dashboard');
    } else {
      setSaving(false);
      toast.error(res.payload?.message || 'Could not delete note');
    }
  };

  const copyText = async () => {
    await navigator.clipboard?.writeText(`${note.title}\n\n${plain}`);
    toast.success('Copied to clipboard');
  };

  useHotkeys({ 'mod+s': save, escape: () => navigate('/dashboard') });

  const saveState = () => {
    if (autosaving || saving) return 'Saving…';
    if (dirty && note === failedNote) return 'Autosave failed. Press Ctrl+S to retry';
    if (dirty) return titled ? 'Unsaved changes' : 'Add a title to autosave';
    return <><IconCheck size={14} /> {isNew ? 'New note' : `Saved ${timeAgo(meta?.updatedAt)}`}</>;
  };

  if (loading) return <Spinner fullscreen label="Opening note…" />;

  return (
    <div className="page editor-page">
      <Seo title={isNew ? 'New note' : note.title || 'Edit note'} path={isNew ? '/notes/new' : `/notes/${noteId}`} noindex />

      <div className="editor-topbar">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('/dashboard')}><IconArrowLeft size={16} /> Back</button>
        <span className={`save-state ${dirty ? 'is-dirty' : ''}`} aria-live="polite">
          {saveState()}
        </span>
        <div className="editor-actions">
          <button type="button" className={`icon-btn ${note.isPinned ? 'is-active' : ''}`} onClick={() => set({ isPinned: !note.isPinned })}
            aria-pressed={note.isPinned} aria-label={note.isPinned ? 'Unpin note' : 'Pin note'} title="Pin"><IconPin size={17} /></button>
          <button type="button" className="icon-btn" onClick={copyText} aria-label="Copy note text" title="Copy"><IconCopy size={17} /></button>
          {!isNew && <button type="button" className="icon-btn danger" onClick={() => setConfirmDelete(true)} aria-label="Delete note" title="Delete"><IconTrash size={17} /></button>}
        </div>
      </div>

      <form className={`editor-sheet note-${note.color}`} onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="window">
          <div className="window-bar">
            <span className="traffic red" /><span className="traffic yellow" /><span className="traffic green" />
            <span className="window-title">{note.title || 'Untitled'}</span>
          </div>

          <div className="sheet-head">
            <label htmlFor="note-title" className="sr-only">Title</label>
            <input id="note-title" className="title-input" placeholder="Untitled note" value={note.title} maxLength={200} autoFocus={isNew}
              onChange={(e) => { set({ title: e.target.value }); setTitleError(''); }} aria-invalid={Boolean(titleError)} />
            {titleError && <p className="field-error" role="alert">{titleError}</p>}
            <div className="sheet-meta">
              <ColorPicker value={note.color} onChange={(color) => set({ color })} />
              <TagInput value={note.tags} onChange={(tags) => set({ tags })} suggestions={tagSuggestions} />
            </div>
          </div>

          {!openedId && !plain.trim() && <TemplatePicker onPick={pickTemplate} />}

          <Suspense fallback={<Spinner label="Loading editor…" />}>
            <RichEditor content={note.content} onChange={({ html, text }) => { set({ content: html }); setPlain(text); }} />
          </Suspense>

          <div className="sheet-foot">
            <span>{words} {words === 1 ? 'word' : 'words'} · {readingTime(words)} min read</span>
            <span className="hint"><kbd>Ctrl</kbd>+<kbd>S</kbd> to save · <kbd>Esc</kbd> to close</span>
          </div>
        </div>

        <div className="editor-buttons">
          <button type="button" className="btn btn-ghost" onClick={() => navigate('/dashboard')} disabled={saving}>{isNew || dirty ? 'Cancel' : 'Close'}</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : isNew ? 'Create note' : 'Save changes'}</button>
        </div>
      </form>

      <ConfirmDialog open={confirmDelete} danger title="Delete this note?" confirmLabel="Delete"
        message="This note will be permanently deleted." onConfirm={remove} onCancel={() => setConfirmDelete(false)} />
      <ConfirmDialog open={blocker.state === 'blocked'} title="Discard changes?" confirmLabel="Discard"
        message="You have unsaved changes. Leave without saving?" danger
        onConfirm={() => blocker.proceed?.()} onCancel={() => blocker.reset?.()} />
    </div>
  );
}
