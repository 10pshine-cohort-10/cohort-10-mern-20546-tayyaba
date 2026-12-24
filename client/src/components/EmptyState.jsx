export default function EmptyState({ title, message, action, illustration = 'notes' }) {
  return (
    <div className="empty-state">
      <div className={`empty-illustration empty-${illustration}`} aria-hidden="true">
        <span /><span /><span />
      </div>
      <h2>{title}</h2>
      <p>{message}</p>
      {action}
    </div>
  );
}
