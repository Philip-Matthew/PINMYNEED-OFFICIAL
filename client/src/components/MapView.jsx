import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import { getCategoryMeta } from '../lib/categories.js';

// Make Leaflet globally available before loading plugins that attach to window.L
if (typeof window !== 'undefined') {
  window.L = L;
}

let pluginsLoaded = false;
async function ensureLeafletPlugins() {
  if (pluginsLoaded) return;
  await Promise.all([
    import('leaflet.markercluster'),
    import('leaflet.heat'),
  ]);
  pluginsLoaded = true;
}

function createPinIcon(pin, isSelected) {
  const meta = getCategoryMeta(pin.category);
  const badge = pin.supporterCount > 0 ? `<span class="pmn-pin-badge">${pin.supporterCount}</span>` : '';
  const opacity = pin.status === 'Fulfilled' ? 'opacity:0.75;' : '';
  const ring =
    pin.status === 'Planned'
      ? 'box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.7), 0 4px 12px rgba(15,23,42,0.28);'
      : '';

  return L.divIcon({
    className: 'pmn-pin-wrapper',
    html: `<div class="pmn-pin ${isSelected ? 'is-selected' : ''}" style="background:${meta.color};${opacity}${ring}">${meta.svg}${badge}</div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });
}

function createHotspotIcon(hotspot) {
  const meta = getCategoryMeta(hotspot.category);
  const size = Math.min(54, Math.max(34, 30 + hotspot.demandScore * 2));
  return L.divIcon({
    className: 'pmn-pin-wrapper',
    html: `<div class="pmn-hotspot-marker" style="width:${size}px;height:${size}px;background:${meta.color};">${hotspot.demandScore}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function createDraftIcon() {
  return L.divIcon({
    className: 'pmn-pin-wrapper',
    html: '<div class="pmn-draft-pin"><div class="pmn-draft-pin-inner"></div></div>',
    iconSize: [38, 38],
    iconAnchor: [19, 36],
  });
}

export default function MapView({
  center,
  zoom = 13,
  pins = [],
  selectedPinId = null,
  onSelectPin,
  onMapClick,
  onBoundsChange,
  draftPosition = null,
  onDraftDragEnd,
  userLocation = null,
  viewMode = 'pins', // 'pins' | 'heatmap'
  heatPoints = [],
  hotspots = [],
  selectedHotspotId = null,
  onSelectHotspot,
  showHotspotsOverlay = false,
  mapRefExternal,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const clusterLayerRef = useRef(null);
  const heatLayerRef = useRef(null);
  const hotspotLayerRef = useRef(null);
  const draftMarkerRef = useRef(null);
  const userMarkerRef = useRef(null);

  const onMapClickRef = useRef(onMapClick);
  const onBoundsChangeRef = useRef(onBoundsChange);
  const onSelectPinRef = useRef(onSelectPin);
  const onDraftDragEndRef = useRef(onDraftDragEnd);
  const onSelectHotspotRef = useRef(onSelectHotspot);

  onMapClickRef.current = onMapClick;
  onBoundsChangeRef.current = onBoundsChange;
  onSelectPinRef.current = onSelectPin;
  onDraftDragEndRef.current = onDraftDragEnd;
  onSelectHotspotRef.current = onSelectHotspot;

  // Initialize Leaflet map once
  useEffect(() => {
    let active = true;
    const init = async () => {
      await ensureLeafletPlugins();
      if (!active || !containerRef.current || mapRef.current) return;

      const map = L.map(containerRef.current, {
        center: [center.lat, center.lng],
        zoom,
        zoomControl: false,
      });

      L.control.zoom({ position: 'bottomleft' }).addTo(map);

      // OpenStreetMap tile layer respecting usage policy (attribution & sensible maxZoom)
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }).addTo(map);

      const clusterLayer = L.markerClusterGroup({
        showCoverageOnHover: false,
        maxClusterRadius: 50,
        spiderfyOnMaxZoom: true,
        iconCreateFunction(cluster) {
          const children = cluster.getAllChildMarkers();
          const totalSupporters = children.reduce(
            (sum, m) => sum + (m.options.supporterCount || 1),
            0
          );
          const count = children.length;
          const size = count >= 15 ? 54 : count >= 6 ? 48 : 42;
          return L.divIcon({
            className: 'pmn-cluster-icon',
            html: `<div class="pmn-cluster" style="width:${size}px;height:${size}px;">
                     <span class="pmn-cluster-count">${totalSupporters}</span>
                     <span class="pmn-cluster-sub">${count} pin${count === 1 ? '' : 's'}</span>
                   </div>`,
            iconSize: [size, size],
          });
        },
      });
      clusterLayer.addTo(map);

      const hotspotLayer = L.layerGroup().addTo(map);

      const emitBounds = () => {
        if (!onBoundsChangeRef.current) return;
        const b = map.getBounds();
        onBoundsChangeRef.current({
          north: b.getNorth(),
          south: b.getSouth(),
          east: b.getEast(),
          west: b.getWest(),
          centerLat: map.getCenter().lat,
          centerLng: map.getCenter().lng,
        });
      };

      map.on('moveend', emitBounds);
      map.on('click', (e) => {
        onMapClickRef.current?.({ lat: e.latlng.lat, lng: e.latlng.lng });
      });

      mapRef.current = map;
      clusterLayerRef.current = clusterLayer;
      hotspotLayerRef.current = hotspotLayer;
      if (mapRefExternal) {
        mapRefExternal.current = map;
      }

      // Emit initial bounds right after render
      setTimeout(emitBounds, 80);
    };

    init();

    return () => {
      active = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        if (mapRefExternal) mapRefExternal.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Recenter smoothly when external center prop changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !center) return;
    const curr = map.getCenter();
    const moved =
      Math.abs(curr.lat - center.lat) > 0.0005 || Math.abs(curr.lng - center.lng) > 0.0005;
    if (moved) {
      map.flyTo([center.lat, center.lng], zoom, { duration: 0.7 });
    }
  }, [center?.lat, center?.lng, zoom]);

  // User live location ring marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (userMarkerRef.current) {
      userMarkerRef.current.remove();
      userMarkerRef.current = null;
    }
    if (userLocation) {
      userMarkerRef.current = L.circleMarker([userLocation.lat, userLocation.lng], {
        radius: 8,
        fillColor: '#2563eb',
        color: '#ffffff',
        weight: 3,
        opacity: 1,
        fillOpacity: 1,
      })
        .bindTooltip('You are here', { direction: 'top' })
        .addTo(map);
    }
  }, [userLocation?.lat, userLocation?.lng]);

  // Render clustered pin markers (hidden when heatmap view active)
  useEffect(() => {
    const map = mapRef.current;
    const clusterLayer = clusterLayerRef.current;
    if (!map || !clusterLayer) return;

    clusterLayer.clearLayers();
    if (viewMode !== 'pins') return;

    const markers = pins.map((pin) => {
      const m = L.marker([pin.lat, pin.lng], {
        icon: createPinIcon(pin, pin.id === selectedPinId),
        supporterCount: pin.supporterCount || 1,
        title: pin.title,
      });
      m.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectPinRef.current?.(pin);
      });
      return m;
    });

    clusterLayer.addLayers(markers);
  }, [pins, selectedPinId, viewMode]);

  // Render heatmap layer for business view
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (heatLayerRef.current) {
      map.removeLayer(heatLayerRef.current);
      heatLayerRef.current = null;
    }

    if (viewMode === 'heatmap' && heatPoints.length > 0 && typeof L.heatLayer === 'function') {
      heatLayerRef.current = L.heatLayer(heatPoints, {
        radius: 34,
        blur: 24,
        maxZoom: 17,
        minOpacity: 0.35,
        gradient: {
          0.25: '#38bdf8',
          0.5: '#22c55e',
          0.75: '#f59e0b',
          1.0: '#ef4444',
        },
      }).addTo(map);
    }
  }, [viewMode, heatPoints]);

  // Render 500 m hotspot circles & badges on Business Dashboard
  useEffect(() => {
    const layer = hotspotLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!showHotspotsOverlay) return;

    for (const hs of hotspots) {
      const meta = getCategoryMeta(hs.category);
      const isSelected = hs.id === selectedHotspotId;

      if (isSelected || viewMode === 'heatmap') {
        const circle = L.circle([hs.lat, hs.lng], {
          radius: hs.radiusMeters || 500,
          color: meta.color,
          fillColor: meta.color,
          fillOpacity: isSelected ? 0.22 : 0.08,
          weight: isSelected ? 2.5 : 1.5,
          dashArray: isSelected ? undefined : '5 5',
        });
        circle.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectHotspotRef.current?.(hs);
        });
        layer.addLayer(circle);
      }

      if (viewMode === 'heatmap') {
        const marker = L.marker([hs.lat, hs.lng], {
          icon: createHotspotIcon(hs),
          title: `${hs.category} hotspot (${hs.demandScore} supporters)`,
        });
        marker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectHotspotRef.current?.(hs);
        });
        layer.addLayer(marker);
      }
    }
  }, [hotspots, selectedHotspotId, showHotspotsOverlay, viewMode]);

  // Render draggable draft pin marker for creating/editing a pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!draftPosition) {
      if (draftMarkerRef.current) {
        draftMarkerRef.current.remove();
        draftMarkerRef.current = null;
      }
      return;
    }

    if (!draftMarkerRef.current) {
      const m = L.marker([draftPosition.lat, draftPosition.lng], {
        draggable: true,
        icon: createDraftIcon(),
        zIndexOffset: 1000,
      }).addTo(map);
      m.on('dragend', () => {
        const pos = m.getLatLng();
        onDraftDragEndRef.current?.({ lat: pos.lat, lng: pos.lng });
      });
      draftMarkerRef.current = m;
    } else {
      draftMarkerRef.current.setLatLng([draftPosition.lat, draftPosition.lng]);
    }
  }, [draftPosition?.lat, draftPosition?.lng]);

  return (
    <div
      ref={containerRef}
      className="h-full w-full"
      aria-label="Interactive demand map"
    />
  );
}
