import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useTitle } from '../hooks';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { fieldErrors } from '../utils';
import { ErrorMessage } from '../components/Feedback';
import { Field } from './RecipeForm';

const SHOW_DEMO_LOGINS = import.meta.env.DEV || import.meta.env.VITE_DEMO_LOGINS === 'true';

const DEMO_ACCOUNTS = [
  { label: 'Cook (Maria)', email: 'maria@example.com', password: 'Password123' },
  { label: 'Admin', email: 'admin@recipes.local', password: 'Admin@12345' },
];

function AuthShell({ title, lede, children, aside }) {
  return (
    <div className="auth">
      <div className="auth-card">
        <h1>{title}</h1>
        <p className="page-lede">{lede}</p>
        {children}
      </div>
      <div className="auth-aside" aria-hidden="true">{aside}</div>
    </div>
  );
}

export function Login() {
  useTitle('Log in');
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e, credentials = form) {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(credentials.email, credentials.password);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Welcome back"
      lede="Log in to save recipes, follow cooks and share your own."
      aside={<p>“Made the chana masala twice this week. The family asked for it again.”</p>}
    >
      <ErrorMessage error={error} />
      <form onSubmit={submit} className="stack">
        <Field label="Email or username">
          <input autoComplete="username" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required autoFocus />
        </Field>
        <Field label="Password">
          <input type="password" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
        </Field>
        <button className="btn btn-primary btn-large" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      </form>
      <p className="auth-switch">New here? <Link to="/register">Create an account</Link></p>

      {SHOW_DEMO_LOGINS && <div className="demo-box">
        <p className="small">Trying the demo? Log in as:</p>
        <div className="row">
          {DEMO_ACCOUNTS.map((a) => (
            <button key={a.email} type="button" className="btn btn-outline btn-small" disabled={busy} onClick={() => { setForm(a); submit(null, a); }}>{a.label}</button>
          ))}
        </div>
      </div>}
    </AuthShell>
  );
}

export function Register() {
  useTitle('Create an account');
  const { startSession } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: '', username: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);
  const [busy, setBusy] = useState(false);

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setError(null);
    try {
      const { data } = await api.post('/auth/register', form);
      if (!data.token) { setPending(true); return; }
      startSession(data);
      toast(`Welcome to Forkful, ${data.user.username}`);
      navigate('/');
    } catch (err) {
      setErrors(fieldErrors(err));
      if (!err.details) setError(err);
    } finally {
      setBusy(false);
    }
  }

  if (pending) {
    return (
      <AuthShell title="Almost there" lede="Your account was created and is waiting for an admin to approve it. You can log in once it's approved." aside={null}>
        <Link to="/login" className="btn btn-primary">Go to log in</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Join Forkful"
      lede="Share what you cook and keep the recipes you love in one place."
      aside={<p>“My sourdough finally has an open crumb thanks to Tom's notes.”</p>}
    >
      <ErrorMessage error={error} />
      <form onSubmit={submit} className="stack" noValidate>
        <Field label="Full name" hint="Optional" error={errors.fullName}>
          <input autoComplete="name" value={form.fullName} onChange={set('fullName')} />
        </Field>
        <Field label="Username" error={errors.username}>
          <input autoComplete="username" value={form.username} onChange={set('username')} required placeholder="letters, numbers and _" />
        </Field>
        <Field label="Email" error={errors.email}>
          <input type="email" autoComplete="email" value={form.email} onChange={set('email')} required />
        </Field>
        <Field label="Password" error={errors.password}>
          <input type="password" autoComplete="new-password" value={form.password} onChange={set('password')} required placeholder="At least 8 characters" />
        </Field>
        <button className="btn btn-primary btn-large" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
      </form>
      <p className="auth-switch">Already have an account? <Link to="/login">Log in</Link></p>
    </AuthShell>
  );
}
