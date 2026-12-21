import { lazy, Suspense, useEffect } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { fetchCurrentUser } from './store/authSlice';
import { ProtectedRoute, PublicOnlyRoute } from './components/RouteGuards';
import AppShell from './components/layout/AppShell';
import Spinner from './components/Spinner';
import Landing from './pages/Landing';
import NotFound from './pages/NotFound';
import RouteError from './pages/RouteError';

// Route-level code splitting keeps the landing page small and fast (good for SEO / Core Web Vitals).
const Login = lazy(() => import('./pages/Login'));
const Signup = lazy(() => import('./pages/Signup'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const NoteEditor = lazy(() => import('./pages/NoteEditor'));
const Profile = lazy(() => import('./pages/Profile'));

const page = (Component) => (
  <Suspense fallback={<Spinner fullscreen />}><Component /></Suspense>
);

export const routes = [{
  errorElement: <RouteError />,
  children: [
    { path: '/', element: <Landing /> },
    {
      element: <PublicOnlyRoute />,
      children: [
        { path: '/login', element: page(Login) },
        { path: '/signup', element: page(Signup) },
      ],
    },
    {
      element: <ProtectedRoute />,
      children: [{
        element: <AppShell />,
        children: [
          { path: '/dashboard', element: page(Dashboard) },
          { path: '/notes/new', element: page(NoteEditor) },
          { path: '/notes/:id', element: page(NoteEditor) },
          { path: '/profile', element: page(Profile) },
        ],
      }],
    },
    { path: '*', element: <NotFound /> },
  ],
}];

const router = createBrowserRouter(routes);

export default function App() {
  const dispatch = useDispatch();
  useEffect(() => { dispatch(fetchCurrentUser()); }, [dispatch]);

  return (
    <>
      <RouterProvider router={router} />
      <ToastContainer position="bottom-right" theme="dark" autoClose={2800} newestOnTop closeOnClick pauseOnFocusLoss={false} />
    </>
  );
}
