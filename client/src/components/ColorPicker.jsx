export const COLORS = ['violet', 'blue', 'green', 'amber', 'rose', 'slate'];

export default function ColorPicker({ value, onChange }) {
  return (
    <div className="color-picker" role="radiogroup" aria-label="Note colour">
      {COLORS.map((c) => (
        <button key={c} type="button" role="radio" aria-checked={value === c} aria-label={c}
          title={c} className={`swatch swatch-${c} ${value === c ? 'is-selected' : ''}`} onClick={() => onChange(c)} />
      ))}
    </div>
  );
}
