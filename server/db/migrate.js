import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from '../src/db.js';
import { config } from '../src/config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function migrate() {
  if (!config.databaseUrl) {
    console.error('ERROR: DATABASE_URL is not set. Copy .env.example to .env and add your Supabase PostgreSQL URL.');
    process.exit(1);
  }
  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = await fs.readFile(schemaPath, 'utf8');
  console.log('Running schema migration...');
  await pool.query(sql);
  console.log('Migration completed successfully.');
}

migrate()
  .catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
