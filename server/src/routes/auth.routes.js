import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { ROLES } from '../config.js';
import { validateBody } from '../middleware/validate.js';
import { requireAuth, signToken, setAuthCookie, clearAuthCookie } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';

const signupSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(100),
  email: z.string().trim().email('Please enter a valid email address.').max(255),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(128),
  role: z.enum(ROLES, { errorMap: () => ({ message: 'Please choose People or Business role.' }) }),
  defaultArea: z.string().trim().max(150).optional().nullable(),
  defaultLat: z.number().min(-90).max(90).optional().nullable(),
  defaultLng: z.number().min(-180).max(180).optional().nullable(),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(100).optional(),
  defaultArea: z.string().trim().max(150).optional().nullable(),
  defaultLat: z.number().min(-90).max(90).optional().nullable(),
  defaultLng: z.number().min(-180).max(180).optional().nullable(),
});

function formatUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    defaultArea: row.default_area || null,
    defaultLat: row.default_lat != null ? Number(row.default_lat) : null,
    defaultLng: row.default_lng != null ? Number(row.default_lng) : null,
    createdAt: row.created_at,
  };
}

export function createAuthRouter({ query }) {
  const router = Router();

  router.post('/signup', authLimiter, validateBody(signupSchema), async (req, res, next) => {
    try {
      const { name, email, password, role, defaultArea, defaultLat, defaultLng } = req.validatedBody;
      const normalizedEmail = email.toLowerCase();

      const existing = await query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
      if (existing.rows.length > 0) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const inserted = await query(
        `INSERT INTO users (name, email, password_hash, role, default_area, default_lat, default_lng)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, name, email, role, default_area, default_lat, default_lng, created_at`,
        [name, normalizedEmail, passwordHash, role, defaultArea || null, defaultLat ?? null, defaultLng ?? null]
      );

      const user = formatUser(inserted.rows[0]);
      const token = signToken(user);
      setAuthCookie(res, token);
      return res.status(201).json({ user });
    } catch (err) {
      if (err.code === '23505') {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }
      return next(err);
    }
  });

  router.post('/login', authLimiter, validateBody(loginSchema), async (req, res, next) => {
    try {
      const { email, password } = req.validatedBody;
      const normalizedEmail = email.toLowerCase();

      const result = await query(
        `SELECT id, name, email, password_hash, role, default_area, default_lat, default_lng, created_at
         FROM users WHERE email = $1`,
        [normalizedEmail]
      );
      if (result.rows.length === 0) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const row = result.rows[0];
      const match = await bcrypt.compare(password, row.password_hash);
      if (!match) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const user = formatUser(row);
      const token = signToken(user);
      setAuthCookie(res, token);
      return res.json({ user });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/logout', (_req, res) => {
    clearAuthCookie(res);
    return res.json({ ok: true });
  });

  router.get('/me', requireAuth, async (req, res, next) => {
    try {
      const result = await query(
        `SELECT id, name, email, role, default_area, default_lat, default_lng, created_at
         FROM users WHERE id = $1`,
        [req.user.id]
      );
      if (result.rows.length === 0) {
        clearAuthCookie(res);
        return res.status(401).json({ error: 'Account not found.' });
      }
      return res.json({ user: formatUser(result.rows[0]) });
    } catch (err) {
      return next(err);
    }
  });

  router.patch('/me', requireAuth, validateBody(updateProfileSchema), async (req, res, next) => {
    try {
      const { name, defaultArea, defaultLat, defaultLng } = req.validatedBody;
      const fields = [];
      const values = [];
      let idx = 1;

      if (name !== undefined) {
        fields.push(`name = $${idx++}`);
        values.push(name);
      }
      if (defaultArea !== undefined) {
        fields.push(`default_area = $${idx++}`);
        values.push(defaultArea);
      }
      if (defaultLat !== undefined) {
        fields.push(`default_lat = $${idx++}`);
        values.push(defaultLat);
      }
      if (defaultLng !== undefined) {
        fields.push(`default_lng = $${idx++}`);
        values.push(defaultLng);
      }

      if (fields.length === 0) {
        return res.status(400).json({ error: 'No profile fields provided to update.' });
      }

      values.push(req.user.id);
      const updated = await query(
        `UPDATE users SET ${fields.join(', ')}
         WHERE id = $${idx}
         RETURNING id, name, email, role, default_area, default_lat, default_lng, created_at`,
        values
      );

      if (updated.rows.length === 0) {
        return res.status(404).json({ error: 'User not found.' });
      }
      return res.json({ user: formatUser(updated.rows[0]) });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
