import { useId, useState } from 'react';
import { IconEye, IconEyeOff } from './Icons';

export default function FormField({ label, error, type = 'text', hint, children, ...inputProps }) {
  const id = useId();
  const [reveal, setReveal] = useState(false);
  const isPassword = type === 'password';
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <div className="field-control">
        <input id={id} type={isPassword && reveal ? 'text' : type} aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined} {...inputProps} />
        {isPassword && (
          <button type="button" className="reveal" onClick={() => setReveal((r) => !r)} aria-label={reveal ? 'Hide password' : 'Show password'}>
            {reveal ? <IconEyeOff size={16} /> : <IconEye size={16} />}
          </button>
        )}
      </div>
      {children}
      {error ? <p id={`${id}-err`} className="field-error" role="alert">{error}</p>
        : hint && <p id={`${id}-hint`} className="field-hint">{hint}</p>}
    </div>
  );
}
