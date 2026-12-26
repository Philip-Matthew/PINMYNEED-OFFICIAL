import { Router } from 'express';
import { z } from 'zod';
import { CATEGORIES } from '../config.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { writeLimiter } from '../middleware/rateLimit.js';

const createWatchlistSchema = z.object({
  label: z.string().trim().min(2, 'Label is required.').max(120),
  category: z.enum(CATEGORIES).optional().nullable(),
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  areaName: z.string().trim().max(150).optional().nullable(),
  radiusM: z.number().int().min(100).max(5000).default(500),
  demandScoreSnapshot: z.number().int().min(0).default(0),
});

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function serializeItem(row) {
  return {
    id: row.id,
    label: row.label,
    category: row.category || null,
    lat: Number(row.lat),
    lng: Number(row.lng),
    areaName: row.area_name || null,
    radiusM: Number(row.radius_m),
    demandScoreSnapshot: Number(row.demand_score_snapshot),
    createdAt: row.created_at,
  };
}

export function createWatchlistRouter({ query }) {
  const router = Router();
  router.use(requireAuth, requireRole('business'));

  router.get('/', async (req, res, next) => {
    try {
      const result = await query(
        `SELECT * FROM watchlist
         WHERE business_user_id = $1
         ORDER BY created_at DESC`,
        [req.user.id]
      );
      return res.json({ items: result.rows.map(serializeItem) });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/', writeLimiter, validateBody(createWatchlistSchema), async (req, res, next) => {
    try {
      const { label, category, lat, lng, areaName, radiusM, demandScoreSnapshot } = req.validatedBody;
      const inserted = await query(
        `INSERT INTO watchlist
           (business_user_id, label, category, lat, lng, area_name, radius_m, demand_score_snapshot)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [req.user.id, label, category || null, lat, lng, areaName || null, radiusM, demandScoreSnapshot]
      );
      return res.status(201).json({ item: serializeItem(inserted.rows[0]) });
    } catch (err) {
      return next(err);
    }
  });

  router.delete('/:id', writeLimiter, async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!UUID_REGEX.test(id)) {
        return res.status(400).json({ error: 'Invalid watchlist ID.' });
      }

      const existing = await query('SELECT id, business_user_id FROM watchlist WHERE id = $1', [id]);
      if (existing.rows.length === 0) {
        return res.status(404).json({ error: 'Watchlist item not found.' });
      }
      if (existing.rows[0].business_user_id !== req.user.id) {
        return res.status(403).json({ error: 'Forbidden: You can only remove your own watchlist items.' });
      }

      await query('DELETE FROM watchlist WHERE id = $1', [id]);
      return res.json({ ok: true, id });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
