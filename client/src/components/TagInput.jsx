import { useState } from 'react';
import { IconX } from './Icons';

const MAX_TAGS = 10;
export const normaliseTag = (value) => value.trim().toLowerCase().replace(/^#/, '').replace(/\s+/g, '-').slice(0, 40);

/** Chip-style tag editor: Enter or comma adds, Backspace on empty input removes the last tag. */
export default function TagInput({ value, onChange, suggestions = [] }) {
  const [draft, setDraft] = useState('');

  const add = (raw) => {
    const tag = normaliseTag(raw);
    if (!tag || value.includes(tag) || value.length >= MAX_TAGS) return;
    onChange([...value, tag]);
    setDraft('');
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      add(draft);
    } else if (e.key === 'Backspace' && !draft && value.length) {
      onChange(value.slice(0, -1));
    }
  };

  const unused = suggestions.filter((s) => !value.includes(s) && s.includes(normaliseTag(draft))).slice(0, 5);

  return (
    <div className="tag-input">
      {value.map((tag) => (
        <span key={tag} className="chip">
          #{tag}
          <button type="button" onClick={() => onChange(value.filter((t) => t !== tag))} aria-label={`Remove tag ${tag}`}><IconX size={12} /></button>
        </span>
      ))}
      {value.length < MAX_TAGS && (
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => draft && add(draft)}
          placeholder={value.length ? 'Add tag…' : 'Add tags (press Enter)'}
          aria-label="Add tag"
          list="tag-suggestions"
        />
      )}
      <datalist id="tag-suggestions">
        {unused.map((s) => <option key={s} value={s} />)}
      </datalist>
    </div>
  );
}
