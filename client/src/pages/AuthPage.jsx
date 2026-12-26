import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { MapPin, Store, Loader2, AlertCircle } from 'lucide-react';
import { useAuth } from '../lib/auth.jsx';

export default function AuthPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, login, signup } = useAuth();

  const initialMode = searchParams.get('mode') === 'login' ? 'login' : 'signup';
  const initialRole = searchParams.get('role') === 'business' ? 'business' : 'people';

  const [mode, setMode] = useState(initialMode);
  const [role, setRole] = useState(initialRole);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setMode(searchParams.get('mode') === 'login' ? 'login' : 'signup');
    if (searchParams.get('role') === 'business' || searchParams.get('role') === 'people') {
      setRole(searchParams.get('role'));
    }
  }, [searchParams]);

  useEffect(() => {
    if (user) {
      navigate(user.role === 'business' ? '/business' : '/map', { replace: true });
    }
  }, [user, navigate]);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    const next = new URLSearchParams(searchParams);
    next.set('mode', nextMode);
    setSearchParams(next, { replace: true });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedUser =
        mode === 'login'
          ? await login(email, password)
          : await signup({ name, email, password, role });
      navigate(loggedUser.role === 'business' ? '/business' : '/map', { replace: true });
    } catch (err) {
      setError(err.message || 'Authentication failed. Please check your details.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-panel sm:p-8">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-extrabold text-slate-900">
            {mode === 'login' ? 'Welcome back' : 'Create your account'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {mode === 'login'
              ? 'Log in to access your map and activity.'
              : 'Pick your role — you can explore right away.'}
          </p>
        </div>

        {/* Mode toggle */}
        <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => switchMode('signup')}
            className={`rounded-lg py-2 text-sm font-semibold transition ${
              mode === 'signup' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sign up
          </button>
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`rounded-lg py-2 text-sm font-semibold transition ${
              mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Log in
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <>
              <fieldset>
                <legend className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Choose your role
                </legend>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setRole('people')}
                    aria-pressed={role === 'people'}
                    className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 p-3.5 text-center transition ${
                      role === 'people'
                        ? 'border-brand-600 bg-brand-50 text-brand-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <MapPin className={`h-5 w-5 ${role === 'people' ? 'text-brand-600' : 'text-slate-400'}`} />
                    <span className="text-sm font-bold">People</span>
                    <span className="text-[11px] leading-tight opacity-80">Pin & upvote needs</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('business')}
                    aria-pressed={role === 'business'}
                    className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 p-3.5 text-center transition ${
                      role === 'business'
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <Store className={`h-5 w-5 ${role === 'business' ? 'text-accent-500' : 'text-slate-400'}`} />
                    <span className="text-sm font-bold">Business</span>
                    <span className="text-[11px] leading-tight opacity-80">Explore demand</span>
                  </button>
                </div>
              </fieldset>

              <div>
                <label htmlFor="auth-name" className="mb-1 block text-sm font-medium text-slate-700">
                  {role === 'business' ? 'Business or owner name' : 'Full name'}
                </label>
                <input
                  id="auth-name"
                  name="name"
                  type="text"
                  required
                  minLength={2}
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={role === 'business' ? 'Madras Brew Co.' : 'Karthik Raman'}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                />
              </div>
            </>
          )}

          <div>
            <label htmlFor="auth-email" className="mb-1 block text-sm font-medium text-slate-700">
              Email address
            </label>
            <input
              id="auth-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="mb-1 block text-sm font-medium text-slate-700">
              Password
            </label>
            <input
              id="auth-password"
              name="password"
              type="password"
              required
              minLength={mode === 'signup' ? 6 : 1}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {mode === 'login' ? 'Log in' : `Sign up as ${role === 'business' ? 'Business Owner' : 'People'}`}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-500">
          <Link to="/" className="hover:text-slate-700 hover:underline">
            ← Back to home
          </Link>
        </p>
      </div>
    </main>
  );
}
