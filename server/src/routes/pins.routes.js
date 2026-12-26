import { Router } from 'express';
import { z } from 'zod';
import { CATEGORIES, PIN_STATUSES, config } from '../config.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import { requireAuth, requireRole, optionalAuth } from '../middleware/auth.js';
import { writeLimiter } from '../middleware/rateLimit.js';
import { haversineMeters, boundingBoxForRadius } from '../utils/geo.js';

const createPinSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(120),
  category: z.enum(CATEGORIES, { errorMap: () => ({ message: 'Invalid category.' }) }),
  description: z.string().trim().max(600).optional().nullable(),
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  areaName: z.string().trim().min(2, 'Area name is required.').max(150),
});

const updatePinSchema = z.object({
  title: z.string().trim().min(3).max(120).optional(),
  category: z.enum(CATEGORIES).optional(),
  description: z.string().trim().max(600).optional().nullable(),
  lat: z.number().finite().min(-90).max(90).optional(),
  lng: z.number().finite().min(-180).max(180).optional(),
  areaName: z.string().trim().min(2).max(150).optional(),
});

const statusUpdateSchema = z.object({
  status: z.enum(PIN_STATUSES),
  statusNote: z.string().trim().max(300).optional().nullable(),
});

const nearbyQuerySchema = z.object({
  lat: z.coerce.number().finite().min(-90).max(90),
  lng: z.coerce.number().finite().min(-180).max(180),
  category: z.enum(CATEGORIES),
});

const listPinsQuerySchema = z.object({
  north: z.coerce.number().finite().min(-90).max(90).optional(),
  south: z.coerce.number().finite().min(-90).max(90).optional(),
  east: z.coerce.number().finite().min(-180).max(180).optional(),
  west: z.coerce.number().finite().min(-180).max(180).optional(),
  category: z.string().optional(),
  status: z.string().optional(),
  minSupporters: z.coerce.number().int().min(1).optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  lat: z.coerce.number().finite().min(-90).max(90).optional(),
  lng: z.coerce.number().finite().min(-180).max(180).optional(),
  radiusKm: z.coerce.number().positive().max(200).optional(),
});

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function serializePin(row, viewer) {
  const isBusiness = viewer?.role === 'business';
  const base = {
    id: row.id,
    title: row.title,
    category: row.category,
    description: row.description || null,
    lat: Number(row.lat),
    lng: Number(row.lng),
    areaName: row.area_name,
    status: row.status,
    statusNote: row.status_note || null,
    statusUpdatedAt: row.status_updated_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    supporterCount: Number(row.supporter_count ?? 1),
    upvoteCount: Number(row.upvote_count ?? 0),
  };

  // STRICT PRIVACY RULE: Business owners NEVER receive creator identity or contact details
  if (isBusiness) {
    return {
      ...base,
      isClaimedByMe: Boolean(viewer && row.status_updated_by && row.status_updated_by === viewer.id),
      isClaimed: Boolean(row.status_updated_by),
    };
  }

  return {
    ...base,
    isOwner: Boolean(viewer && row.creator_id === viewer.id),
    hasUpvoted: Boolean(row.has_upvoted),
    creatorLabel: row.creator_id === viewer?.id ? 'You' : 'Local resident',
  };
}

export function createPinsRouter({ query }) {
  const router = Router();

  // GET /api/pins - Load pins inside viewport bbox + optional filters
  router.get('/', optionalAuth, validateQuery(listPinsQuerySchema), async (req, res, next) => {
    try {
      const q = req.validatedQuery;
      const conditions = [];
      const params = [];
      let idx = 1;

      if (
        q.north !== undefined &&
        q.south !== undefined &&
        q.east !== undefined &&
        q.west !== undefined
      ) {
        conditions.push(`p.lat BETWEEN $${idx++} AND $${idx++}`);
        params.push(Math.min(q.south, q.north), Math.max(q.south, q.north));
        conditions.push(`p.lng BETWEEN $${idx++} AND $${idx++}`);
        params.push(Math.min(q.west, q.east), Math.max(q.west, q.east));
      }

      if (q.category && q.category !== 'All') {
        const cats = q.category.split(',').map((c) => c.trim()).filter((c) => CATEGORIES.includes(c));
        if (cats.length > 0) {
          conditions.push(`p.category = ANY($${idx++}::text[])`);
          params.push(cats);
        }
      }

      if (q.status && q.status !== 'All') {
        const statuses = q.status
          .split(',')
          .map((s) => s.trim())
          .filter((s) => PIN_STATUSES.includes(s));
        if (statuses.length > 0) {
          conditions.push(`p.status = ANY($${idx++}::text[])`);
          params.push(statuses);
        }
      }

      if (q.dateFrom) {
        const d = new Date(q.dateFrom);
        if (!Number.isNaN(d.getTime())) {
          conditions.push(`p.created_at >= $${idx++}`);
          params.push(d.toISOString());
        }
      }

      if (q.dateTo) {
        const d = new Date(q.dateTo);
        if (!Number.isNaN(d.getTime())) {
          // Include full end day
          d.setUTCHours(23, 59, 59, 999);
          conditions.push(`p.created_at <= $${idx++}`);
          params.push(d.toISOString());
        }
      }

      if (q.lat !== undefined && q.lng !== undefined && q.radiusKm !== undefined) {
        const box = boundingBoxForRadius(q.lat, q.lng, q.radiusKm * 1000);
        conditions.push(`p.lat BETWEEN $${idx++} AND $${idx++}`);
        params.push(box.south, box.north);
        conditions.push(`p.lng BETWEEN $${idx++} AND $${idx++}`);
        params.push(box.west, box.east);
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const viewerId = req.user?.id || null;
      const viewerParamIdx = idx++;
      params.push(viewerId);

      const sql = `
        SELECT
          p.id, p.title, p.category, p.description, p.lat, p.lng, p.area_name,
          p.creator_id, p.status, p.status_note, p.status_updated_by, p.status_updated_at,
          p.created_at, p.updated_at,
          COUNT(DISTINCT v.user_id)::int AS upvote_count,
          (1 + COUNT(DISTINCT CASE WHEN v.user_id <> p.creator_id THEN v.user_id END))::int AS supporter_count,
          BOOL_OR(v.user_id = $${viewerParamIdx}::uuid) AS has_upvoted
        FROM pins p
        LEFT JOIN votes v ON v.pin_id = p.id
        ${whereClause}
        GROUP BY p.id
        ORDER BY p.created_at DESC
        LIMIT 500
      `;

      const result = await query(sql, params);
      let rows = result.rows;

      if (q.lat !== undefined && q.lng !== undefined && q.radiusKm !== undefined) {
        const maxMeters = q.radiusKm * 1000;
        rows = rows.filter(
          (r) => haversineMeters(q.lat, q.lng, Number(r.lat), Number(r.lng)) <= maxMeters
        );
      }

      if (q.minSupporters !== undefined) {
        rows = rows.filter((r) => Number(r.supporter_count) >= q.minSupporters);
      }

      return res.json({ pins: rows.map((r) => serializePin(r, req.user)) });
    } catch (err) {
      return next(err);
    }
  });

  // GET /api/pins/mine - People's own created pins
  router.get('/mine', requireAuth, requireRole('people'), async (req, res, next) => {
    try {
      const result = await query(
        `SELECT
          p.id, p.title, p.category, p.description, p.lat, p.lng, p.area_name,
          p.creator_id, p.status, p.status_note, p.status_updated_by, p.status_updated_at,
          p.created_at, p.updated_at,
          COUNT(DISTINCT v.user_id)::int AS upvote_count,
          (1 + COUNT(DISTINCT CASE WHEN v.user_id <> p.creator_id THEN v.user_id END))::int AS supporter_count,
          FALSE AS has_upvoted
         FROM pins p
         LEFT JOIN votes v ON v.pin_id = p.id
         WHERE p.creator_id = $1
         GROUP BY p.id
         ORDER BY p.created_at DESC`,
        [req.user.id]
      );
      return res.json({ pins: result.rows.map((r) => serializePin(r, req.user)) });
    } catch (err) {
      return next(err);
    }
  });

  // GET /api/pins/upvoted - Pins upvoted by the current People user
  router.get('/upvoted', requireAuth, requireRole('people'), async (req, res, next) => {
    try {
      const result = await query(
        `SELECT
          p.id, p.title, p.category, p.description, p.lat, p.lng, p.area_name,
          p.creator_id, p.status, p.status_note, p.status_updated_by, p.status_updated_at,
          p.created_at, p.updated_at,
          COUNT(DISTINCT v2.user_id)::int AS upvote_count,
          (1 + COUNT(DISTINCT CASE WHEN v2.user_id <> p.creator_id THEN v2.user_id END))::int AS supporter_count,
          TRUE AS has_upvoted,
          uv.created_at AS upvoted_at
         FROM votes uv
         INNER JOIN pins p ON p.id = uv.pin_id
         LEFT JOIN votes v2 ON v2.pin_id = p.id
         WHERE uv.user_id = $1
         GROUP BY p.id, uv.created_at
         ORDER BY uv.created_at DESC`,
        [req.user.id]
      );
      return res.json({
        pins: result.rows.map((r) => ({
          ...serializePin(r, req.user),
          upvotedAt: r.upvoted_at,
        })),
      });
    } catch (err) {
      return next(err);
    }
  });

  // GET /api/pins/nearby - Duplicate check (Open pins of same category within 200 m)
  router.get(
    '/nearby',
    requireAuth,
    requireRole('people'),
    validateQuery(nearbyQuerySchema),
    async (req, res, next) => {
      try {
        const { lat, lng, category } = req.validatedQuery;
        const box = boundingBoxForRadius(lat, lng, config.duplicateRadiusMeters + 50);

        const result = await query(
          `SELECT
            p.id, p.title, p.category, p.description, p.lat, p.lng, p.area_name,
            p.creator_id, p.status, p.status_note, p.status_updated_by, p.status_updated_at,
            p.created_at, p.updated_at,
            COUNT(DISTINCT v.user_id)::int AS upvote_count,
            (1 + COUNT(DISTINCT CASE WHEN v.user_id <> p.creator_id THEN v.user_id END))::int AS supporter_count,
            BOOL_OR(v.user_id = $1::uuid) AS has_upvoted
           FROM pins p
           LEFT JOIN votes v ON v.pin_id = p.id
           WHERE p.category = $2
             AND p.status = 'Open'
             AND p.lat BETWEEN $3 AND $4
             AND p.lng BETWEEN $5 AND $6
           GROUP BY p.id`,
          [req.user.id, category, box.south, box.north, box.west, box.east]
        );

        const matches = result.rows
          .map((row) => ({
            ...serializePin(row, req.user),
            distanceMeters: Math.round(haversineMeters(lat, lng, Number(row.lat), Number(row.lng))),
          }))
          .filter((p) => p.distanceMeters <= config.duplicateRadiusMeters)
          .sort((a, b) => a.distanceMeters - b.distanceMeters);

        return res.json({ matches });
      } catch (err) {
        return next(err);
      }
    }
  );

  // GET /api/pins/:id - Single pin detail
  router.get('/:id', optionalAuth, async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!UUID_REGEX.test(id)) {
        return res.status(400).json({ error: 'Invalid pin ID.' });
      }

      const viewerId = req.user?.id || null;
      const result = await query(
        `SELECT
          p.id, p.title, p.category, p.description, p.lat, p.lng, p.area_name,
          p.creator_id, p.status, p.status_note, p.status_updated_by, p.status_updated_at,
          p.created_at, p.updated_at,
          COUNT(DISTINCT v.user_id)::int AS upvote_count,
          (1 + COUNT(DISTINCT CASE WHEN v.user_id <> p.creator_id THEN v.user_id END))::int AS supporter_count,
          BOOL_OR(v.user_id = $2::uuid) AS has_upvoted
         FROM pins p
         LEFT JOIN votes v ON v.pin_id = p.id
         WHERE p.id = $1
         GROUP BY p.id`,
        [id, viewerId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Pin not found.' });
      }

      return res.json({ pin: serializePin(result.rows[0], req.user) });
    } catch (err) {
      return next(err);
    }
  });

  // POST /api/pins - Create pin (People only, max 5 per day)
  router.post(
    '/',
    writeLimiter,
    requireAuth,
    requireRole('people'),
    validateBody(createPinSchema),
    async (req, res, next) => {
      try {
        const countRes = await query(
          `SELECT COUNT(*)::int AS count
           FROM pins
           WHERE creator_id = $1
             AND created_at >= DATE_TRUNC('day', NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'`,
          [req.user.id]
        );
        const todayCount = Number(countRes.rows[0]?.count ?? 0);
        if (todayCount >= config.maxPinsPerDay) {
          return res.status(429).json({
            error: `Daily limit reached: You can create up to ${config.maxPinsPerDay} new pins per day.`,
          });
        }

        const { title, category, description, lat, lng, areaName } = req.validatedBody;
        const inserted = await query(
          `INSERT INTO pins (title, category, description, lat, lng, area_name, creator_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING *`,
          [title, category, description || null, lat, lng, areaName, req.user.id]
        );

        const pin = serializePin(
          { ...inserted.rows[0], upvote_count: 0, supporter_count: 1, has_upvoted: false },
          req.user
        );

        return res.status(201).json({
          pin,
          remainingToday: Math.max(0, config.maxPinsPerDay - todayCount - 1),
        });
      } catch (err) {
        return next(err);
      }
    }
  );

  // PATCH /api/pins/:id - Edit own pin (People owner only)
  router.patch(
    '/:id',
    writeLimiter,
    requireAuth,
    requireRole('people'),
    validateBody(updatePinSchema),
    async (req, res, next) => {
      try {
        const { id } = req.params;
        if (!UUID_REGEX.test(id)) {
          return res.status(400).json({ error: 'Invalid pin ID.' });
        }

        const existing = await query('SELECT * FROM pins WHERE id = $1', [id]);
        if (existing.rows.length === 0) {
          return res.status(404).json({ error: 'Pin not found.' });
        }
        if (existing.rows[0].creator_id !== req.user.id) {
          return res.status(403).json({ error: 'Forbidden: You can only edit your own pins.' });
        }

        const { title, category, description, lat, lng, areaName } = req.validatedBody;
        const fields = [];
        const params = [];
        let idx = 1;

        if (title !== undefined) {
          fields.push(`title = $${idx++}`);
          params.push(title);
        }
        if (category !== undefined) {
          fields.push(`category = $${idx++}`);
          params.push(category);
        }
        if (description !== undefined) {
          fields.push(`description = $${idx++}`);
          params.push(description);
        }
        if (lat !== undefined) {
          fields.push(`lat = $${idx++}`);
          params.push(lat);
        }
        if (lng !== undefined) {
          fields.push(`lng = $${idx++}`);
          params.push(lng);
        }
        if (areaName !== undefined) {
          fields.push(`area_name = $${idx++}`);
          params.push(areaName);
        }

        if (fields.length === 0) {
          return res.status(400).json({ error: 'No fields provided to update.' });
        }

        fields.push('updated_at = NOW()');
        params.push(id);

        await query(`UPDATE pins SET ${fields.join(', ')} WHERE id = $${idx}`, params);

        const refreshed = await query(
          `SELECT
            p.*,
            COUNT(DISTINCT v.user_id)::int AS upvote_count,
            (1 + COUNT(DISTINCT CASE WHEN v.user_id <> p.creator_id THEN v.user_id END))::int AS supporter_count,
            FALSE AS has_upvoted
           FROM pins p
           LEFT JOIN votes v ON v.pin_id = p.id
           WHERE p.id = $1
           GROUP BY p.id`,
          [id]
        );

        return res.json({ pin: serializePin(refreshed.rows[0], req.user) });
      } catch (err) {
        return next(err);
      }
    }
  );

  // DELETE /api/pins/:id - Delete own pin (People owner only)
  router.delete('/:id', writeLimiter, requireAuth, requireRole('people'), async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!UUID_REGEX.test(id)) {
        return res.status(400).json({ error: 'Invalid pin ID.' });
      }

      const existing = await query('SELECT id, creator_id FROM pins WHERE id = $1', [id]);
      if (existing.rows.length === 0) {
        return res.status(404).json({ error: 'Pin not found.' });
      }
      if (existing.rows[0].creator_id !== req.user.id) {
        return res.status(403).json({ error: 'Forbidden: You can only delete your own pins.' });
      }

      await query('DELETE FROM pins WHERE id = $1', [id]);
      return res.json({ ok: true, id });
    } catch (err) {
      return next(err);
    }
  });

  // PATCH /api/pins/:id/status - Business owner marks Planned / Fulfilled / reverts own claim to Open
  router.patch(
    '/:id/status',
    writeLimiter,
    requireAuth,
    requireRole('business'),
    validateBody(statusUpdateSchema),
    async (req, res, next) => {
      try {
        const { id } = req.params;
        if (!UUID_REGEX.test(id)) {
          return res.status(400).json({ error: 'Invalid pin ID.' });
        }

        const { status, statusNote } = req.validatedBody;
        const existingRes = await query('SELECT * FROM pins WHERE id = $1', [id]);
        if (existingRes.rows.length === 0) {
          return res.status(404).json({ error: 'Pin not found.' });
        }

        const existing = existingRes.rows[0];
        if (
          existing.status !== 'Open' &&
          existing.status_updated_by &&
          existing.status_updated_by !== req.user.id
        ) {
          return res.status(403).json({
            error: 'Another business owner has already claimed this need.',
          });
        }

        const updatedBy = status === 'Open' ? null : req.user.id;
        const noteToSave = status === 'Open' ? null : statusNote ?? existing.status_note ?? null;

        await query(
          `UPDATE pins
           SET status = $1,
               status_note = $2,
               status_updated_by = $3,
               status_updated_at = NOW(),
               updated_at = NOW()
           WHERE id = $4`,
          [status, noteToSave, updatedBy, id]
        );

        const refreshed = await query(
          `SELECT
            p.*,
            COUNT(DISTINCT v.user_id)::int AS upvote_count,
            (1 + COUNT(DISTINCT CASE WHEN v.user_id <> p.creator_id THEN v.user_id END))::int AS supporter_count
           FROM pins p
           LEFT JOIN votes v ON v.pin_id = p.id
           WHERE p.id = $1
           GROUP BY p.id`,
          [id]
        );

        return res.json({ pin: serializePin(refreshed.rows[0], req.user) });
      } catch (err) {
        return next(err);
      }
    }
  );

  return router;
}
