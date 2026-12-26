import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, ThumbsUp, Users, ArrowUpRight, Loader2, AlertCircle, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { getCategoryMeta } from '../lib/categories.js';
import StatusBadge from '../components/StatusBadge.jsx';

export default function ActivityPage() {
  const [tab, setTab] = useState('mine'); // 'mine' | 'upvoted'
  const [myPins, setMyPins] = useState([]);
  const [upvoted, setUpvoted] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [mineRes, upRes] = await Promise.all([
        api.get('/pins/mine'),
        api.get('/pins/upvoted'),
      ]);
      setMyPins(mineRes.pins || []);
      setUpvoted(upRes.pins || []);
    } catch (err) {
      setError(err.message || 'Could not load your activity.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleDelete = async (id) => {
    setBusyId(id);
    try {
      await api.delete(`/pins/${id}`);
      setMyPins((prev) => prev.filter((p) => p.id !== id));
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveVote = async (id) => {
    setBusyId(id);
    try {
      await api.delete(`/pins/${id}/vote`);
      setUpvoted((prev) => prev.filter((p) => p.id !== id));
    } finally {
      setBusyId(null);
    }
  };

  const list = tab === 'mine' ? myPins : upvoted;

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">My Activity</h1>
          <p className="mt-1 text-sm text-slate-500">Track your pinned needs, upvotes, and business updates.</p>
        </div>
        <Link
          to="/map"
          className="inline-flex w-fit items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
        >
          <MapPin className="h-4 w-4" /> Go to map
        </Link>
      </div>

      {/* Tabs */}
      <div className="mt-6 inline-flex rounded-xl bg-slate-200/70 p-1">
        <button
          type="button"
          onClick={() => setTab('mine')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            tab === 'mine' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <MapPin className="h-4 w-4" /> My Pins ({myPins.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('upvoted')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            tab === 'upvoted' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ThumbsUp className="h-4 w-4" /> My Upvotes ({upvoted.length})
        </button>
      </div>

      {error && (
        <div role="alert" className="mt-5 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-10 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-brand-600" /> Loading your activity...
        </div>
      ) : list.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-base font-bold text-slate-800">
            {tab === 'mine' ? 'You have not pinned any needs yet.' : 'You have not upvoted any needs yet.'}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {tab === 'mine'
              ? 'Head to the map and click a spot to pin what your neighborhood needs.'
              : 'Browse nearby pins on the map and upvote the ones you also want.'}
          </p>
          <Link
            to="/map"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          >
            Explore map
          </Link>
        </div>
      ) : (
        <ul className="mt-5 grid gap-3">
          {list.map((pin) => {
            const meta = getCategoryMeta(pin.category);
            const Icon = meta.icon;
            return (
              <li
                key={pin.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
                    style={{ backgroundColor: meta.color }}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-sm font-bold text-slate-900">{pin.title}</h2>
                      <StatusBadge status={pin.status} />
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {meta.label} · {pin.areaName}
                    </p>
                    {pin.statusNote && (
                      <p className="mt-1 rounded-lg bg-amber-50 px-2 py-1 text-xs text-amber-900">
                        Business note: {pin.statusNote}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-800">
                    <Users className="h-3.5 w-3.5 text-brand-600" />
                    {pin.supporterCount}
                  </span>
                  <Link
                    to={`/map?lat=${pin.lat}&lng=${pin.lng}&pinId=${pin.id}`}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    View <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                  {tab === 'mine' ? (
                    <button
                      type="button"
                      disabled={busyId === pin.id}
                      onClick={() => handleDelete(pin.id)}
                      aria-label={`Delete ${pin.title}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === pin.id}
                      onClick={() => handleRemoveVote(pin.id)}
                      className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Remove vote
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
