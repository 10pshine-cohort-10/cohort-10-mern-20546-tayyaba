import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate, Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import Seo from '../components/Seo';
import Spinner from '../components/Spinner';
import { IconLogout, IconEdit } from '../components/Icons';
import { userApi } from '../api';
import { logout, updateProfile } from '../store/authSlice';
import { clearNotes } from '../store/notesSlice';
import { formatDate, initials, timeAgo, compactNumber } from '../utils/format';

export default function Profile() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: '', bio: '' });

  useEffect(() => {
    userApi.profile()
      .then((data) => {
        setProfile(data);
        setForm({ name: data.user.name, bio: data.user.bio || '' });
      })
      .catch((err) => setError(err.message));
  }, []);

  const save = async (e) => {
    e.preventDefault();
    const res = await dispatch(updateProfile({ name: form.name, bio: form.bio }));
    if (updateProfile.fulfilled.match(res)) {
      setProfile((p) => ({ ...p, user: res.payload }));
      setEditing(false);
      toast.success('Profile updated');
    } else {
      toast.error(res.payload?.details?.[0]?.message || res.payload?.message);
    }
  };

  const handleLogout = async () => {
    await dispatch(logout());
    dispatch(clearNotes());
    toast.info('Signed out');
    navigate('/login');
  };

  if (error) return <div className="page"><div className="alert alert-error" role="alert">{error}</div></div>;
  if (!profile) return <Spinner fullscreen label="Loading profile…" />;

  const { user, stats, topTags } = profile;

  return (
    <div className="page profile-page">
      <Seo title="Profile" path="/profile" noindex />
      <section className="profile-hero">
        <div className="avatar avatar-xl" aria-hidden="true">{initials(user.name)}</div>
        <div className="profile-id">
          {editing ? (
            <form onSubmit={save} className="profile-form">
              <label className="sr-only" htmlFor="pf-name">Name</label>
              <input id="pf-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} minLength={2} maxLength={80} required />
              <label className="sr-only" htmlFor="pf-bio">Bio</label>
              <textarea id="pf-bio" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} maxLength={280} rows={2} placeholder="A line about you…" />
              <div className="row-gap">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary btn-sm">Save</button>
              </div>
            </form>
          ) : (
            <>
              <h1>{user.name}</h1>
              <p className="muted">{user.email}</p>
              {user.bio && <p className="bio">{user.bio}</p>}
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}><IconEdit size={14} /> Edit profile</button>
            </>
          )}
        </div>
        <button type="button" className="btn btn-danger-ghost" onClick={handleLogout}><IconLogout size={16} /> Log out</button>
      </section>

      <ul className="stats">
        <li><strong>{stats.total}</strong><span>Notes</span></li>
        <li><strong>{stats.pinned}</strong><span>Pinned</span></li>
        <li><strong>{compactNumber(stats.words)}</strong><span>Words</span></li>
        <li><strong>{stats.tags}</strong><span>Tags</span></li>
      </ul>

      <div className="profile-grid">
        <section className="panel">
          <h2>Account</h2>
          <dl className="details">
            <div><dt>Member since</dt><dd>{formatDate(user.createdAt)}</dd></div>
            <div><dt>Last login</dt><dd>{user.lastLoginAt ? timeAgo(user.lastLoginAt) : 'This is your first session'}</dd></div>
            <div><dt>Last edit</dt><dd>{stats.lastEditedAt ? timeAgo(stats.lastEditedAt) : 'No notes yet'}</dd></div>
          </dl>
        </section>
        <section className="panel">
          <h2>Top tags</h2>
          {topTags.length ? (
            <ul className="bar-list">
              {topTags.map((t) => (
                <li key={t.name}>
                  <span>#{t.name}</span>
                  <span className="bar"><span style={{ width: `${(t.count / topTags[0].count) * 100}%` }} /></span>
                  <span className="count">{t.count}</span>
                </li>
              ))}
            </ul>
          ) : <p className="muted">Add tags to your notes to see them here. <Link to="/notes/new">Write a note</Link></p>}
        </section>
      </div>
    </div>
  );
}
