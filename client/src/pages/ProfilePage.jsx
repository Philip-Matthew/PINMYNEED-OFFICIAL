import { useState } from 'react';
import { User, Mail, Shield, MapPin, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../lib/auth.jsx';

export default function ProfilePage() {
  const { user, updateProfile, logout } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [defaultArea, setDefaultArea] = useState(user?.defaultArea || '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      await updateProfile({
        name: name.trim(),
        defaultArea: defaultArea.trim() || null,
      });
      setMessage('Profile updated successfully.');
    } catch (err) {
      setError(err.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-2xl font-extrabold text-slate-900">Profile & Settings</h1>
      <p className="mt-1 text-sm text-slate-500">Manage your account information and fallback map area.</p>

      <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-6 flex items-center gap-4 border-b border-slate-100 pb-5">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-100 text-brand-700">
            <User className="h-7 w-7" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">{user?.name}</h2>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                {user?.email}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 font-semibold uppercase text-brand-700">
                <Shield className="h-3 w-3" aria-hidden="true" />
                {user?.role === 'business' ? 'Business Owner' : 'People'}
              </span>
            </div>
          </div>
        </div>

        {message && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {message}
          </div>
        )}
        {error && (
          <div role="alert" className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="profile-name" className="mb-1 block text-sm font-medium text-slate-700">
              Display name
            </label>
            <input
              id="profile-name"
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          <div>
            <label htmlFor="profile-area" className="mb-1 flex items-center gap-1.5 text-sm font-medium text-slate-700">
              <MapPin className="h-4 w-4 text-slate-400" aria-hidden="true" />
              Default fallback area
            </label>
            <input
              id="profile-area"
              type="text"
              value={defaultArea}
              onChange={(e) => setDefaultArea(e.target.value)}
              placeholder="e.g., T. Nagar, Chennai"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
            />
            <p className="mt-1 text-xs text-slate-400">
              Used when location permission is denied. By default, the map asks for your live location on load.
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-600">
            {user?.role === 'people' ? (
              <p>
                <strong>Privacy notice:</strong> Your name and email are never shown to Business Owners.
                They only see anonymized supporter totals on pins and hotspots.
              </p>
            ) : (
              <p>
                <strong>Business account rules:</strong> You can explore demand, inspect hotspots, save
                locations to your watchlist, and update pin statuses—without pinning or upvoting.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Save changes
            </button>
            <button
              type="button"
              onClick={logout}
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200"
            >
              Log out
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
