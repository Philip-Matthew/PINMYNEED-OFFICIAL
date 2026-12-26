import { Router } from 'express';
import { z } from 'zod';
import { REPORT_REASONS } from '../config.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { writeLimiter } from '../middleware/rateLimit.js';

const reportSchema = z.object({
  reason: z.enum(REPORT_REASONS, { errorMap: () => ({ message: 'Please pick a valid report reason.' }) }),
  details: z.string().trim().max(300).optional().nullable(),
});

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createReportsRouter({ query }) {
  const router = Router();

  // POST /api/pins/:id/report - People report spam or inappropriate pins
  router.post(
    '/:id/report',
    writeLimiter,
    requireAuth,
    requireRole('people'),
    validateBody(reportSchema),
    async (req, res, next) => {
      try {
        const { id } = req.params;
        if (!UUID_REGEX.test(id)) {
          return res.status(400).json({ error: 'Invalid pin ID.' });
        }

        const pinRes = await query('SELECT id, creator_id FROM pins WHERE id = $1', [id]);
        if (pinRes.rows.length === 0) {
          return res.status(404).json({ error: 'Pin not found.' });
        }
        if (pinRes.rows[0].creator_id === req.user.id) {
          return res.status(400).json({ error: 'You cannot report your own pin.' });
        }

        const { reason, details } = req.validatedBody;
        await query(
          `INSERT INTO reports (pin_id, reporter_id, reason, details)
           VALUES ($1, $2, $3, $4)`,
          [id, req.user.id, reason, details || null]
        );

        return res.status(201).json({ ok: true, message: 'Thank you. Your report has been recorded.' });
      } catch (err) {
        if (err.code === '23505') {
          return res.status(409).json({ error: 'You have already reported this pin.' });
        }
        return next(err);
      }
    }
  );

  return router;
}
