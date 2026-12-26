-- ==============================================================================
-- PIN MY NEED - Supabase PostgreSQL Schema
-- ==============================================================================

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('people', 'business')),
  default_area VARCHAR(150),
  default_lat DOUBLE PRECISION,
  default_lng DOUBLE PRECISION,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(120) NOT NULL,
  category VARCHAR(40) NOT NULL CHECK (category IN (
    'Tea/Coffee Shop',
    'Grocery',
    'Pharmacy',
    'Restaurant',
    'Gym',
    'Laundry',
    'Stationery',
    'Salon',
    'ATM',
    'Other'
  )),
  description TEXT,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  area_name VARCHAR(150) NOT NULL,
  creator_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Planned', 'Fulfilled')),
  status_note VARCHAR(300),
  status_updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  status_updated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pins_lat_lng ON pins (lat, lng);
CREATE INDEX IF NOT EXISTS idx_pins_category_status ON pins (category, status);
CREATE INDEX IF NOT EXISTS idx_pins_creator_created ON pins (creator_id, created_at);
CREATE INDEX IF NOT EXISTS idx_pins_created_at ON pins (created_at);

CREATE TABLE IF NOT EXISTS votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pin_id UUID NOT NULL REFERENCES pins(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_votes_user_pin UNIQUE (user_id, pin_id)
);

CREATE INDEX IF NOT EXISTS idx_votes_pin_id ON votes (pin_id);
CREATE INDEX IF NOT EXISTS idx_votes_user_id ON votes (user_id);

CREATE TABLE IF NOT EXISTS watchlist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label VARCHAR(120) NOT NULL,
  category VARCHAR(40),
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  area_name VARCHAR(150),
  radius_m INTEGER NOT NULL DEFAULT 500,
  demand_score_snapshot INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_watchlist_business_user ON watchlist (business_user_id);

CREATE TABLE IF NOT EXISTS reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pin_id UUID NOT NULL REFERENCES pins(id) ON DELETE CASCADE,
  reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason VARCHAR(40) NOT NULL CHECK (reason IN (
    'Spam',
    'Inappropriate',
    'Duplicate',
    'Wrong location',
    'Other'
  )),
  details VARCHAR(300),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_reports_pin_reporter UNIQUE (pin_id, reporter_id)
);

CREATE INDEX IF NOT EXISTS idx_reports_pin_id ON reports (pin_id);
