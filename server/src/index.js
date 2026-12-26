import { createApp } from './app.js';
import { config } from './config.js';
import { pool } from './db.js';

const app = createApp();

const server = app.listen(config.port, () => {
  console.log(`PIN MY NEED server listening on http://localhost:${config.port}`);
  if (!config.databaseUrl) {
    console.warn('WARNING: DATABASE_URL is not configured. Add your Supabase PostgreSQL URL to .env');
  }
});

function shutdown() {
  console.log('Shutting down server...');
  server.close(async () => {
    await pool.end().catch(() => {});
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
