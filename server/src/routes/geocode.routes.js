import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { geocodeLimiter } from '../middleware/rateLimit.js';
import { validateQuery } from '../middleware/validate.js';

const searchSchema = z.object({
  q: z.string().trim().min(2, 'Search query must be at least 2 characters.').max(150),
});

const reverseSchema = z.object({
  lat: z.coerce.number().finite().min(-90).max(90),
  lng: z.coerce.number().finite().min(-180).max(180),
});

// Simple in-memory TTL cache + 1 req/sec throttle to follow OSM Nominatim usage policy
const cache = new Map();
const CACHE_TTL_MS = 1000 * 60 * 60; // 1 hour
let lastRequestAt = 0;

function getCache(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

function setCache(key, data) {
  if (cache.size > 500) {
    const firstKey = cache.keys().next().value;
    cache.delete(firstKey);
  }
  cache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

async function throttledFetch(url) {
  const now = Date.now();
  const waitMs = Math.max(0, 1050 - (now - lastRequestAt));
  if (waitMs > 0) {
    await new Promise((r) => setTimeout(r, waitMs));
  }
  lastRequestAt = Date.now();

  const res = await fetch(url, {
    headers: {
      'User-Agent': config.geocodeUserAgent,
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    throw new Error(`Nominatim responded with status ${res.status}`);
  }
  return res.json();
}

export function createGeocodeRouter() {
  const router = Router();

  router.get('/search', geocodeLimiter, validateQuery(searchSchema), async (req, res) => {
    const { q } = req.validatedQuery;
    const key = `s:${q.toLowerCase()}`;
    const cached = getCache(key);
    if (cached) return res.json({ results: cached, cached: true });

    try {
      const url = new URL('https://nominatim.openstreetmap.org/search');
      url.searchParams.set('q', q);
      url.searchParams.set('format', 'jsonv2');
      url.searchParams.set('limit', '6');
      url.searchParams.set('addressdetails', '1');

      const data = await throttledFetch(url.toString());
      const results = (Array.isArray(data) ? data : []).map((item) => {
        const addr = item.address || {};
        const shortArea =
          addr.suburb ||
          addr.neighbourhood ||
          addr.city_district ||
          addr.town ||
          addr.city ||
          addr.village ||
          item.name ||
          item.display_name?.split(',')[0] ||
          'Selected area';
        return {
          lat: Number(item.lat),
          lng: Number(item.lon),
          displayName: item.display_name,
          areaName: addr.city && shortArea !== addr.city ? `${shortArea}, ${addr.city}` : shortArea,
        };
      });

      setCache(key, results);
      return res.json({ results });
    } catch (err) {
      return res.status(502).json({
        error: 'Unable to reach geocoding service right now. You can click directly on the map.',
      });
    }
  });

  router.get('/reverse', geocodeLimiter, validateQuery(reverseSchema), async (req, res) => {
    const { lat, lng } = req.validatedQuery;
    const roundedKey = `r:${lat.toFixed(4)},${lng.toFixed(4)}`;
    const cached = getCache(roundedKey);
    if (cached) return res.json({ ...cached, cached: true });

    try {
      const url = new URL('https://nominatim.openstreetmap.org/reverse');
      url.searchParams.set('lat', String(lat));
      url.searchParams.set('lon', String(lng));
      url.searchParams.set('format', 'jsonv2');
      url.searchParams.set('addressdetails', '1');

      const data = await throttledFetch(url.toString());
      const addr = data?.address || {};
      const locality =
        addr.suburb ||
        addr.neighbourhood ||
        addr.road ||
        addr.city_district ||
        addr.town ||
        addr.village ||
        addr.city ||
        'Selected location';
      const city = addr.city || addr.town || addr.state_district || '';
      const areaName = city && locality !== city ? `${locality}, ${city}` : locality;

      const payload = {
        areaName,
        displayName: data?.display_name || areaName,
      };
      setCache(roundedKey, payload);
      return res.json(payload);
    } catch {
      return res.json({
        areaName: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
        displayName: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
      });
    }
  });

  return router;
}
