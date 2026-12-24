import { useSelector } from 'react-redux';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import Spinner from './Spinner';

const useAuthState = () => useSelector((s) => s.auth.status);

/** Only signed-in users may pass; others are sent to /login and returned afterwards. */
export function ProtectedRoute() {
  const status = useAuthState();
  const location = useLocation();
  if (status === 'idle' || status === 'loading') return <Spinner fullscreen label="Opening your notebook…" />;
  if (status !== 'authenticated') return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

/** Login / sign-up pages redirect away when the user is already signed in. */
export function PublicOnlyRoute() {
  const status = useAuthState();
  if (status === 'authenticated') return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
