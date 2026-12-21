import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useBlocker } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import Seo from '../components/Seo';
import Spinner from '../components/Spinner';
import TagInput from '../components/TagInput';
import ColorPicker from '../components/ColorPicker';
import ConfirmDialog from '../components/ConfirmDialog';
import { IconArrowLeft, IconPin, IconTrash, IconCheck, IconCopy } from '../components/Icons';
import { createNote, updateNote, deleteNote, fetchTags } from '../store/notesSlice';
import { notesApi } from '../api';
import useHotkeys from '../hooks/useHotkeys';
import { countWords, readingTime, timeAgo } from '../utils/format';

// The editor bundle (TipTap/ProseMirror) is only downloaded when a note is opened.
const RichEditor = lazy(() => import('../components/RichEditor'));

const htmlToText = (html = '') => new DOMParser().parseFromString(html.replace(/<\/(p|h[1-6]|li)>/g, '$& '), 'text/html').body.textContent || '';

const EMPTY = { title: '', content: '', color: 'violet', isPinned: false, tags: [] };

export default function NoteEditor() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const tagSuggestions = useSelector((s) => s.notes.tags.map((t) => t.name));

  const [note, setNote] = useState(EMPTY);
  const [original, setOriginal] = useState(EMPTY);
  const [plain, setPlain] = useState('');
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [titleError, setTitleError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    dispatch(fetchTags());
    if (isNew) return undefined;
    let cancelled = false;
    notesApi.get(id)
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
  }, [id, isNew, dispatch, navigate]);

  const dirty = useMemo(() => JSON.stringify(note) !== JSON.stringify(original), [note, original]);
  const words = countWords(plain);

  // Warn before leaving the page with unsaved changes (in-app navigation).
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && !saving && currentLocation.pathname !== nextLocation.pathname);

  useEffect(() => {
    const onBeforeUnload = (e) => { if (dirty) e.preventDefault(); };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const set = (patch) => setNote((n) => ({ ...n, ...patch }));

  const save = async () => {
    if (!note.title.trim()) {
      setTitleError('Give your note a title');
      document.getElementById('note-title')?.focus();
      return;
    }
    setSaving(true);
    const action = isNew ? createNote(note) : updateNote({ id: Number(id), changes: note });
    const res = await dispatch(action);
    if (res.meta.requestStatus === 'fulfilled') {
      setOriginal(note);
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
    const res = await dispatch(deleteNote(Number(id)));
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

  if (loading) return <Spinner fullscreen label="Opening note…" />;

  return (
    <div className="page editor-page">
      <Seo title={isNew ? 'New note' : note.title || 'Edit note'} path={isNew ? '/notes/new' : `/notes/${id}`} noindex />

      <div className="editor-topbar">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('/dashboard')}><IconArrowLeft size={16} /> Back</button>
        <span className={`save-state ${dirty ? 'is-dirty' : ''}`} aria-live="polite">
          {dirty ? 'Unsaved changes' : <><IconCheck size={14} /> {isNew ? 'New note' : `Saved ${timeAgo(meta?.updatedAt)}`}</>}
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

          <Suspense fallback={<Spinner label="Loading editor…" />}>
            <RichEditor content={note.content} onChange={({ html, text }) => { set({ content: html }); setPlain(text); }} />
          </Suspense>

          <div className="sheet-foot">
            <span>{words} {words === 1 ? 'word' : 'words'} · {readingTime(words)} min read</span>
            <span className="hint"><kbd>Ctrl</kbd>+<kbd>S</kbd> to save · <kbd>Esc</kbd> to close</span>
          </div>
        </div>

        <div className="editor-buttons">
          <button type="button" className="btn btn-ghost" onClick={() => navigate('/dashboard')} disabled={saving}>Cancel</button>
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
