import { useMemo, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import Logo from '../Logo';
import CommandPalette from '../CommandPalette';
import { IconNotes, IconPlus, IconUser, IconLogout, IconMenu, IconTag, IconX, IconSearch, IconPin } from '../Icons';
import { logout } from '../../store/authSlice';
import { clearNotes, setFilter } from '../../store/notesSlice';
import useRealtime from '../../hooks/useRealtime';
import useHotkeys from '../../hooks/useHotkeys';
import { TEMPLATES } from '../../utils/templates';
import { initials } from '../../utils/format';

/** Signed-in layout: sidebar navigation (collapsible on mobile) + routed content. */
export default function AppShell() {
  const user = useSelector((s) => s.auth.user);
  const tags = useSelector((s) => s.notes.tags);
  const activeTag = useSelector((s) => s.notes.filters.tag);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const live = useRealtime(Boolean(user));
  const [open, setOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useHotkeys({
    // Another open dialog (such as a delete confirmation) has to be answered first.
    'mod+k': () => setPaletteOpen(!paletteOpen && !document.querySelector('dialog[open]')),
  });

  const handleLogout = async () => {
    await dispatch(logout());
    dispatch(clearNotes());
    toast.info('Signed out. See you soon!');
    navigate('/login');
  };

  const pickTag = (tag) => {
    dispatch(setFilter({ tag: activeTag === tag ? '' : tag }));
    navigate('/dashboard');
    setOpen(false);
  };

  const actions = useMemo(() => [
    { id: 'new', label: 'New note', keywords: 'create write blank', icon: <IconPlus size={16} />, run: () => navigate('/notes/new') },
    ...TEMPLATES.map((t) => ({
      id: `new-${t.id}`, label: `New from template: ${t.label}`, keywords: 'create', icon: <IconNotes size={16} />,
      run: () => navigate('/notes/new', { state: { template: t.id } }),
    })),
    { id: 'all', label: 'Go to all notes', keywords: 'dashboard home', icon: <IconNotes size={16} />, run: () => { dispatch(setFilter({ tag: '', pinned: 'all' })); navigate('/dashboard'); } },
    { id: 'pinned', label: 'Show pinned notes', keywords: 'dashboard filter', icon: <IconPin size={16} />, run: () => { dispatch(setFilter({ tag: '', pinned: 'true' })); navigate('/dashboard'); } },
    { id: 'profile', label: 'Go to profile', keywords: 'account stats', icon: <IconUser size={16} />, run: () => navigate('/profile') },
  ], [dispatch, navigate]);

  return (
    <div className={`app-shell ${open ? 'nav-open' : ''}`}>
      <a href="#main" className="skip-link">Skip to content</a>
      <header className="mobile-bar">
        <Logo to="/dashboard" />
        <button type="button" className="icon-btn" onClick={() => setOpen((o) => !o)} aria-label="Toggle navigation" aria-expanded={open}>
          {open ? <IconX /> : <IconMenu />}
        </button>
      </header>

      <aside className="sidebar" aria-label="Primary">
        <div className="sidebar-top"><Logo to="/dashboard" /></div>

        <button type="button" className="btn btn-primary btn-block" onClick={() => { navigate('/notes/new'); setOpen(false); }}>
          <IconPlus size={16} /> New note <kbd>N</kbd>
        </button>

        <button type="button" className="btn btn-ghost btn-block palette-trigger" onClick={() => { setPaletteOpen(true); setOpen(false); }}>
          <IconSearch size={16} /> Quick search <kbd>Ctrl K</kbd>
        </button>

        <nav className="side-nav">
          <NavLink to="/dashboard" onClick={() => setOpen(false)}><IconNotes size={17} /> All notes</NavLink>
          <NavLink to="/profile" onClick={() => setOpen(false)}><IconUser size={17} /> Profile</NavLink>
        </nav>

        {tags.length > 0 && (
          <section className="side-section" aria-labelledby="tags-heading">
            <h2 id="tags-heading" className="side-heading"><IconTag size={13} /> Tags</h2>
            <ul className="side-tags">
              {tags.slice(0, 12).map((t) => (
                <li key={t.name}>
                  <button type="button" className={activeTag === t.name ? 'is-active' : ''} onClick={() => pickTag(t.name)}>
                    <span>#{t.name}</span><span className="count">{t.count}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="sidebar-bottom">
          <div className={`live-indicator ${live ? 'is-live' : ''}`} title={live ? 'Real-time sync is on' : 'Connecting…'}>
            <span className="dot" /> {live ? 'Live sync' : 'Offline'}
          </div>
          <div className="user-chip">
            <span className="avatar">{initials(user?.name)}</span>
            <span className="user-meta">
              <strong>{user?.name}</strong>
              <small>{user?.email}</small>
            </span>
            <button type="button" className="icon-btn" onClick={handleLogout} aria-label="Log out" title="Log out"><IconLogout size={17} /></button>
          </div>
        </div>
      </aside>
      {open && <button type="button" className="scrim" aria-label="Close navigation" onClick={() => setOpen(false)} />}

      <main id="main" className="app-main" tabIndex={-1}>
        <Outlet />
      </main>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} actions={actions} />
    </div>
  );
}
