import pg from 'pg';
import { config } from './config.js';

const { Pool } = pg;

function resolveSsl() {
  if (config.dbSsl === 'false') return false;
  if (config.dbSsl === 'true') return { rejectUnauthorized: false };
  if (!config.databaseUrl) return false;
  const isLocal =
    config.databaseUrl.includes('localhost') || config.databaseUrl.includes('127.0.0.1');
  return isLocal ? false : { rejectUnauthorized: false };
}

export const pool = new Pool({
  connectionString: config.databaseUrl || undefined,
  ssl: resolveSsl(),
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

export async function query(text, params) {
  return pool.query(text, params);
}
