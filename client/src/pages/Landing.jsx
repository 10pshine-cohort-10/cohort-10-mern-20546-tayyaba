import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import Logo from '../components/Logo';
import Seo from '../components/Seo';
import { IconBolt, IconLock, IconSearch, IconTag, IconDownload, IconSparkle } from '../components/Icons';

const FEATURES = [
  { icon: IconSparkle, title: 'Rich-text editor', text: 'Headings, checklists, highlights, quotes, code blocks and links. Formatting that gets out of your way.' },
  { icon: IconLock, title: 'Private by design', text: 'Every note belongs to your account only. Passwords are hashed with bcrypt and sessions live in secure cookies.' },
  { icon: IconBolt, title: 'Real-time sync', text: 'Edit in one tab and watch every other tab and device update instantly, powered by WebSockets.' },
  { icon: IconSearch, title: 'Instant search', text: 'Find any note by title or content as you type, then filter by tag, pins or date.' },
  { icon: IconTag, title: 'Tags & pins', text: 'Colour-code notes, pin what matters and group ideas with tags you create on the fly.' },
  { icon: IconDownload, title: 'Import & export', text: 'Your notes are yours. Back them up to a JSON file and bring them back any time.' },
];

const FAQ = [
  { q: 'Is Notarang free to use?', a: 'Yes. Create an account and start writing. There are no limits on the number of notes.' },
  { q: 'Who can read my notes?', a: 'Only you. Every request is authenticated and every query is scoped to your account.' },
  { q: 'Can I move my notes elsewhere?', a: 'Export all notes as a JSON file from your dashboard and import them again whenever you like.' },
];

export default function Landing() {
  const signedIn = useSelector((s) => s.auth.status === 'authenticated');
  const cta = signedIn ? '/dashboard' : '/signup';

  return (
    <div className="landing">
      <Seo path="/" description="Notarang is a fast, private notes app with a rich-text editor, tags, pins, instant search, import/export and real-time sync across devices." />
      <div className="glow glow-1" aria-hidden="true" />
      <div className="glow glow-2" aria-hidden="true" />

      <header className="site-header">
        <Logo />
        <nav aria-label="Main">
          <a href="#features">Features</a>
          <a href="#faq">FAQ</a>
          {signedIn ? (
            <Link to="/dashboard" className="btn btn-primary btn-sm">Open dashboard</Link>
          ) : (
            <>
              <Link to="/login">Log in</Link>
              <Link to="/signup" className="btn btn-primary btn-sm">Get started</Link>
            </>
          )}
        </nav>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <p className="eyebrow"><span className="dot" /> Now with real-time sync</p>
          <h1 id="hero-title">Your thoughts,<br /><em>beautifully kept.</em></h1>
          <p className="lede">
            Notarang is a calm, dark-mode notebook for ideas, to-dos and everything in between.
            Write in rich text, organise with tags and find anything in a keystroke.
          </p>
          <div className="hero-cta">
            <Link to={cta} className="btn btn-primary btn-lg">{signedIn ? 'Go to my notes' : 'Start writing for free'}</Link>
            {!signedIn && <Link to="/login" className="btn btn-ghost btn-lg">I have an account</Link>}
          </div>

          <figure className="hero-preview" aria-label="Preview of the Notarang editor">
            <div className="window">
              <div className="window-bar">
                <span className="traffic red" /><span className="traffic yellow" /><span className="traffic green" />
                <span className="window-title">Sprint retro · Notarang</span>
              </div>
              <div className="window-body">
                <div className="preview-title">Sprint 14 retro ✨</div>
                <div className="preview-tags"><span className="chip chip-sm">#work</span><span className="chip chip-sm">#team</span></div>
                <p><strong>What went well:</strong> shipped auth and the notes API a day early.</p>
                <ul className="preview-tasks">
                  <li className="done">Write Mocha tests for services</li>
                  <li className="done">Wire Pino request logging</li>
                  <li>Run SonarQube scan before demo</li>
                </ul>
                <blockquote>“Small notes, big ideas.”</blockquote>
              </div>
            </div>
          </figure>
        </section>

        <section id="features" className="features" aria-labelledby="features-title">
          <h2 id="features-title">Everything a notebook should be</h2>
          <p className="section-lede">Thoughtful features, no clutter. Built for people who write a lot.</p>
          <ul className="feature-grid">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="feature">
                <span className="feature-icon"><Icon size={20} /></span>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="faq" className="faq" aria-labelledby="faq-title">
          <h2 id="faq-title">Questions, answered</h2>
          {FAQ.map(({ q, a }) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </section>

        <section className="final-cta">
          <h2>Ready to clear your head?</h2>
          <Link to={cta} className="btn btn-primary btn-lg">{signedIn ? 'Open dashboard' : 'Create your free account'}</Link>
        </section>
      </main>

      <footer className="site-footer">
        <Logo compact />
        <p>© {new Date().getFullYear()} Notarang. Built with React, Node.js and MySQL.</p>
      </footer>
    </div>
  );
}
