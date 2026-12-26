import bcrypt from 'bcryptjs';
import { pool } from '../src/db.js';
import { config } from '../src/config.js';

// Offset helper around configurable SEED_CENTER_LAT / SEED_CENTER_LNG
// (defaults to Chennai, Tamil Nadu: 13.0827, 80.2707)
const cLat = config.seedCenterLat;
const cLng = config.seedCenterLng;

function atOffset(latDelta, lngDelta) {
  return {
    lat: Number((cLat + latDelta).toFixed(6)),
    lng: Number((cLng + lngDelta).toFixed(6)),
  };
}

// Convert ~meters to lat/lng deltas near Chennai latitude
const mLat = (meters) => meters / 111320;
const mLng = (meters) => meters / (111320 * Math.cos((cLat * Math.PI) / 180));

const USERS = [
  { name: 'Karthik Raman', email: 'karthik@example.com', role: 'people', area: 'T. Nagar, Chennai' },
  { name: 'Priya Sundaram', email: 'priya@example.com', role: 'people', area: 'Adyar, Chennai' },
  { name: 'Arun Prakash', email: 'arun@example.com', role: 'people', area: 'Anna Nagar, Chennai' },
  { name: 'Divya Natarajan', email: 'divya@example.com', role: 'people', area: 'Velachery, Chennai' },
  { name: 'Suresh Babu', email: 'suresh@example.com', role: 'people', area: 'Mylapore, Chennai' },
  { name: 'Meena Krishnan', email: 'meena@example.com', role: 'people', area: 'Besant Nagar, Chennai' },
  { name: 'Vikram Selvam', email: 'vikram@example.com', role: 'people', area: 'Guindy, Chennai' },
  { name: 'Ananya Iyer', email: 'ananya@example.com', role: 'people', area: 'Nungambakkam, Chennai' },
  { name: 'Madras Ventures (Demo)', email: 'owner@example.com', role: 'business', area: 'T. Nagar, Chennai' },
  { name: 'Southern Brew Group', email: 'brew@example.com', role: 'business', area: 'Adyar, Chennai' },
];

// Neighborhood anchors relative to Chennai Central (13.0827, 80.2707)
const AREAS = {
  tNagar: { name: 'T. Nagar, Chennai', lat: -0.0409, lng: -0.0366 },
  adyar: { name: 'Adyar, Chennai', lat: -0.0815, lng: -0.0142 },
  annaNagar: { name: 'Anna Nagar, Chennai', lat: 0.0023, lng: -0.0617 },
  velachery: { name: 'Velachery, Chennai', lat: -0.1012, lng: -0.0498 },
  mylapore: { name: 'Mylapore, Chennai', lat: -0.0491, lng: -0.0031 },
  besantNagar: { name: 'Besant Nagar, Chennai', lat: -0.0825, lng: -0.0040 },
  nungambakkam: { name: 'Nungambakkam, Chennai', lat: -0.0258, lng: -0.0295 },
  guindy: { name: 'Guindy, Chennai', lat: -0.0760, lng: -0.0501 },
  thiruvanmiyur: { name: 'Thiruvanmiyur, Chennai', lat: -0.0997, lng: -0.0112 },
  egmore: { name: 'Egmore, Chennai', lat: -0.0095, lng: -0.0098 },
};

// 50 realistic pins clustered so hotspots emerge clearly across Chennai neighborhoods
const SEED_PINS = [
  // --- Hot cluster 1: Tea/Coffee Shop in T. Nagar (4 pins within 400 m) ---
  { area: 'tNagar', dLat: 0, dLng: 0, category: 'Tea/Coffee Shop', title: 'Filter coffee & tea stall near Pondy Bazaar', desc: 'Morning commuters need a clean quick-stop filter coffee place.', daysAgo: 26, creator: 0, voters: [1, 2, 3, 4, 5, 6] },
  { area: 'tNagar', dLat: mLat(140), dLng: mLng(90), category: 'Tea/Coffee Shop', title: 'Evening tea spot off Usman Road', desc: 'Good seating and ginger tea around the bus stop.', daysAgo: 18, creator: 1, voters: [0, 2, 4, 7] }, // overlaps creator 0 & voters 2,4
  { area: 'tNagar', dLat: mLat(-160), dLng: mLng(120), category: 'Tea/Coffee Shop', title: '24/7 coffee kiosk near T. Nagar depot', desc: 'Late shift workers have nowhere for hot coffee.', daysAgo: 9, creator: 2, voters: [3, 5, 6, 7] },
  { area: 'tNagar', dLat: mLat(60), dLng: mLng(-180), category: 'Tea/Coffee Shop', title: 'Budget tea shop near Panagal Park', desc: 'Simple masala chai and snacks for shoppers.', daysAgo: 2, creator: 3, voters: [1, 4, 7] },

  // --- Hot cluster 2: Pharmacy in Adyar (3 pins within 400 m) ---
  { area: 'adyar', dLat: 0, dLng: 0, category: 'Pharmacy', title: '24-hour pharmacy near Adyar Depot', desc: 'Emergency medicines are hard to find after 10 PM.', daysAgo: 24, creator: 1, voters: [0, 2, 3, 5, 6] },
  { area: 'adyar', dLat: mLat(180), dLng: mLng(-110), category: 'Pharmacy', title: 'Generic medicine store on LB Road', desc: 'Affordable generic prescriptions for senior residents.', daysAgo: 14, creator: 5, voters: [1, 2, 4, 7] },
  { area: 'adyar', dLat: mLat(-120), dLng: mLng(150), category: 'Pharmacy', title: 'Pediatric pharmacy near Gandhi Nagar', desc: 'Baby care & vaccine supplies needed nearby.', daysAgo: 5, creator: 4, voters: [0, 3, 5] },

  // --- Hot cluster 3: Gym in Velachery (3 pins within 450 m) ---
  { area: 'velachery', dLat: 0, dLng: 0, category: 'Gym', title: 'Affordable strength gym near Bypass Road', desc: 'Need a clean, non-overcrowded gym for IT staff.', daysAgo: 22, creator: 3, voters: [0, 2, 6, 7] },
  { area: 'velachery', dLat: mLat(210), dLng: mLng(80), category: 'Gym', title: 'Women-friendly fitness studio in Velachery', desc: 'Morning batch functional training & yoga.', daysAgo: 11, creator: 1, voters: [3, 5, 7] },
  { area: 'velachery', dLat: mLat(-150), dLng: mLng(-120), category: 'Gym', title: 'CrossFit box near Vijayanagar stop', desc: 'No proper functional gym within walking distance.', daysAgo: 3, creator: 6, voters: [2, 3, 4] },

  // --- Hot cluster 4: Grocery in Anna Nagar (3 pins within 400 m) ---
  { area: 'annaNagar', dLat: 0, dLng: 0, category: 'Grocery', title: 'Fresh organic vegetable store near Roundtana', desc: 'Farm-fresh greens and fruits with morning delivery.', daysAgo: 20, creator: 2, voters: [0, 1, 4, 5] },
  { area: 'annaNagar', dLat: mLat(130), dLng: mLng(160), category: 'Grocery', title: 'Neighborhood supermarket off 2nd Avenue', desc: 'Walkable daily staples store for apartment blocks.', daysAgo: 10, creator: 7, voters: [2, 3, 6] },
  { area: 'annaNagar', dLat: mLat(-180), dLng: mLng(70), category: 'Grocery', title: 'Zero-waste refill grocery shop', desc: 'Bulk rice, millets, and pulses without plastic.', daysAgo: 4, creator: 5, voters: [1, 2, 7] },

  // --- Hot cluster 5: Laundry in Guindy (3 pins within 350 m) ---
  { area: 'guindy', dLat: 0, dLng: 0, category: 'Laundry', title: 'Express wash & iron near Guindy Metro', desc: 'Same-day office shirt ironing and dry cleaning.', daysAgo: 25, creator: 6, voters: [0, 3, 4, 7] },
  { area: 'guindy', dLat: mLat(150), dLng: mLng(-90), category: 'Laundry', title: 'Self-service laundromat for PG hostels', desc: 'Coin-operated washers near Ekkatuthangal border.', daysAgo: 12, creator: 3, voters: [1, 6, 7] },
  { area: 'guindy', dLat: mLat(-90), dLng: mLng(130), category: 'Laundry', title: 'Saree dry clean & steam press', desc: 'Quick doorstep pickup for families.', daysAgo: 1, creator: 4, voters: [2, 6] },

  // --- Hot cluster 6: Tea/Coffee Shop in Mylapore (2 pins within 300 m) ---
  { area: 'mylapore', dLat: 0, dLng: 0, category: 'Tea/Coffee Shop', title: 'Traditional brass davara coffee near Tank', desc: 'Quiet morning coffee hangout for walkers.', daysAgo: 19, creator: 4, voters: [0, 1, 5] },
  { area: 'mylapore', dLat: mLat(190), dLng: mLng(-60), category: 'Tea/Coffee Shop', title: 'Cold brew & tea bar near Luz Corner', desc: 'Youth-friendly cafe with Wi-Fi and seating.', daysAgo: 6, creator: 5, voters: [2, 4, 7] },

  // --- Restaurant pins ---
  { area: 'nungambakkam', dLat: 0, dLng: 0, category: 'Restaurant', title: 'Budget South Indian meals spot', desc: 'Healthy home-style lunch for college & office crowd.', daysAgo: 27, creator: 7, voters: [0, 2, 3, 6] },
  { area: 'nungambakkam', dLat: mLat(170), dLng: mLng(120), category: 'Restaurant', title: 'Late-night vegetarian diner', desc: 'Tiffin options open past 11 PM.', daysAgo: 13, creator: 0, voters: [1, 7] },
  { area: 'thiruvanmiyur', dLat: 0, dLng: 0, category: 'Restaurant', title: 'Millet & healthy bowl kitchen', desc: 'Nutritious dinner bowls near RTO beach road.', daysAgo: 15, creator: 5, voters: [1, 3, 4] },
  { area: 'egmore', dLat: 0, dLng: 0, category: 'Restaurant', title: 'Clean family restaurant near station', desc: 'Affordable hygienic meals for travelers.', daysAgo: 21, creator: 2, voters: [0, 4, 6] },
  { area: 'velachery', dLat: mLat(450), dLng: mLng(500), category: 'Restaurant', title: 'North Indian dhaba near MRTS', desc: 'Good tandoori and roti options near station.', daysAgo: 8, creator: 3, voters: [2, 7] },

  // --- ATM pins ---
  { area: 'besantNagar', dLat: 0, dLng: 0, category: 'ATM', title: '24/7 multi-bank ATM near Elliot Beach', desc: 'Existing ATM is often out of cash on weekends.', daysAgo: 23, creator: 5, voters: [0, 1, 2, 4] },
  { area: 'besantNagar', dLat: mLat(220), dLng: mLng(-130), category: 'ATM', title: 'Cash deposit machine near 4th Main', desc: 'Shopkeepers need CDM access after bank hours.', daysAgo: 7, creator: 1, voters: [5, 6] },
  { area: 'thiruvanmiyur', dLat: mLat(180), dLng: mLng(140), category: 'ATM', title: 'ATM inside East Coast residential block', desc: 'Nearest working ATM is over 1 km away.', daysAgo: 16, creator: 4, voters: [1, 3] },
  { area: 'egmore', dLat: mLat(-200), dLng: mLng(190), category: 'ATM', title: 'Reliable ATM near Museum Road', desc: 'Needed for visitors and auto commuters.', daysAgo: 10, creator: 6, voters: [0, 2] },

  // --- Stationery pins ---
  { area: 'annaNagar', dLat: mLat(420), dLng: mLng(-300), category: 'Stationery', title: 'Print & binding shop near schools', desc: 'A3 printing, spiral binding & art supplies.', daysAgo: 17, creator: 2, voters: [0, 3, 7] },
  { area: 'adyar', dLat: mLat(-350), dLng: mLng(-280), category: 'Stationery', title: 'Art supplies & craft stationery store', desc: 'Students need quality sketchbooks and markers.', daysAgo: 11, creator: 1, voters: [4, 5] },
  { area: 'mylapore', dLat: mLat(-240), dLng: mLng(180), category: 'Stationery', title: 'Xerox & courier corner near Kutchery Rd', desc: 'Quick document scanning and postal supplies.', daysAgo: 5, creator: 4, voters: [0, 5] },
  { area: 'guindy', dLat: mLat(310), dLng: mLng(260), category: 'Stationery', title: 'Office stationery wholesaler near Estate', desc: 'Bulk printer paper, folders, and markers.', daysAgo: 3, creator: 6, voters: [2, 3] },

  // --- Salon pins ---
  { area: 'nungambakkam', dLat: mLat(-290), dLng: mLng(210), category: 'Salon', title: 'Affordable unisex haircut salon', desc: 'Transparent pricing without upselling.', daysAgo: 20, creator: 7, voters: [1, 2, 5] },
  { area: 'besantNagar', dLat: mLat(-210), dLng: mLng(-180), category: 'Salon', title: 'Quick grooming barbershop near bus stand', desc: 'Walk-in trims with short wait times.', daysAgo: 14, creator: 5, voters: [0, 6] },
  { area: 'velachery', dLat: mLat(-360), dLng: mLng(340), category: 'Salon', title: 'Kids haircut specialist salon', desc: 'Friendly staff and play area for toddlers.', daysAgo: 6, creator: 3, voters: [1, 4] },
  { area: 'tNagar', dLat: mLat(520), dLng: mLng(-420), category: 'Salon', title: 'Express bridal & threading studio', desc: 'Clean hygienic parlor near GN Chetty Rd.', daysAgo: 1, creator: 0, voters: [1, 7] },

  // --- Pharmacy (other neighborhoods) ---
  { area: 'egmore', dLat: mLat(160), dLng: mLng(-170), category: 'Pharmacy', title: 'Medical shop near Children Hospital', desc: 'Needs late-night stock of pediatric syrups.', daysAgo: 19, creator: 0, voters: [1, 2, 4, 6] },
  { area: 'thiruvanmiyur', dLat: mLat(-190), dLng: mLng(-160), category: 'Pharmacy', title: 'Home-delivery pharmacy in Valmiki Nagar', desc: 'Monthly chronic meds delivery for elders.', daysAgo: 9, creator: 1, voters: [4, 5] },

  // --- Grocery (other neighborhoods) ---
  { area: 'mylapore', dLat: mLat(380), dLng: mLng(-290), category: 'Grocery', title: 'Early morning milk & dairy parlor', desc: 'Open by 5:30 AM for fresh milk & curd.', daysAgo: 15, creator: 4, voters: [0, 5, 6] },
  { area: 'thiruvanmiyur', dLat: mLat(270), dLng: mLng(-210), category: 'Grocery', title: 'Midnight convenience grocery near OMR gate', desc: 'Essentials open till 1 AM for commuters.', daysAgo: 4, creator: 3, voters: [1, 6, 7] },
  { area: 'egmore', dLat: mLat(-110), dLng: mLng(-240), category: 'Grocery', title: 'Fruit & juice corner near Pantheon Rd', desc: 'Affordable seasonal fruits and tender coconut.', daysAgo: 8, creator: 2, voters: [0, 7] },

  // --- Gym (other neighborhoods) ---
  { area: 'annaNagar', dLat: mLat(-340), dLng: mLng(-350), category: 'Gym', title: '24-hour gym near Thirumangalam Metro', desc: 'Flexible hours for early morning runners.', daysAgo: 28, creator: 2, voters: [0, 6, 7] },
  { area: 'besantNagar', dLat: mLat(140), dLng: mLng(210), category: 'Gym', title: 'Calisthenics & Pilates studio near beach', desc: 'Natural light studio for mobility workouts.', daysAgo: 10, creator: 5, voters: [1, 7] },

  // --- Laundry (other neighborhoods) ---
  { area: 'nungambakkam', dLat: mLat(320), dLng: mLng(-220), category: 'Laundry', title: 'Eco-friendly dry cleaner off Khader Nawaz', desc: 'Non-toxic garment care with pickup.', daysAgo: 12, creator: 7, voters: [1, 2] },
  { area: 'tNagar', dLat: mLat(-440), dLng: mLng(360), category: 'Laundry', title: 'Quick shoe & bag cleaning service', desc: 'Sneaker wash and leather repair shop.', daysAgo: 7, creator: 0, voters: [3, 6] },

  // --- Other category ---
  { area: 'tNagar', dLat: mLat(310), dLng: mLng(420), category: 'Other', title: 'Co-working study room with AC & power', desc: 'Quiet hourly desks for CA/UPSC aspirants.', daysAgo: 18, creator: 0, voters: [2, 3, 4, 7] },
  { area: 'adyar', dLat: mLat(410), dLng: mLng(290), category: 'Other', title: 'Bicycle repair & EV charging bay', desc: 'Quick puncture fix & e-scooter plug point.', daysAgo: 13, creator: 1, voters: [0, 5, 6] },
  { area: 'velachery', dLat: mLat(-210), dLng: mLng(280), category: 'Other', title: 'Pet grooming & vet clinic', desc: 'Emergency pet care open on Sundays.', daysAgo: 9, creator: 3, voters: [1, 5] },
  { area: 'annaNagar', dLat: mLat(190), dLng: mLng(390), category: 'Other', title: 'Phone & laptop quick repair kiosk', desc: 'Screen replacement with transparent warranty.', daysAgo: 5, creator: 2, voters: [4, 6] },
  { area: 'mylapore', dLat: mLat(-310), dLng: mLng(-180), category: 'Other', title: 'Tailoring & alteration boutique', desc: 'Fast blouse & pant alterations near market.', daysAgo: 2, creator: 4, voters: [1, 5] },

  // --- Sample Planned / Fulfilled pins so people & businesses see statuses ---
  { area: 'tNagar', dLat: mLat(250), dLng: mLng(-260), category: 'Tea/Coffee Shop', title: 'Corner chai hub near Venkatanarayana Rd', desc: 'Popular request already claimed by a business.', daysAgo: 21, creator: 0, voters: [1, 2, 3], status: 'Planned', statusNote: 'Planning to open next month near the corner arcade!' },
  { area: 'adyar', dLat: mLat(-220), dLng: mLng(240), category: 'Laundry', title: 'Steam press kiosk near Shastri Nagar', desc: 'Already fulfilled by a local laundry chain.', daysAgo: 29, creator: 1, voters: [0, 4, 5], status: 'Fulfilled', statusNote: 'Opened on 2nd Cross Street with pickup service.' },
];

async function seed() {
  if (!config.databaseUrl) {
    console.error('ERROR: DATABASE_URL is not set. Copy .env.example to .env and add your Supabase PostgreSQL URL.');
    process.exit(1);
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    console.log(`Seeding around center (${cLat}, ${cLng}) [default: Chennai, Tamil Nadu]...`);
    const passwordHash = await bcrypt.hash('password123', 10);

    const userIds = [];
    for (const u of USERS) {
      const res = await client.query(
        `INSERT INTO users (name, email, password_hash, role, default_area, default_lat, default_lng)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
         RETURNING id`,
        [u.name, u.email, passwordHash, u.role, u.area, cLat, cLng]
      );
      userIds.push(res.rows[0].id);
    }

    const businessUserId = userIds[8];

    // Check if pins already exist to avoid duplicate seeding
    const existingCount = await client.query('SELECT COUNT(*)::int AS count FROM pins');
    if (existingCount.rows[0].count > 0) {
      console.log(`Database already has ${existingCount.rows[0].count} pins. Skipping pin insert to keep seed idempotent.`);
      await client.query('COMMIT');
      console.log('Seed finished. Demo logins (password: password123):');
      console.log('  People:   karthik@example.com, priya@example.com');
      console.log('  Business: owner@example.com');
      return;
    }

    for (const p of SEED_PINS) {
      const area = AREAS[p.area];
      const { lat, lng } = atOffset(area.lat + p.dLat, area.lng + p.dLng);
      const creatorId = userIds[p.creator];
      const createdAt = new Date(Date.now() - p.daysAgo * 24 * 60 * 60 * 1000);
      const status = p.status || 'Open';
      const statusUpdatedBy = status !== 'Open' ? businessUserId : null;
      const statusUpdatedAt = status !== 'Open' ? new Date(createdAt.getTime() + 48 * 60 * 60 * 1000) : null;

      const pinRes = await client.query(
        `INSERT INTO pins
          (title, category, description, lat, lng, area_name, creator_id, status, status_note, status_updated_by, status_updated_at, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $12)
         RETURNING id`,
        [
          p.title,
          p.category,
          p.desc,
          lat,
          lng,
          area.name,
          creatorId,
          status,
          p.statusNote || null,
          statusUpdatedBy,
          statusUpdatedAt,
          createdAt,
        ]
      );
      const pinId = pinRes.rows[0].id;

      // Insert upvotes staggered over days after creation (never creator)
      for (let i = 0; i < p.voters.length; i++) {
        const voterIdx = p.voters[i];
        if (voterIdx === p.creator) continue;
        const voteAgeDays = Math.max(0, p.daysAgo - Math.min(p.daysAgo, i + 1));
        const voteCreatedAt = new Date(Date.now() - voteAgeDays * 24 * 60 * 60 * 1000);
        await client.query(
          `INSERT INTO votes (user_id, pin_id, created_at)
           VALUES ($1, $2, $3)
           ON CONFLICT (user_id, pin_id) DO NOTHING`,
          [userIds[voterIdx], pinId, voteCreatedAt]
        );
      }
    }

    // Seed 2 watchlist items for demo business owner
    const tn = atOffset(AREAS.tNagar.lat, AREAS.tNagar.lng);
    const ad = atOffset(AREAS.adyar.lat, AREAS.adyar.lng);
    await client.query(
      `INSERT INTO watchlist (business_user_id, label, category, lat, lng, area_name, radius_m, demand_score_snapshot)
       VALUES
         ($1, 'T. Nagar Tea/Coffee Hotspot', 'Tea/Coffee Shop', $2, $3, 'T. Nagar, Chennai', 500, 8),
         ($1, 'Adyar 24h Pharmacy Zone', 'Pharmacy', $4, $5, 'Adyar, Chennai', 500, 7)`,
      [businessUserId, tn.lat, tn.lng, ad.lat, ad.lng]
    );

    await client.query('COMMIT');
    console.log(`Seeded ${USERS.length} users, ${SEED_PINS.length} pins, votes, and 2 watchlist items.`);
    console.log('Demo accounts (password for all: password123):');
    console.log('  People:   karthik@example.com, priya@example.com, arun@example.com');
    console.log('  Business: owner@example.com, brew@example.com');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Seed failed:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
