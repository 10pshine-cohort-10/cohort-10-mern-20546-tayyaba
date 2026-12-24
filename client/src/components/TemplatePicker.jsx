import { TEMPLATES } from '../utils/templates';

/** Row of starting points shown while a new note is still empty. */
export default function TemplatePicker({ onPick }) {
  return (
    <div className="template-picker" role="group" aria-label="Start from a template">
      <span className="template-label">Start from a template</span>
      {TEMPLATES.map((t) => (
        <button key={t.id} type="button" className={`template-card note-${t.color}`} onClick={() => onPick(t.id)}>
          <strong>{t.label}</strong>
          <small>{t.description}</small>
        </button>
      ))}
    </div>
  );
}
