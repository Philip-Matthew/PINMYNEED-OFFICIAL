import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { writeLimiter } from '../middleware/rateLimit.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createVotesRouter({ query }) {
  const router = Router();

  async function getCounts(pinId) {
    const res = await query(
      `SELECT
         p.creator_id,
         COUNT(DISTINCT v.user_id)::int AS upvote_count,
         (1 + COUNT(DISTINCT CASE WHEN v.user_id <> p.creator_id THEN v.user_id END))::int AS supporter_count
       FROM pins p
       LEFT JOIN votes v ON v.pin_id = p.id
       WHERE p.id = $1
       GROUP BY p.id`,
      [pinId]
    );
    return res.rows[0] || null;
  }

  // POST /api/pins/:id/vote - Add upvote (People only, 1 vote per user per pin, no self-vote)
  router.post('/:id/vote', writeLimiter, requireAuth, requireRole('people'), async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!UUID_REGEX.test(id)) {
        return res.status(400).json({ error: 'Invalid pin ID.' });
      }

      const pinRes = await query('SELECT id, creator_id, status FROM pins WHERE id = $1', [id]);
      if (pinRes.rows.length === 0) {
        return res.status(404).json({ error: 'Pin not found.' });
      }

      const pin = pinRes.rows[0];
      if (pin.creator_id === req.user.id) {
        return res.status(400).json({
          error: 'You are already counted as a supporter on your own pin.',
        });
      }

      const existing = await query(
        'SELECT id FROM votes WHERE user_id = $1 AND pin_id = $2',
        [req.user.id, id]
      );
      if (existing.rows.length > 0) {
        const counts = await getCounts(id);
        return res.status(409).json({
          error: 'You have already upvoted this pin.',
          pinId: id,
          hasUpvoted: true,
          upvoteCount: Number(counts?.upvote_count ?? 0),
          supporterCount: Number(counts?.supporter_count ?? 1),
        });
      }

      await query(
        'INSERT INTO votes (user_id, pin_id) VALUES ($1, $2)',
        [req.user.id, id]
      );

      const counts = await getCounts(id);
      return res.status(201).json({
        pinId: id,
        hasUpvoted: true,
        upvoteCount: Number(counts?.upvote_count ?? 1),
        supporterCount: Number(counts?.supporter_count ?? 2),
      });
    } catch (err) {
      if (err.code === '23505') {
        const counts = await getCounts(req.params.id);
        return res.status(409).json({
          error: 'You have already upvoted this pin.',
          pinId: req.params.id,
          hasUpvoted: true,
          upvoteCount: Number(counts?.upvote_count ?? 0),
          supporterCount: Number(counts?.supporter_count ?? 1),
        });
      }
      return next(err);
    }
  });

  // DELETE /api/pins/:id/vote - Remove upvote (People only)
  router.delete('/:id/vote', writeLimiter, requireAuth, requireRole('people'), async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!UUID_REGEX.test(id)) {
        return res.status(400).json({ error: 'Invalid pin ID.' });
      }

      const pinRes = await query('SELECT id FROM pins WHERE id = $1', [id]);
      if (pinRes.rows.length === 0) {
        return res.status(404).json({ error: 'Pin not found.' });
      }

      await query('DELETE FROM votes WHERE user_id = $1 AND pin_id = $2', [req.user.id, id]);
      const counts = await getCounts(id);

      return res.json({
        pinId: id,
        hasUpvoted: false,
        upvoteCount: Number(counts?.upvote_count ?? 0),
        supporterCount: Number(counts?.supporter_count ?? 1),
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
