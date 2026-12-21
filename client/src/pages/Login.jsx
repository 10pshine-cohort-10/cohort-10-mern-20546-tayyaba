import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import AuthLayout from './AuthLayout';
import FormField from '../components/FormField';
import Seo from '../components/Seo';
import { login } from '../store/authSlice';
import { validateLogin } from '../utils/validation';

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const { submitting, error } = useSelector((s) => s.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    const found = validateLogin(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    const result = await dispatch(login(form));
    if (login.fulfilled.match(result)) {
      toast.success(`Welcome back, ${result.payload.name.split(' ')[0]}!`);
      navigate(location.state?.from || '/dashboard', { replace: true });
    }
  };

  return (
    <AuthLayout title="Welcome back" subtitle="Log in to pick up where you left off."
      footer={<>New to Inkwell? <Link to="/signup">Create an account</Link></>}>
      <Seo title="Log in" path="/login" description="Log in to Inkwell Notes to access your private rich-text notes." />
      <form onSubmit={onSubmit} noValidate className="auth-form">
        {error && <div className="alert alert-error" role="alert">{error.message}</div>}
        <FormField label="Email" name="email" type="email" autoComplete="email" value={form.email} onChange={update} error={errors.email} placeholder="you@example.com" />
        <FormField label="Password" name="password" type="password" autoComplete="current-password" value={form.password} onChange={update} error={errors.password} placeholder="••••••••" />
        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={submitting}>
          {submitting ? 'Logging in…' : 'Log in'}
        </button>
      </form>
    </AuthLayout>
  );
}
