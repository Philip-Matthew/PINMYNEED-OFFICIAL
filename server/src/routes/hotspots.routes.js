import { Router } from 'express';
import { z } from 'zod';
import { CATEGORIES, config } from '../config.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateQuery } from '../middleware/validate.js';
import { haversineMeters, boundingBoxForRadius } from '../utils/geo.js';
import { computeHotspots } from '../utils/hotspots.js';

const hotspotQuerySchema = z.object({
  category: z.string().optional(),
  lat: z.coerce.number().finite().min(-90).max(90).optional(),
  lng: z.coerce.number().finite().min(-180).max(180).optional(),
  radiusKm: z.coerce.number().positive().max(200).optional(),
  minSupporters: z.coerce.number().int().min(1).default(1),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
});

async function loadOpenPinsWithVoters(query, filters) {
  const conditions = [`p.status = 'Open'`];
  const params = [];
  let idx = 1;

  if (filters.category && filters.category !== 'All') {
    const cats = filters.category
      .split(',')
      .map((c) => c.trim())
      .filter((c) => CATEGORIES.includes(c));
    if (cats.length > 0) {
      conditions.push(`p.category = ANY($${idx++}::text[])`);
      params.push(cats);
    }
  }

  if (filters.dateFrom) {
    const d = new Date(filters.dateFrom);
    if (!Number.isNaN(d.getTime())) {
      conditions.push(`p.created_at >= $${idx++}`);
      params.push(d.toISOString());
    }
  }

  if (filters.dateTo) {
    const d = new Date(filters.dateTo);
    if (!Number.isNaN(d.getTime())) {
      d.setUTCHours(23, 59, 59, 999);
      conditions.push(`p.created_at <= $${idx++}`);
      params.push(d.toISOString());
    }
  }

  if (filters.lat !== undefined && filters.lng !== undefined && filters.radiusKm !== undefined) {
    const box = boundingBoxForRadius(filters.lat, filters.lng, filters.radiusKm * 1000);
    conditions.push(`p.lat BETWEEN $${idx++} AND $${idx++}`);
    params.push(box.south, box.north);
    conditions.push(`p.lng BETWEEN $${idx++} AND $${idx++}`);
    params.push(box.west, box.east);
  }

  const sql = `
    SELECT
      p.id, p.title, p.category, p.description, p.lat, p.lng, p.area_name,
      p.creator_id, p.status, p.created_at,
      COALESCE(
        JSON_AGG(
          JSON_BUILD_OBJECT('user_id', v.user_id, 'created_at', v.created_at)
        ) FILTER (WHERE v.user_id IS NOT NULL),
        '[]'::json
      ) AS voters
    FROM pins p
    LEFT JOIN votes v ON v.pin_id = p.id
    WHERE ${conditions.join(' AND ')}
    GROUP BY p.id
  `;

  const result = await query(sql, params);
  let rows = result.rows;

  if (filters.lat !== undefined && filters.lng !== undefined && filters.radiusKm !== undefined) {
    const maxMeters = filters.radiusKm * 1000;
    rows = rows.filter(
      (r) => haversineMeters(filters.lat, filters.lng, Number(r.lat), Number(r.lng)) <= maxMeters
    );
  }

  return rows;
}

export function createHotspotsRouter({ query }) {
  const router = Router();

  // All hotspot & heatmap endpoints are strictly Business Owner only
  router.use(requireAuth, requireRole('business'));

  // GET /api/hotspots - Ranked list of 500 m hotspots with unique supporter scoring & 30-day trend
  router.get('/', validateQuery(hotspotQuerySchema), async (req, res, next) => {
    try {
      const filters = req.validatedQuery;
      const rows = await loadOpenPinsWithVoters(query, filters);
      const hotspots = computeHotspots(rows, {
        radiusMeters: config.hotspotRadiusMeters,
        minSupporters: filters.minSupporters,
      });

      return res.json({
        hotspots,
        meta: {
          hotspotRadiusMeters: config.hotspotRadiusMeters,
          totalHotspots: hotspots.length,
          totalOpenPinsAnalyzed: rows.length,
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  // GET /api/hotspots/heatmap - Weighted [lat, lng, intensity] points for leaflet.heat
  router.get('/heatmap', validateQuery(hotspotQuerySchema), async (req, res, next) => {
    try {
      const filters = req.validatedQuery;
      const rows = await loadOpenPinsWithVoters(query, filters);

      const points = rows
        .map((r) => {
          const supporters = new Set();
          if (r.creator_id) supporters.add(r.creator_id);
          for (const v of Array.isArray(r.voters) ? r.voters : []) {
            if (v?.user_id) supporters.add(v.user_id);
          }
          const count = supporters.size;
          return { lat: Number(r.lat), lng: Number(r.lng), count };
        })
        .filter((pt) => pt.count >= filters.minSupporters);

      const maxCount = points.reduce((m, p) => (p.count > m ? p.count : m), 1);
      const heatData = points.map((p) => [
        p.lat,
        p.lng,
        Number(Math.max(0.25, p.count / maxCount).toFixed(3)),
      ]);

      return res.json({ points: heatData, maxCount });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
