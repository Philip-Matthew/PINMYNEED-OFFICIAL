# PIN MY NEED

A full-stack, mobile-first, two-sided location-based platform where **People** pin things their locality lacks and upvote others' pins, and **Business Owners** explore aggregated demand hotspots, heatmaps, and 30-day trends—without ever seeing resident identities.

## Tech Stack
- **Frontend**: React (Vite), Tailwind CSS, Leaflet, `leaflet.markercluster`, `leaflet.heat`, Recharts, Lucide Icons
- **Backend**: Node.js, Express, Zod validation, Helmet, CORS, `express-rate-limit`
- **Database**: Supabase PostgreSQL (`pg` driver)
- **Authentication**: JWT in `httpOnly` cookies, `bcryptjs` password hashing
- **Geocoding & Tiles**: OpenStreetMap tiles + cached/throttled Nominatim proxy (`/api/geocode/*`) complying with OSM usage policies

## Folder Structure
```text
PIN MY NEED/
├── .env.example                 # Environment template
├── package.json                 # Root helper scripts
├── scripts/dev.js               # Starts server & client together
├── server/
│   ├── db/
│   │   ├── schema.sql           # Supabase PostgreSQL DDL
│   │   ├── migrate.js           # Migration runner
│   │   └── seed.js              # Seeds sample users + ~50 Chennai pins
│   └── src/
│       ├── app.js               # Express app factory
│       ├── config.js            # Env & constants
│       ├── db.js                # PostgreSQL pool
│       ├── middleware/          # Auth (JWT cookie + roles), Zod, rate limits
│       ├── routes/              # auth, pins, votes, hotspots, watchlist, reports, geocode
│       ├── utils/               # Haversine geo math & 500 m hotspot scorer
│       └── tests/               # Permissions, voting, and hotspot scoring tests
└── client/
    └── src/
        ├── lib/                 # API wrapper, auth context, categories metadata
        ├── components/          # MapView, PlaceSearch, PinForm, PinDetail, HotspotDrawer, ResponsiveSheet
        └── pages/               # Landing, Auth, PeopleMap, Activity, BusinessDashboard, Profile
```

## Quick Start

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Environment
Copy `.env.example` to `.env` in the project root and fill in your **Supabase PostgreSQL** connection string (`DATABASE_URL`) and a strong `JWT_SECRET`:
```bash
cp .env.example .env
```

### 3. Run Database Migration & Seed (Chennai default)
```bash
npm run db:migrate
npm run db:seed
```
The seed script defaults to **Chennai, Tamil Nadu (`13.0827, 80.2707`)** (configurable via `SEED_CENTER_LAT` and `SEED_CENTER_LNG` in `.env`) and creates **10 users + 51 sample pins** across all 10 categories with realistic hotspots.

Demo logins (password for all: `password123`):
- **People**: `karthik@example.com`, `priya@example.com`, `arun@example.com`
- **Business**: `owner@example.com`, `brew@example.com`

### 4. Start Development Servers
```bash
npm run dev
```
- Client: `http://localhost:5173`
- Server: `http://localhost:5000`

### 5. Run Automated Tests
```bash
npm test
```
Tests run deterministically (without mutating your live Supabase database) covering:
- **Role permissions & privacy** (`permissions.test.js`)
- **One-vote-per-user, self-vote block & duplicate detection** (`voting.test.js`)
- **500 m hotspot clustering, unique supporter scoring & 30-day trends** (`hotspots.test.js`)

### 6. Build Frontend for Production
```bash
npm run build
```

## Core Rules Implemented
- **Only 2 roles**: `people` and `business`, chosen at signup and enforced server-side.
- **Categories (10)**: Tea/Coffee Shop, Grocery, Pharmacy, Restaurant, Gym, Laundry, Stationery, Salon, ATM, Other.
- **Supporters** = creator + unique upvoters (creators cannot upvote their own pin; unique DB constraint on `(user_id, pin_id)`).
- **Duplicate prevention**: Checks open pins of the same category within **200 m** and suggests upvoting instead while still allowing posting.
- **Daily limit**: Max **5 new pins per user per day** (UTC).
- **Hotspots**: Open needs of one category grouped within **500 m**; demand score counts **unique supporters** so one person is never counted twice.
- **Privacy**: Business API responses strip all creator/voter IDs, emails, and names—returning totals only.
- **Live Geolocation**: Both maps automatically request browser location on load to recenter to the user's position, falling back cleanly to their saved area or Chennai with highlighted place search when denied.
