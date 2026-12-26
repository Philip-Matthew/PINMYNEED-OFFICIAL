import { useState, useEffect, useRef } from 'react';
import { Search, LocateFixed, Loader2, X, MapPin } from 'lucide-react';
import { api } from '../lib/api.js';

export default function PlaceSearch({
  onSelectPlace,
  onLocateMe,
  locating = false,
  highlightSearch = false,
  inputRef,
  placeholder = 'Search area or street...',
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    const onOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      setResults([]);
      setError('');
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      setError('');
      try {
        const data = await api.get('/geocode/search', { params: { q: trimmed } });
        setResults(data.results || []);
        setOpen(true);
      } catch (err) {
        setError(err.message || 'Search unavailable.');
        setResults([]);
        setOpen(true);
      } finally {
        setSearching(false);
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [query]);

  const handlePick = (item) => {
    setQuery(item.areaName || item.displayName);
    setOpen(false);
    onSelectPlace?.(item);
  };

  return (
    <div ref={wrapperRef} className="relative flex items-center gap-2">
      <div
        className={`relative flex flex-1 items-center rounded-xl border bg-white shadow-sm transition ${
          highlightSearch
            ? 'border-accent-500 ring-2 ring-accent-500/30'
            : 'border-slate-200 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20'
        }`}
      >
        <Search className="ml-3 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => results.length > 0 && setOpen(true)}
          placeholder={placeholder}
          aria-label="Search for a place"
          className="w-full rounded-xl bg-transparent px-2.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
        />
        {searching && <Loader2 className="mr-2.5 h-4 w-4 shrink-0 animate-spin text-brand-600" />}
        {!searching && query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setResults([]);
              setOpen(false);
            }}
            aria-label="Clear search"
            className="mr-2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={onLocateMe}
        disabled={locating}
        title="Center map on my location"
        aria-label="Locate me"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-60"
      >
        {locating ? (
          <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
        ) : (
          <LocateFixed className="h-4 w-4" />
        )}
      </button>

      {open && (
        <div className="absolute left-0 right-12 top-12 z-50 max-h-64 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
          {error && <p className="px-3 py-2 text-xs text-red-600">{error}</p>}
          {!error && results.length === 0 && !searching && (
            <p className="px-3 py-2 text-xs text-slate-500">No places found. Try a broader area name.</p>
          )}
          {results.map((item, idx) => (
            <button
              key={`${item.lat}-${item.lng}-${idx}`}
              type="button"
              onClick={() => handlePick(item)}
              className="flex w-full items-start gap-2 rounded-xl px-3 py-2 text-left transition hover:bg-slate-50"
            >
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-800">{item.areaName}</p>
                <p className="truncate text-xs text-slate-500">{item.displayName}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
