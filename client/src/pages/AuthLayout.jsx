import Logo from '../components/Logo';

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="auth-page">
      <div className="glow glow-1" aria-hidden="true" />
      <aside className="auth-aside" aria-hidden="true">
        <Logo />
        <blockquote>
          “The palest ink is better than the best memory.”
          <cite>— Chinese proverb</cite>
        </blockquote>
        <div className="auth-cards">
          <div className="mini-card note-violet"><strong>Ideas</strong><span>Dark mode for the side project…</span></div>
          <div className="mini-card note-green"><strong>Groceries</strong><span>☑ oat milk ☐ coffee beans</span></div>
          <div className="mini-card note-amber"><strong>Interview prep</strong><span>Revise event loop & closures</span></div>
        </div>
      </aside>
      <main className="auth-main">
        <div className="auth-card">
          <div className="auth-logo-mobile"><Logo /></div>
          <h1>{title}</h1>
          <p className="muted">{subtitle}</p>
          {children}
          <p className="auth-footer">{footer}</p>
        </div>
      </main>
    </div>
  );
}
