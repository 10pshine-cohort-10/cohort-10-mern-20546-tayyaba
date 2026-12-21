export default function Spinner({ label = 'Loading…', fullscreen = false, size = 22 }) {
  return (
    <div className={fullscreen ? 'spinner-screen' : 'spinner-inline'} role="status" aria-live="polite">
      <span className="spinner" style={{ width: size, height: size }} aria-hidden="true" />
      <span className={fullscreen ? 'spinner-label' : 'sr-only'}>{label}</span>
    </div>
  );
}
