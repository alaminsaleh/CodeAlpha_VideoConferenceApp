import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import AuthLayout, { Field } from '../components/AuthLayout.jsx';

export default function Register() {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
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
      login(await api('/auth/register', { method: 'POST', body: form }));
      navigate(location.state?.from || '/');
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Create your account 🎉" subtitle="Free forever. Start your first meeting in a minute.">
      <form onSubmit={submit} className="space-y-4">
        <Field icon="👤" label="Your name (others will see this)">
          <input className="input pl-10" placeholder="Your name" required autoFocus value={form.name} onChange={set('name')} />
        </Field>
        <Field icon="✉️" label="Email">
          <input className="input pl-10" type="email" placeholder="you@example.com" required value={form.email} onChange={set('email')} />
        </Field>
        <Field icon="🔒" label="Password">
          <input className="input pl-10 pr-16" type={showPw ? 'text' : 'password'} placeholder="At least 6 characters" required minLength={6} value={form.password} onChange={set('password')} />
          <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-blue-600">
            {showPw ? 'Hide' : 'Show'}
          </button>
        </Field>
        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">⚠️ {error}</p>}
        <button className="btn flex w-full items-center justify-center gap-2 py-3 text-base" disabled={loading}>
          {loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />}
          {loading ? 'Creating account...' : 'Create account'}
        </button>
        <p className="text-center text-sm text-slate-500">
          Already have an account? <Link to="/login" state={location.state} className="font-semibold text-blue-600 hover:underline">Log in</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
