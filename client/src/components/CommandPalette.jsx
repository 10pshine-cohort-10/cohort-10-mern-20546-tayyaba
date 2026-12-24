import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { notesApi } from '../api';
import { IconNotes, IconSearch } from './Icons';

const MAX_NOTES = 7;

/** Lower is better; -1 means no match. */
const rankNote = (note, query) => {
  const title = note.title.toLowerCase();
  if (title.startsWith(query)) return 0;
  if (title.includes(query)) return 1;
  if (note.tags.some((t) => `#${t.toLowerCase()}`.includes(query))) return 2;
  return note.excerpt?.toLowerCase().includes(query) ? 3 : -1;
};

const searchNotes = (notes, query) => {
  if (!query) return notes.slice(0, MAX_NOTES);
  return notes
    .map((note) => ({ note, rank: rankNote(note, query) }))
    .filter(({ rank }) => rank >= 0)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, MAX_NOTES)
    .map(({ note }) => note);
};

function PaletteBody({ actions, onClose }) {
  const navigate = useNavigate();
  const loadedNotes = useSelector((s) => s.notes.items);
  const [allNotes, setAllNotes] = useState(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listId = useId();
  const listRef = useRef(null);

  // The store only holds the dashboard's filtered notes, so ask the API for all of them.
  useEffect(() => {
    let cancelled = false;
    notesApi.list()
      .then(({ notes }) => { if (!cancelled) setAllNotes(notes); })
      .catch(() => { /* fall back to the notes already loaded */ });
    return () => { cancelled = true; };
  }, []);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const noteItems = searchNotes(allNotes ?? loadedNotes, q).map((n) => ({
      id: `note-${n.id}`, label: n.title, hint: n.tags.map((t) => `#${t}`).join(' '), color: n.color,
      icon: <IconNotes size={16} />, run: () => navigate(`/notes/${n.id}`),
    }));
    const actionItems = actions.filter((a) => `${a.label} ${a.keywords || ''}`.toLowerCase().includes(q));
    const list = [{ label: 'Notes', items: noteItems }, { label: 'Actions', items: actionItems }];
    return (q ? list : list.reverse()).filter((g) => g.items.length);
  }, [query, allNotes, loadedNotes, actions, navigate]);

  const items = groups.flatMap((g) => g.items);
  const current = Math.min(active, items.length - 1);

  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' });
  }, [current, query]);

  const choose = (item) => {
    onClose();
    item.run();
  };

  const onKeyDown = (e) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'ArrowDown' && items.length) setActive((current + 1) % items.length);
    else if (e.key === 'ArrowUp' && items.length) setActive((current - 1 + items.length) % items.length);
    else if (e.key === 'Enter' && items[current]) choose(items[current]);
    else return;
    e.preventDefault();
  };

  return (
    <div className="palette-body">
      <label className="palette-search">
        <IconSearch size={18} />
        <span className="sr-only">Search notes and actions</span>
        <input autoFocus type="text" role="combobox" aria-expanded="true" aria-controls={listId} aria-autocomplete="list"
          aria-activedescendant={items[current] ? `${listId}-${items[current].id}` : undefined}
          placeholder="Jump to a note or action…" value={query} onKeyDown={onKeyDown}
          onChange={(e) => { setQuery(e.target.value); setActive(0); }} />
        <kbd aria-hidden="true">Esc</kbd>
      </label>
      <div className="palette-list" id={listId} role="listbox" aria-label="Results" ref={listRef}>
        {groups.map((group) => (
          <div key={group.label} role="group" aria-label={group.label}>
            <div className="palette-heading" aria-hidden="true">{group.label}</div>
            {group.items.map((item) => {
              const selected = item === items[current];
              return (
                <div key={item.id} id={`${listId}-${item.id}`} role="option" aria-selected={selected}
                  className={`palette-item ${item.color ? `note-${item.color}` : ''}`}
                  onMouseMove={() => setActive(items.indexOf(item))} onClick={() => choose(item)}>
                  <span className="palette-icon">{item.icon}</span>
                  <span className="palette-label">{item.label}</span>
                  {item.hint && <span className="palette-hint">{item.hint}</span>}
                </div>
              );
            })}
          </div>
        ))}
        {!items.length && <p className="palette-empty">No notes or actions match “{query}”.</p>}
      </div>
    </div>
  );
}

/** Ctrl+K launcher: search every note and run common actions from the keyboard. */
export default function CommandPalette({ open, onClose, actions }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    } else if (!open && dialog.open) {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    }
  }, [open]);

  // Page shortcuts (save, close, ...) must not fire underneath the palette.
  const onKeyDown = (e) => {
    const togglesPalette = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k';
    if (togglesPalette) return;
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); onClose(); }
  };

  return (
    <dialog ref={ref} className="dialog palette" aria-label="Command palette" onKeyDown={onKeyDown}
      onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      {open && <PaletteBody actions={actions} onClose={onClose} />}
    </dialog>
  );
}
