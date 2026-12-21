import { Link, useRouteError } from 'react-router-dom';

/** Friendly fallback for unexpected rendering errors (instead of a blank screen). */
export default function RouteError() {
  const error = useRouteError();
  console.error(error);
  return (
    <div className="not-found" role="alert">
      <p className="big-404" aria-hidden="true">Oops</p>
      <h1>Something smudged the ink.</h1>
      <p className="muted">An unexpected error occurred. Reloading usually fixes it.</p>
      <div className="row-gap">
        <button type="button" className="btn btn-ghost" onClick={() => window.location.reload()}>Reload</button>
        <Link to="/dashboard" className="btn btn-primary">Back to my notes</Link>
      </div>
    </div>
  );
}
