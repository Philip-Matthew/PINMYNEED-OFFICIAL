import { useState, useEffect } from 'react';
import { AlertTriangle, ThumbsUp, Loader2, MapPin, Check } from 'lucide-react';
import { CATEGORIES, getCategoryMeta } from '../lib/categories.js';
import { api } from '../lib/api.js';

export default function PinForm({
  mode = 'create', // 'create' | 'edit'
  position,
  initialPin = null,
  areaNameHint = '',
  onSave,
  onCancel,
  onSelectNearbyPin,
  onUpvoteNearby,
}) {
  const [title, setTitle] = useState(initialPin?.title || '');
  const [category, setCategory] = useState(initialPin?.category || 'Tea/Coffee Shop');
  const [description, setDescription] = useState(initialPin?.description || '');
  const [areaName, setAreaName] = useState(initialPin?.areaName || areaNameHint || '');
  const [checkingNearby, setCheckingNearby] = useState(false);
  const [nearbyMatches, setNearbyMatches] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [upvotingId, setUpvotingId] = useState(null);

  useEffect(() => {
    if (areaNameHint && mode === 'create' && !areaName) {
      setAreaName(areaNameHint);
    }
  }, [areaNameHint, mode, areaName]);

  // Reverse geocode when position changes in create mode
  useEffect(() => {
    if (mode !== 'create' || !position) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const res = await api.get('/geocode/reverse', {
          params: { lat: position.lat, lng: position.lng },
        });
        if (active && res.areaName) {
          setAreaName(res.areaName);
        }
      } catch {
        // Keep manual input if reverse geocoding fails
      }
    }, 350);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [position?.lat, position?.lng, mode]);

  // Duplicate prevention: check open pins of same category within 200 m
  useEffect(() => {
    if (mode !== 'create' || !position) {
      setNearbyMatches([]);
      return;
    }
    let active = true;
    const timer = setTimeout(async () => {
      setCheckingNearby(true);
      try {
        const data = await api.get('/pins/nearby', {
          params: { lat: position.lat, lng: position.lng, category },
        });
        if (active) setNearbyMatches(data.matches || []);
      } catch {
        if (active) setNearbyMatches([]);
      } finally {
        if (active) setCheckingNearby(false);
      }
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [position?.lat, position?.lng, category, mode]);

  const handleUpvoteMatch = async (match) => {
    if (match.isOwner || match.hasUpvoted) {
      onSelectNearbyPin?.(match);
      return;
    }
    setUpvotingId(match.id);
    try {
      await onUpvoteNearby?.(match);
      setNearbyMatches((prev) =>
        prev.map((m) =>
          m.id === match.id
            ? { ...m, hasUpvoted: true, supporterCount: m.supporterCount + 1 }
            : m
        )
      );
    } finally {
      setUpvotingId(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!position) {
      setError('Please pick a location on the map first.');
      return;
    }
    setSubmitting(true);
    try {
      await onSave({
        title: title.trim(),
        category,
        description: description.trim() || null,
        areaName: areaName.trim() || `${position.lat.toFixed(4)}, ${position.lng.toFixed(4)}`,
        lat: Number(position.lat.toFixed(6)),
        lng: Number(position.lng.toFixed(6)),
      });
    } catch (err) {
      setError(err.message || 'Could not save pin.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {position && (
        <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <MapPin className="h-3.5 w-3.5 text-accent-600" aria-hidden="true" />
            {position.lat.toFixed(5)}, {position.lng.toFixed(5)}
          </span>
          <span className="text-[11px] text-slate-400">Drag marker to adjust</span>
        </div>
      )}

      {/* Duplicate Detection Banner */}
      {mode === 'create' && nearbyMatches.length > 0 && (
        <div
          role="status"
          className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-amber-950"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold">
                Similar {category} need{nearbyMatches.length > 1 ? 's' : ''} within 200 m
              </p>
              <p className="mt-0.5 text-[11px] text-amber-800">
                Upvoting concentrates demand—or you can still post a new pin below.
              </p>
              <ul className="mt-2 space-y-1.5">
                {nearbyMatches.slice(0, 3).map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/90 px-2.5 py-2 text-xs shadow-sm"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectNearbyPin?.(m)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate font-semibold text-slate-900">{m.title}</p>
                      <p className="text-[11px] text-slate-500">
                        {m.distanceMeters} m away · {m.supporterCount} supporter{m.supporterCount === 1 ? '' : 's'}
                      </p>
                    </button>
                    {m.isOwner ? (
                      <span className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-500">
                        Yours
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={upvotingId === m.id || m.hasUpvoted}
                        onClick={() => handleUpvoteMatch(m)}
                        className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                          m.hasUpvoted
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-brand-600 text-white hover:bg-brand-700'
                        }`}
                      >
                        {m.hasUpvoted ? (
                          <>
                            <Check className="h-3 w-3" /> Supported
                          </>
                        ) : upvotingId === m.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <>
                            <ThumbsUp className="h-3 w-3" /> Upvote
                          </>
                        )}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      <div>
        <label htmlFor="pin-category" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
          Category
        </label>
        <div className="relative">
          <select
            id="pin-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
          >
            {CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        {checkingNearby && (
          <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
            <Loader2 className="h-3 w-3 animate-spin" /> Checking nearby open pins within 200 m...
          </p>
        )}
      </div>

      <div>
        <label htmlFor="pin-title" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
          What does this locality need?
        </label>
        <input
          id="pin-title"
          type="text"
          required
          minLength={3}
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={`e.g., ${getCategoryMeta(category).key === 'Tea/Coffee Shop' ? 'Morning filter coffee & tea shop' : `Need a ${category.toLowerCase()} nearby`}`}
          className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
        />
      </div>

      <div>
        <label htmlFor="pin-area" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
          Area name
        </label>
        <input
          id="pin-area"
          type="text"
          required
          minLength={2}
          maxLength={150}
          value={areaName}
          onChange={(e) => setAreaName(e.target.value)}
          placeholder="e.g., T. Nagar, Chennai"
          className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
        />
      </div>

      <div>
        <label htmlFor="pin-desc" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
          Notes <span className="font-normal normal-case text-slate-400">(optional)</span>
        </label>
        <textarea
          id="pin-desc"
          rows={3}
          maxLength={600}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Share hours needed, foot traffic hints, or why this helps..."
          className="w-full resize-none rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
        />
      </div>

      <div className="flex gap-2 pt-1">
        <button
          type="submit"
          disabled={submitting}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-60"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {mode === 'edit'
            ? 'Save changes'
            : nearbyMatches.length > 0
              ? 'Post new pin anyway'
              : 'Pin my need'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
