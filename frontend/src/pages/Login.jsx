import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import AuthLayout, { Field } from '../components/AuthLayout.jsx';

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      login(await api('/auth/login', { method: 'POST', body: form }));
      navigate(location.state?.from || '/'); // back to the meeting link if they came from one
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Welcome back 👋" subtitle="Log in to start or join a meeting.">
      <form onSubmit={submit} className="space-y-4">
        <Field icon="✉️" label="Email">
          <input className="input pl-10" type="email" placeholder="you@example.com" required autoFocus value={form.email} onChange={set('email')} />
        </Field>
        <Field icon="🔒" label="Password">
          <input className="input pl-10 pr-16" type={showPw ? 'text' : 'password'} placeholder="Your password" required value={form.password} onChange={set('password')} />
          <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-blue-600">
            {showPw ? 'Hide' : 'Show'}
          </button>
        </Field>
        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">⚠️ {error}</p>}
        <button className="btn flex w-full items-center justify-center gap-2 py-3 text-base" disabled={loading}>
          {loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />}
          {loading ? 'Logging in...' : 'Log in →'}
        </button>
        <p className="text-center text-sm text-slate-500">
          New here? <Link to="/register" state={location.state} className="font-semibold text-blue-600 hover:underline">Create an account</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
