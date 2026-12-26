import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Flame,
  MapPin,
  SlidersHorizontal,
  Bookmark,
  Trash2,
  Loader2,
  AlertCircle,
  Users,
  CheckCircle2,
  Navigation,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { DEFAULT_CENTER, CATEGORIES, getCategoryMeta } from '../lib/categories.js';
import MapView from '../components/MapView.jsx';
import PlaceSearch from '../components/PlaceSearch.jsx';
import ResponsiveSheet from '../components/ResponsiveSheet.jsx';
import HotspotDrawer from '../components/HotspotDrawer.jsx';
import PinDetail from '../components/PinDetail.jsx';

export default function BusinessDashboardPage() {
  const { user } = useAuth();
  const searchInputRef = useRef(null);
  const mapRefExternal = useRef(null);

  const [center, setCenter] = useState({
    lat: user?.defaultLat || DEFAULT_CENTER.lat,
    lng: user?.defaultLng || DEFAULT_CENTER.lng,
  });
  const [zoom, setZoom] = useState(12);
  const [userLocation, setUserLocation] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locationDenied, setLocationDenied] = useState(false);

  // View toggle & tabs
  const [viewMode, setViewMode] = useState('pins'); // 'pins' | 'heatmap'
  const [sideTab, setSideTab] = useState('hotspots'); // 'hotspots' | 'watchlist'
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Filters
  const [category, setCategory] = useState('All');
  const [radiusKm, setRadiusKm] = useState(15);
  const [minSupporters, setMinSupporters] = useState(1);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Data
  const [pins, setPins] = useState([]);
  const [hotspots, setHotspots] = useState([]);
  const [heatPoints, setHeatPoints] = useState([]);
  const [watchlist, setWatchlist] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Selections
  const [selectedHotspot, setSelectedHotspot] = useState(null);
  const [selectedPin, setSelectedPin] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((text, type = 'success') => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const requestLocation = useCallback(
    (silent = false) => {
      if (!navigator.geolocation) {
        if (!silent) showToast('Geolocation not supported.', 'error');
        setLocationDenied(true);
        return;
      }
      setLocating(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setUserLocation(coords);
          setCenter(coords);
          setZoom(13);
          setLocationDenied(false);
          setLocating(false);
        },
        () => {
          setLocating(false);
          setLocationDenied(true);
          if (!silent) showToast('Location denied. Search for a target area.', 'error');
          setTimeout(() => searchInputRef.current?.focus(), 100);
        },
        { enableHighAccuracy: true, timeout: 9000, maximumAge: 60000 }
      );
    },
    [showToast]
  );

  // Ask for live location on load (falls back to saved default or Chennai)
  useEffect(() => {
    requestLocation(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        category,
        lat: center.lat,
        lng: center.lng,
        radiusKm,
        minSupporters,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      };
      const [pinsRes, hsRes, heatRes] = await Promise.all([
        api.get('/pins', { params }),
        api.get('/hotspots', { params }),
        api.get('/hotspots/heatmap', { params }),
      ]);
      setPins(pinsRes.pins || []);
      setHotspots(hsRes.hotspots || []);
      setHeatPoints(heatRes.points || []);
    } catch (err) {
      setError(err.message || 'Could not load demand analytics.');
    } finally {
      setLoading(false);
    }
  }, [category, center.lat, center.lng, radiusKm, minSupporters, dateFrom, dateTo]);

  useEffect(() => {
    const t = setTimeout(loadDashboardData, 200);
    return () => clearTimeout(t);
  }, [loadDashboardData]);

  const loadWatchlist = useCallback(async () => {
    try {
      const res = await api.get('/watchlist');
      setWatchlist(res.items || []);
    } catch {
      // ignore initial error
    }
  }, []);

  useEffect(() => {
    loadWatchlist();
  }, [loadWatchlist]);

  const handleSaveWatchlist = async (hotspot) => {
    try {
      const res = await api.post('/watchlist', {
        label: `${hotspot.category} — ${hotspot.areaName}`,
        category: hotspot.category,
        lat: hotspot.lat,
        lng: hotspot.lng,
        areaName: hotspot.areaName,
        radiusM: hotspot.radiusMeters || 500,
        demandScoreSnapshot: hotspot.demandScore,
      });
      setWatchlist((prev) => [res.item, ...prev]);
      showToast('Saved to watchlist.');
    } catch (err) {
      showToast(err.message || 'Could not save location.', 'error');
    }
  };

  const handleRemoveWatchlist = async (id) => {
    try {
      await api.delete(`/watchlist/${id}`);
      setWatchlist((prev) => prev.filter((w) => w.id !== id));
      showToast('Removed from watchlist.');
    } catch (err) {
      showToast(err.message || 'Could not remove item.', 'error');
    }
  };

  const handleUpdatePinStatus = async (pinId, body) => {
    const res = await api.patch(`/pins/${pinId}/status`, body);
    setSelectedPin(res.pin);
    setPins((prev) => prev.map((p) => (p.id === pinId ? res.pin : p)));
    loadDashboardData();
    showToast('Status updated and visible to residents.');
  };

  const isHotspotSaved = (hs) =>
    hs &&
    watchlist.some(
      (w) =>
        w.category === hs.category &&
        Math.abs(w.lat - hs.lat) < 0.002 &&
        Math.abs(w.lng - hs.lng) < 0.002
    );

  const handleOpenPinFromHotspot = async (summaryPin) => {
    try {
      const res = await api.get(`/pins/${summaryPin.id}`);
      setSelectedHotspot(null);
      setSelectedPin(res.pin);
      setCenter({ lat: res.pin.lat, lng: res.pin.lng });
      setZoom(16);
    } catch {
      showToast('Could not load pin details.', 'error');
    }
  };

  const handleSelectHotspot = (hs) => {
    setSelectedPin(null);
    setSelectedHotspot(hs);
    setCenter({ lat: hs.lat, lng: hs.lng });
    setZoom(15);
  };

  const detailSheetOpen = Boolean(selectedHotspot || selectedPin);

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col overflow-hidden lg:flex-row">
      {/* Left sidebar: Filters + Ranked Hotspots / Watchlist (Desktop side rail; Mobile scrollable drawer below map) */}
      <aside className="order-2 flex h-[44vh] w-full flex-col border-t border-slate-200 bg-white lg:order-1 lg:h-full lg:w-[370px] lg:shrink-0 lg:border-r lg:border-t-0">
        {/* Search + Filters */}
        <div className="border-b border-slate-100 p-3">
          <PlaceSearch
            onSelectPlace={(p) => {
              setCenter({ lat: p.lat, lng: p.lng });
              setZoom(13);
              setLocationDenied(false);
            }}
            onLocateMe={() => requestLocation(false)}
            locating={locating}
            highlightSearch={locationDenied}
            inputRef={searchInputRef}
            placeholder="Search target area..."
          />

          <div className="mt-2 flex items-center justify-between gap-2">
            {/* Pins vs Heatmap toggle */}
            <div className="inline-flex rounded-xl bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('pins')}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  viewMode === 'pins' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                <MapPin className="h-3.5 w-3.5" /> Pins
              </button>
              <button
                type="button"
                onClick={() => setViewMode('heatmap')}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  viewMode === 'heatmap' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600'
                }`}
              >
                <Flame className="h-3.5 w-3.5 text-accent-500" /> Heatmap
              </button>
            </div>

            <button
              type="button"
              onClick={() => setFiltersOpen((o) => !o)}
              aria-expanded={filtersOpen}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters
              {filtersOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>
          </div>

          {locationDenied && (
            <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">
              <Navigation className="h-3 w-3 shrink-0 text-amber-600" />
              Showing around {user?.defaultArea || DEFAULT_CENTER.areaName}. Search above to switch.
            </div>
          )}

          {/* Collapsible Filter Panel */}
          {filtersOpen && (
            <div className="mt-3 grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs">
              <div className="col-span-2">
                <label htmlFor="biz-cat" className="mb-1 block font-semibold text-slate-600">
                  Category
                </label>
                <select
                  id="biz-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                >
                  <option value="All">All categories</option>
                  {CATEGORIES.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="biz-radius" className="mb-1 block font-semibold text-slate-600">
                  Radius: {radiusKm} km
                </label>
                <input
                  id="biz-radius"
                  type="range"
                  min={1}
                  max={50}
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(Number(e.target.value))}
                  className="w-full accent-brand-600"
                />
              </div>
              <div>
                <label htmlFor="biz-min-sup" className="mb-1 block font-semibold text-slate-600">
                  Min supporters
                </label>
                <input
                  id="biz-min-sup"
                  type="number"
                  min={1}
                  max={100}
                  value={minSupporters}
                  onChange={(e) => setMinSupporters(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1"
                />
              </div>
              <div>
                <label htmlFor="biz-from" className="mb-1 block font-semibold text-slate-600">
                  From date
                </label>
                <input
                  id="biz-from"
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1"
                />
              </div>
              <div>
                <label htmlFor="biz-to" className="mb-1 block font-semibold text-slate-600">
                  To date
                </label>
                <input
                  id="biz-to"
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setCategory('All');
                  setRadiusKm(15);
                  setMinSupporters(1);
                  setDateFrom('');
                  setDateTo('');
                }}
                className="col-span-2 rounded-lg border border-slate-300 bg-white py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                Reset filters
              </button>
            </div>
          )}
        </div>

        {/* Ranked Hotspots vs Watchlist tabs */}
        <div className="grid grid-cols-2 border-b border-slate-200 text-xs font-bold">
          <button
            type="button"
            onClick={() => setSideTab('hotspots')}
            className={`flex items-center justify-center gap-1.5 py-2.5 transition ${
              sideTab === 'hotspots'
                ? 'border-b-2 border-brand-600 text-brand-700'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Flame className="h-3.5 w-3.5" /> Hotspots ({hotspots.length})
          </button>
          <button
            type="button"
            onClick={() => setSideTab('watchlist')}
            className={`flex items-center justify-center gap-1.5 py-2.5 transition ${
              sideTab === 'watchlist'
                ? 'border-b-2 border-brand-600 text-brand-700'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" /> Watchlist ({watchlist.length})
          </button>
        </div>

        {/* List content */}
        <div className="flex-1 overflow-y-auto p-3">
          {error && (
            <div role="alert" className="mb-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" /> {error}
            </div>
          )}

          {sideTab === 'hotspots' ? (
            loading ? (
              <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-brand-600" /> Computing hotspots...
              </div>
            ) : hotspots.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                No open hotspots match these filters. Try widening the radius or lowering minimum supporters.
              </div>
            ) : (
              <ul className="space-y-2">
                {hotspots.map((hs) => {
                  const meta = getCategoryMeta(hs.category);
                  const Icon = meta.icon;
                  const active = selectedHotspot?.id === hs.id;
                  return (
                    <li key={hs.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectHotspot(hs)}
                        className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${
                          active
                            ? 'border-brand-500 bg-brand-50/70 shadow-sm'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-extrabold text-white">
                          {hs.rank}
                        </div>
                        <div
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
                          style={{ backgroundColor: meta.color }}
                        >
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-slate-900">{hs.category}</p>
                          <p className="truncate text-xs text-slate-500">
                            {hs.areaName} · {hs.pinCount} pin{hs.pinCount === 1 ? '' : 's'}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-extrabold text-slate-900">
                            <Users className="h-3 w-3 text-brand-600" />
                            {hs.demandScore}
                          </p>
                          <p className="mt-0.5 text-[10px] text-slate-400">supporters</p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )
          ) : watchlist.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
              No saved locations yet. Open any hotspot and click <strong>Save location to watchlist</strong>.
            </div>
          ) : (
            <ul className="space-y-2">
              {watchlist.map((w) => {
                const meta = getCategoryMeta(w.category || 'Other');
                const Icon = meta.icon;
                return (
                  <li
                    key={w.id}
                    className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-3"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setCenter({ lat: w.lat, lng: w.lng });
                        setZoom(15);
                        if (w.category) setCategory(w.category);
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
                        style={{ backgroundColor: meta.color }}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">{w.label}</p>
                        <p className="truncate text-xs text-slate-500">
                          {w.areaName || 'Saved area'} · score {w.demandScoreSnapshot}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveWatchlist(w.id)}
                      aria-label={`Remove ${w.label}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>

      {/* Main Map Area */}
      <div className="relative order-1 flex-1 lg:order-2">
        <MapView
          center={center}
          zoom={zoom}
          pins={pins}
          selectedPinId={selectedPin?.id}
          onSelectPin={(pin) => {
            setSelectedHotspot(null);
            setSelectedPin(pin);
          }}
          viewMode={viewMode}
          heatPoints={heatPoints}
          hotspots={hotspots}
          selectedHotspotId={selectedHotspot?.id}
          onSelectHotspot={handleSelectHotspot}
          showHotspotsOverlay
          userLocation={userLocation}
          mapRefExternal={mapRefExternal}
        />

        {/* Quick Privacy & Summary Pill */}
        <div className="pointer-events-none absolute left-3 right-3 top-3 z-10 flex items-center justify-between gap-2">
          <div className="pointer-events-auto rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm backdrop-blur">
            {viewMode === 'heatmap' ? 'Demand heatmap (500 m hotspots)' : `${pins.length} pins in range`}
          </div>
          <div className="pointer-events-auto hidden rounded-full bg-slate-900/90 px-3 py-1.5 text-[11px] font-medium text-white shadow-sm backdrop-blur sm:block">
            Aggregated demand only · Identities hidden
          </div>
        </div>

        {/* Toast */}
        {toast && (
          <div
            role="status"
            className={`fixed left-1/2 top-20 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white shadow-lg ${
              toast.type === 'error' ? 'bg-red-600' : 'bg-slate-900'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="h-3.5 w-3.5" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            )}
            {toast.text}
          </div>
        )}
      </div>

      {/* Right Detail Drawer / Mobile Bottom Sheet */}
      <ResponsiveSheet
        open={detailSheetOpen}
        onClose={() => {
          setSelectedHotspot(null);
          setSelectedPin(null);
        }}
        title={
          selectedHotspot
            ? `${selectedHotspot.category} Hotspot`
            : selectedPin?.areaName || 'Need details'
        }
        subtitle={
          selectedHotspot
            ? `${selectedHotspot.demandScore} unique supporters · ${selectedHotspot.pinCount} pin${selectedHotspot.pinCount === 1 ? '' : 's'}`
            : 'Update status to notify residents'
        }
      >
        {selectedHotspot ? (
          <HotspotDrawer
            hotspot={selectedHotspot}
            isSaved={isHotspotSaved(selectedHotspot)}
            onSaveWatchlist={handleSaveWatchlist}
            onOpenPin={handleOpenPinFromHotspot}
          />
        ) : (
          selectedPin && (
            <PinDetail
              pin={selectedPin}
              role="business"
              onUpdateStatus={handleUpdatePinStatus}
            />
          )
        )}
      </ResponsiveSheet>
    </div>
  );
}
