import { memo } from 'react';
import { Link } from 'react-router-dom';
import { timeAgo } from '../utils/format';
import { IconPin, IconTrash, IconEdit } from './Icons';

function NoteCard({ note, onTogglePin, onDelete, onTagClick, view = 'grid' }) {
  return (
    <article className={`note-card note-${note.color} ${view === 'list' ? 'is-list' : ''}`} aria-labelledby={`note-${note.id}-title`}>
      <span className="note-accent" aria-hidden="true" />
      <header className="note-card-head">
        <h3 id={`note-${note.id}-title`}>
          <Link to={`/notes/${note.id}`} className="stretched">{note.title}</Link>
        </h3>
        <div className="note-actions">
          <button type="button" className={`icon-btn ${note.isPinned ? 'is-active' : ''}`} onClick={() => onTogglePin(note)}
            aria-pressed={note.isPinned} aria-label={note.isPinned ? `Unpin ${note.title}` : `Pin ${note.title}`} title={note.isPinned ? 'Unpin' : 'Pin'}>
            <IconPin size={16} />
          </button>
          <Link to={`/notes/${note.id}`} className="icon-btn" aria-label={`Edit ${note.title}`} title="Edit"><IconEdit size={16} /></Link>
          <button type="button" className="icon-btn danger" onClick={() => onDelete(note)} aria-label={`Delete ${note.title}`} title="Delete">
            <IconTrash size={16} />
          </button>
        </div>
      </header>

      <p className="note-excerpt">{note.excerpt || <em className="muted">Empty note — click to start writing</em>}</p>

      <footer className="note-card-foot">
        <div className="note-tags">
          {note.tags.slice(0, 3).map((tag) => (
            <button type="button" key={tag} className="chip chip-sm" onClick={() => onTagClick?.(tag)}>#{tag}</button>
          ))}
          {note.tags.length > 3 && <span className="chip chip-sm chip-muted">+{note.tags.length - 3}</span>}
        </div>
        <time dateTime={new Date(note.updatedAt).toISOString()} title={new Date(note.updatedAt).toLocaleString()}>
          {timeAgo(note.updatedAt)}
        </time>
      </footer>
    </article>
  );
}

export default memo(NoteCard);
