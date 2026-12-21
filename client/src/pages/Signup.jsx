import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import AuthLayout from './AuthLayout';
import FormField from '../components/FormField';
import Seo from '../components/Seo';
import { register } from '../store/authSlice';
import { validateSignup, passwordStrength, detailsToErrors } from '../utils/validation';

const STRENGTH = ['Too weak', 'Weak', 'Okay', 'Strong', 'Excellent'];

export default function Signup() {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const { submitting, error } = useSelector((s) => s.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const strength = passwordStrength(form.password);

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    const found = validateSignup(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    const { confirm: _confirm, ...data } = form;
    const result = await dispatch(register(data));
    if (register.fulfilled.match(result)) {
      toast.success('Account created. Welcome to Inkwell!');
      navigate('/dashboard', { replace: true });
    } else if (result.payload?.details) {
      setErrors(detailsToErrors(result.payload.details));
    }
  };

  return (
    <AuthLayout title="Create your notebook" subtitle="Free forever. Takes less than a minute."
      footer={<>Already have an account? <Link to="/login">Log in</Link></>}>
      <Seo title="Sign up" path="/signup" description="Create a free Inkwell Notes account and start writing private, rich-text notes." />
      <form onSubmit={onSubmit} noValidate className="auth-form">
        {error && !error.details && <div className="alert alert-error" role="alert">{error.message}</div>}
        <FormField label="Full name" name="name" autoComplete="name" value={form.name} onChange={update} error={errors.name} placeholder="Ayesha Khan" />
        <FormField label="Email" name="email" type="email" autoComplete="email" value={form.email} onChange={update} error={errors.email} placeholder="you@example.com" />
        <FormField label="Password" name="password" type="password" autoComplete="new-password" value={form.password} onChange={update} error={errors.password} hint="At least 8 characters with a letter and a number">
          {form.password && (
            <div className={`strength strength-${strength}`} aria-live="polite">
              <div className="strength-bar"><span /></div>
              <small>{STRENGTH[strength]}</small>
            </div>
          )}
        </FormField>
        <FormField label="Confirm password" name="confirm" type="password" autoComplete="new-password" value={form.confirm} onChange={update} error={errors.confirm} placeholder="Repeat your password" />
        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthLayout>
  );
}
