import { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Loader2, AlertCircle, Navigation, CheckCircle2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { DEFAULT_CENTER } from '../lib/categories.js';
import MapView from '../components/MapView.jsx';
import PlaceSearch from '../components/PlaceSearch.jsx';
import CategoryFilter from '../components/CategoryFilter.jsx';
import ResponsiveSheet from '../components/ResponsiveSheet.jsx';
import PinForm from '../components/PinForm.jsx';
import PinDetail from '../components/PinDetail.jsx';

export default function PeopleMapPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const searchInputRef = useRef(null);
  const mapRefExternal = useRef(null);

  const initialCenter = {
    lat: Number(searchParams.get('lat')) || user?.defaultLat || DEFAULT_CENTER.lat,
    lng: Number(searchParams.get('lng')) || user?.defaultLng || DEFAULT_CENTER.lng,
  };

  const [center, setCenter] = useState(initialCenter);
  const [zoom, setZoom] = useState(searchParams.get('lat') ? 16 : 13);
  const [bounds, setBounds] = useState(null);
  const [category, setCategory] = useState('All');
  const [pins, setPins] = useState([]);
  const [loadingPins, setLoadingPins] = useState(false);
  const [pinsError, setPinsError] = useState('');

  const [userLocation, setUserLocation] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locationDenied, setLocationDenied] = useState(false);

  const [selectedPin, setSelectedPin] = useState(null);
  const [pinMode, setPinMode] = useState(false); // waiting or creating a pin
  const [draftPos, setDraftPos] = useState(null);
  const [editingPin, setEditingPin] = useState(null);
  const [areaHint, setAreaHint] = useState('');
  const [voting, setVoting] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((text, type = 'success') => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const requestLocation = useCallback(
    (silent = false) => {
      if (!navigator.geolocation) {
        if (!silent) showToast('Geolocation is not supported in this browser.', 'error');
        setLocationDenied(true);
        return;
      }
      setLocating(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setUserLocation(coords);
          setCenter(coords);
          setZoom(15);
          setLocationDenied(false);
          setLocating(false);
        },
        () => {
          setLocating(false);
          setLocationDenied(true);
          if (!silent) {
            showToast('Location permission denied. Search for your area above.', 'error');
          }
          setTimeout(() => searchInputRef.current?.focus(), 100);
        },
        { enableHighAccuracy: true, timeout: 9000, maximumAge: 60000 }
      );
    },
    [showToast]
  );

  // Automatically ask for user's live location on initial load (unless deep-linked to a specific pin)
  useEffect(() => {
    if (!searchParams.get('lat')) {
      requestLocation(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load pins for visible viewport bbox
  const fetchPins = useCallback(
    async (activeBounds = bounds, activeCat = category) => {
      if (!activeBounds) return;
      setLoadingPins(true);
      setPinsError('');
      try {
        const data = await api.get('/pins', {
          params: {
            north: activeBounds.north,
            south: activeBounds.south,
            east: activeBounds.east,
            west: activeBounds.west,
            category: activeCat,
          },
        });
        setPins(data.pins || []);
      } catch (err) {
        setPinsError(err.message || 'Could not load needs in this area.');
      } finally {
        setLoadingPins(false);
      }
    },
    [bounds, category]
  );

  useEffect(() => {
    if (bounds) {
      const t = setTimeout(() => fetchPins(bounds, category), 180);
      return () => clearTimeout(t);
    }
  }, [bounds, category, fetchPins]);

  // If URL has ?pinId=..., fetch & open that pin
  useEffect(() => {
    const pinId = searchParams.get('pinId');
    if (!pinId) return;
    api
      .get(`/pins/${pinId}`)
      .then((res) => {
        if (res.pin) {
          setSelectedPin(res.pin);
          setCenter({ lat: res.pin.lat, lng: res.pin.lng });
          setZoom(16);
        }
      })
      .catch(() => {});
  }, [searchParams]);

  const handleMapClick = ({ lat, lng }) => {
    if (editingPin) {
      setDraftPos({ lat, lng });
      return;
    }
    setSelectedPin(null);
    setPinMode(true);
    setDraftPos({ lat, lng });
  };

  const handleStartPinButton = () => {
    setSelectedPin(null);
    setEditingPin(null);
    setPinMode(true);
    const map = mapRefExternal.current;
    const c = map ? map.getCenter() : center;
    setDraftPos({ lat: c.lat, lng: c.lng });
  };

  const handleSelectPlace = (place) => {
    setCenter({ lat: place.lat, lng: place.lng });
    setZoom(15);
    setAreaHint(place.areaName || '');
    setLocationDenied(false);
  };

  const handleSaveNewPin = async (payload) => {
    const data = await api.post('/pins', payload);
    setPins((prev) => [data.pin, ...prev]);
    setPinMode(false);
    setDraftPos(null);
    setSelectedPin(data.pin);
    showToast(`Pin added! (${data.remainingToday} left today)`);
  };

  const handleSaveEditPin = async (payload) => {
    const data = await api.patch(`/pins/${editingPin.id}`, payload);
    setPins((prev) => prev.map((p) => (p.id === data.pin.id ? data.pin : p)));
    setEditingPin(null);
    setDraftPos(null);
    setSelectedPin(data.pin);
    showToast('Pin updated.');
  };

  const handleToggleVote = async (pin) => {
    setVoting(true);
    try {
      const data = pin.hasUpvoted
        ? await api.delete(`/pins/${pin.id}/vote`)
        : await api.post(`/pins/${pin.id}/vote`);
      const updater = (p) =>
        p.id === pin.id
          ? { ...p, hasUpvoted: data.hasUpvoted, supporterCount: data.supporterCount, upvoteCount: data.upvoteCount }
          : p;
      setPins((prev) => prev.map(updater));
      setSelectedPin((prev) => (prev && prev.id === pin.id ? updater(prev) : prev));
      showToast(data.hasUpvoted ? 'Upvoted!' : 'Upvote removed.');
    } catch (err) {
      showToast(err.message || 'Could not update vote.', 'error');
    } finally {
      setVoting(false);
    }
  };

  const handleDeletePin = async (pinId) => {
    try {
      await api.delete(`/pins/${pinId}`);
      setPins((prev) => prev.filter((p) => p.id !== pinId));
      setSelectedPin(null);
      showToast('Pin deleted.');
    } catch (err) {
      showToast(err.message || 'Could not delete pin.', 'error');
    }
  };

  const handleReportPin = async (pinId, body) => {
    await api.post(`/pins/${pinId}/report`, body);
  };

  const handleCloseSheet = () => {
    setSelectedPin(null);
    setPinMode(false);
    setEditingPin(null);
    setDraftPos(null);
  };

  const sheetOpen = Boolean(selectedPin || (pinMode && draftPos) || editingPin);
  const sheetTitle = editingPin
    ? 'Edit your pin'
    : pinMode
      ? 'Pin a need here'
      : selectedPin?.areaName || 'Need details';

  return (
    <div className="relative h-[calc(100vh-3.5rem)] w-full overflow-hidden">
      {/* Full-screen Map */}
      <MapView
        center={center}
        zoom={zoom}
        pins={pins}
        selectedPinId={selectedPin?.id}
        onSelectPin={(pin) => {
          setPinMode(false);
          setEditingPin(null);
          setDraftPos(null);
          setSelectedPin(pin);
        }}
        onMapClick={handleMapClick}
        onBoundsChange={setBounds}
        draftPosition={draftPos}
        onDraftDragEnd={setDraftPos}
        userLocation={userLocation}
        mapRefExternal={mapRefExternal}
      />

      {/* Top floating controls */}
      <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex flex-col gap-2 px-3 md:max-w-xl">
        <div className="pointer-events-auto">
          <PlaceSearch
            onSelectPlace={handleSelectPlace}
            onLocateMe={() => requestLocation(false)}
            locating={locating}
            highlightSearch={locationDenied}
            inputRef={searchInputRef}
          />
        </div>
        <div className="pointer-events-auto">
          <CategoryFilter selected={category} onChange={setCategory} />
        </div>

        {/* Location denied fallback banner */}
        {locationDenied && (
          <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/95 px-3 py-2 text-xs text-amber-900 shadow-sm backdrop-blur">
            <Navigation className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
            <span>
              Location access blocked. Search for your area above, or browse around{' '}
              <strong>{user?.defaultArea || DEFAULT_CENTER.areaName}</strong>.
            </span>
          </div>
        )}

        {/* Loading / error / empty chips */}
        {loadingPins && (
          <div className="pointer-events-auto inline-flex w-fit items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-xs font-medium text-slate-600 shadow-sm">
            <Loader2 className="h-3 w-3 animate-spin text-brand-600" /> Loading needs...
          </div>
        )}
        {pinsError && (
          <div className="pointer-events-auto inline-flex w-fit items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-medium text-red-700 shadow-sm">
            <AlertCircle className="h-3 w-3" /> {pinsError}
          </div>
        )}
        {!loadingPins && !pinsError && bounds && pins.length === 0 && (
          <div className="pointer-events-auto inline-flex w-fit items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-xs font-medium text-slate-600 shadow-sm">
            No pins in this view yet. Tap the map to drop the first one!
          </div>
        )}
      </div>

      {/* Floating toast */}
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

      {/* Primary FAB: Pin a need */}
      {!sheetOpen && (
        <div className="fixed bottom-6 right-4 z-20 flex flex-col items-end gap-2">
          <span className="hidden rounded-full bg-white/90 px-3 py-1 text-[11px] font-medium text-slate-600 shadow-sm backdrop-blur sm:block">
            Tap anywhere on the map or click below
          </span>
          <button
            type="button"
            onClick={handleStartPinButton}
            className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-brand-600/30 transition hover:bg-brand-700 active:scale-95"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
            Pin a need
          </button>
        </div>
      )}

      {/* Responsive Side Panel (desktop) / Bottom Sheet (mobile) */}
      <ResponsiveSheet
        open={sheetOpen}
        onClose={handleCloseSheet}
        title={sheetTitle}
        subtitle={
          pinMode && !editingPin
            ? 'Drag the orange marker to fine-tune the exact spot'
            : editingPin
              ? 'Update details or drag the marker'
              : `${selectedPin?.supporterCount || 1} supporter${selectedPin?.supporterCount === 1 ? '' : 's'}`
        }
      >
        {(pinMode || editingPin) ? (
          <PinForm
            mode={editingPin ? 'edit' : 'create'}
            position={draftPos}
            initialPin={editingPin}
            areaNameHint={areaHint}
            onSave={editingPin ? handleSaveEditPin : handleSaveNewPin}
            onCancel={handleCloseSheet}
            onSelectNearbyPin={(m) => {
              setPinMode(false);
              setDraftPos(null);
              setSelectedPin(m);
              setCenter({ lat: m.lat, lng: m.lng });
              setZoom(17);
            }}
            onUpvoteNearby={handleToggleVote}
          />
        ) : (
          selectedPin && (
            <PinDetail
              pin={selectedPin}
              role="people"
              voting={voting}
              onToggleVote={handleToggleVote}
              onEdit={(p) => {
                setEditingPin(p);
                setDraftPos({ lat: p.lat, lng: p.lng });
              }}
              onDelete={handleDeletePin}
              onReport={handleReportPin}
            />
          )
        )}
      </ResponsiveSheet>
    </div>
  );
}
