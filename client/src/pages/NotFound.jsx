import { Link } from 'react-router-dom';
import Seo from '../components/Seo';

export default function NotFound() {
  return (
    <div className="not-found">
      <Seo title="Page not found" noindex />
      <p className="big-404" aria-hidden="true">404</p>
      <h1>This page was never written.</h1>
      <p className="muted">The link may be broken, or the note was deleted.</p>
      <Link to="/" className="btn btn-primary">Take me home</Link>
    </div>
  );
}
