import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load server/.env first, then fallback to root .env
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });
dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env') });

export const CATEGORIES = [
  'Tea/Coffee Shop',
  'Grocery',
  'Pharmacy',
  'Restaurant',
  'Gym',
  'Laundry',
  'Stationery',
  'Salon',
  'ATM',
  'Other',
];

export const PIN_STATUSES = ['Open', 'Planned', 'Fulfilled'];
export const REPORT_REASONS = ['Spam', 'Inappropriate', 'Duplicate', 'Wrong location', 'Other'];
export const ROLES = ['people', 'business'];

export const config = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-insecure-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieName: 'pmn_token',
  databaseUrl: process.env.DATABASE_URL || '',
  dbSsl: process.env.DB_SSL,
  seedCenterLat: Number(process.env.SEED_CENTER_LAT) || 13.0827, // Chennai, Tamil Nadu
  seedCenterLng: Number(process.env.SEED_CENTER_LNG) || 80.2707,
  geocodeUserAgent:
    process.env.GEOCODE_USER_AGENT || 'PinMyNeed/1.0 (local-dev; contact@example.com)',
  maxPinsPerDay: 5,
  duplicateRadiusMeters: 200,
  hotspotRadiusMeters: 500,
};
