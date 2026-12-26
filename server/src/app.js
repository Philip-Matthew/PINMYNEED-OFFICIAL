import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { config, CATEGORIES } from './config.js';
import { query as defaultQuery } from './db.js';
import { createAuthRouter } from './routes/auth.routes.js';
import { createPinsRouter } from './routes/pins.routes.js';
import { createVotesRouter } from './routes/votes.routes.js';
import { createHotspotsRouter } from './routes/hotspots.routes.js';
import { createWatchlistRouter } from './routes/watchlist.routes.js';
import { createReportsRouter } from './routes/reports.routes.js';
import { createGeocodeRouter } from './routes/geocode.routes.js';

export function createApp({ query = defaultQuery } = {}) {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: config.clientOrigin,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/health', async (_req, res) => {
    try {
      await query('SELECT 1');
      return res.json({ status: 'ok', database: 'connected' });
    } catch {
      return res.status(503).json({ status: 'degraded', database: 'disconnected' });
    }
  });

  app.get('/api/meta', (_req, res) => {
    res.json({
      categories: CATEGORIES,
      defaultCenter: {
        lat: config.seedCenterLat,
        lng: config.seedCenterLng,
      },
      limits: {
        maxPinsPerDay: config.maxPinsPerDay,
        duplicateRadiusMeters: config.duplicateRadiusMeters,
        hotspotRadiusMeters: config.hotspotRadiusMeters,
      },
    });
  });

  app.use('/api/auth', createAuthRouter({ query }));
  app.use('/api/pins', createPinsRouter({ query }));
  app.use('/api/pins', createVotesRouter({ query }));
  app.use('/api/pins', createReportsRouter({ query }));
  app.use('/api/hotspots', createHotspotsRouter({ query }));
  app.use('/api/watchlist', createWatchlistRouter({ query }));
  app.use('/api/geocode', createGeocodeRouter());

  // 404 handler for unknown API routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global error handler
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid JSON payload.' });
    }
    console.error('Server error:', err.message);
    return res.status(err.status || 500).json({
      error: config.isProd ? 'Something went wrong on the server.' : err.message || 'Internal server error.',
    });
  });

  return app;
}
