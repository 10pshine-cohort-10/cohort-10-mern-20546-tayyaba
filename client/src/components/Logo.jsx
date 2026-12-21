import { Link } from 'react-router-dom';
import { useId } from 'react';

export default function Logo({ to = '/', compact = false }) {
  // Unique gradient id per instance: a duplicate id inside a hidden copy would break the fill.
  const gradientId = `logo-g-${useId().replace(/:/g, '')}`;
  return (
    <Link to={to} className="logo" aria-label="Inkwell Notes home">
      <svg viewBox="0 0 64 64" width="30" height="30" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#d8b4fe" /><stop offset="1" stopColor="#7c3aed" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="16" fill="#1f2028" stroke="#2e303a" />
        <path d="M40.5 12.5c3.6-1.7 7.9.9 8 4.9.1 1.5-.4 3-1.4 4.1L30 41l-8 3 2.4-8.2L40.5 12.5z" fill={`url(#${gradientId})`} />
        <path d="M16 50h32" stroke="#c084fc" strokeWidth="4" strokeLinecap="round" opacity=".55" />
      </svg>
      {!compact && <span className="logo-text">Inkwell</span>}
    </Link>
  );
}
