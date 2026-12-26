import { haversineMeters } from '../utils/geo.js';

/**
 * Lightweight in-memory database implementing the exact query patterns used by
 * the Express routes, allowing deterministic automated tests without touching
 * a live Supabase PostgreSQL instance.
 */
export function createMockDb() {
  const users = new Map();
  const pins = new Map();
  const votes = new Map(); // key: `${user_id}:${pin_id}`
  const watchlist = new Map();
  const reports = new Map(); // key: `${pin_id}:${reporter_id}`

  let idSeq = 1;
  const makeUuid = () => {
    const hex = (idSeq++).toString(16).padStart(12, '0');
    return `00000000-0000-4000-8000-${hex}`;
  };

  function enrichPin(p, viewerId = null) {
    const pinVotes = [...votes.values()].filter((v) => v.pin_id === p.id);
    const uniqueVoters = new Set(pinVotes.map((v) => v.user_id));
    const supporters = new Set([p.creator_id, ...uniqueVoters]);
    return {
      ...p,
      upvote_count: uniqueVoters.size,
      supporter_count: supporters.size,
      has_upvoted: viewerId ? uniqueVoters.has(viewerId) : false,
      voters: pinVotes.map((v) => ({ user_id: v.user_id, created_at: v.created_at })),
    };
  }

  async function query(sql, params = []) {
    const s = sql.replace(/\s+/g, ' ').trim();

    if (s === 'SELECT 1') return { rows: [{ '?column?': 1 }] };

    // USERS
    if (s.startsWith('SELECT id FROM users WHERE email = $1')) {
      const found = [...users.values()].filter((u) => u.email === params[0]);
      return { rows: found.map((u) => ({ id: u.id })) };
    }
    if (s.startsWith('INSERT INTO users')) {
      const [name, email, password_hash, role, default_area, default_lat, default_lng] = params;
      if ([...users.values()].some((u) => u.email === email)) {
        const err = new Error('duplicate key');
        err.code = '23505';
        throw err;
      }
      const user = {
        id: makeUuid(),
        name,
        email,
        password_hash,
        role,
        default_area,
        default_lat,
        default_lng,
        created_at: new Date().toISOString(),
      };
      users.set(user.id, user);
      return { rows: [user] };
    }
    if (s.includes('FROM users WHERE email = $1')) {
      const u = [...users.values()].find((x) => x.email === params[0]);
      return { rows: u ? [u] : [] };
    }
    if (s.includes('FROM users WHERE id = $1')) {
      const u = users.get(params[0]);
      return { rows: u ? [u] : [] };
    }

    // PINS daily count
    if (s.includes('SELECT COUNT(*)::int AS count FROM pins WHERE creator_id = $1')) {
      const startOfDay = new Date();
      startOfDay.setUTCHours(0, 0, 0, 0);
      const count = [...pins.values()].filter(
        (p) => p.creator_id === params[0] && new Date(p.created_at) >= startOfDay
      ).length;
      return { rows: [{ count }] };
    }

    // INSERT pin
    if (s.startsWith('INSERT INTO pins')) {
      const [title, category, description, lat, lng, area_name, creator_id] = params;
      const now = new Date().toISOString();
      const pin = {
        id: makeUuid(),
        title,
        category,
        description,
        lat,
        lng,
        area_name,
        creator_id,
        status: 'Open',
        status_note: null,
        status_updated_by: null,
        status_updated_at: null,
        created_at: now,
        updated_at: now,
      };
      pins.set(pin.id, pin);
      return { rows: [pin] };
    }

    // SELECT pin creator for vote/report/delete
    if (s.startsWith('SELECT id, creator_id') && s.includes('FROM pins WHERE id = $1')) {
      const p = pins.get(params[0]);
      return { rows: p ? [p] : [] };
    }
    if (s === 'SELECT id FROM pins WHERE id = $1') {
      const p = pins.get(params[0]);
      return { rows: p ? [{ id: p.id }] : [] };
    }
    if (s === 'SELECT * FROM pins WHERE id = $1') {
      const p = pins.get(params[0]);
      return { rows: p ? [p] : [] };
    }

    // Single pin detail or refreshed pin
    if (s.includes('FROM pins p LEFT JOIN votes v ON v.pin_id = p.id WHERE p.id = $1')) {
      const p = pins.get(params[0]);
      if (!p) return { rows: [] };
      const viewerId = params[1] || null;
      return { rows: [enrichPin(p, viewerId)] };
    }

    // Votes counts query
    if (s.includes('SELECT p.creator_id') && s.includes('WHERE p.id = $1')) {
      const p = pins.get(params[0]);
      if (!p) return { rows: [] };
      const e = enrichPin(p);
      return { rows: [{ creator_id: p.creator_id, upvote_count: e.upvote_count, supporter_count: e.supporter_count }] };
    }

    // Nearby duplicate check
    if (s.includes('WHERE p.category = $2') && s.includes("p.status = 'Open'")) {
      const [viewerId, category, south, north, west, east] = params;
      const rows = [...pins.values()]
        .filter(
          (p) =>
            p.category === category &&
            p.status === 'Open' &&
            p.lat >= south &&
            p.lat <= north &&
            p.lng >= west &&
            p.lng <= east
        )
        .map((p) => enrichPin(p, viewerId));
      return { rows };
    }

    // Mine pins
    if (s.includes('WHERE p.creator_id = $1')) {
      const rows = [...pins.values()]
        .filter((p) => p.creator_id === params[0])
        .map((p) => enrichPin(p, params[0]));
      return { rows };
    }

    // Upvoted pins
    if (s.includes('FROM votes uv INNER JOIN pins p ON p.id = uv.pin_id')) {
      const rows = [...votes.values()]
        .filter((v) => v.user_id === params[0])
        .map((v) => {
          const p = pins.get(v.pin_id);
          return p ? { ...enrichPin(p, params[0]), upvoted_at: v.created_at } : null;
        })
        .filter(Boolean);
      return { rows };
    }

    // Hotspots open pins with voters JSON
    if (s.includes("JSON_BUILD_OBJECT('user_id', v.user_id")) {
      const rows = [...pins.values()]
        .filter((p) => p.status === 'Open')
        .map((p) => enrichPin(p));
      return { rows };
    }

    // General list pins
    if (s.includes('FROM pins p LEFT JOIN votes v ON v.pin_id = p.id')) {
      const viewerId = params[params.length - 1] || null;
      const rows = [...pins.values()].map((p) => enrichPin(p, viewerId));
      return { rows };
    }

    // UPDATE pin status
    if (s.startsWith('UPDATE pins SET status = $1')) {
      const [status, status_note, status_updated_by, id] = params;
      const p = pins.get(id);
      if (p) {
        p.status = status;
        p.status_note = status_note;
        p.status_updated_by = status_updated_by;
        p.status_updated_at = new Date().toISOString();
        p.updated_at = new Date().toISOString();
      }
      return { rows: p ? [p] : [] };
    }

    // UPDATE pin fields
    if (s.startsWith('UPDATE pins SET ') && s.includes('WHERE id = $')) {
      const id = params[params.length - 1];
      const p = pins.get(id);
      if (p) {
        const setPart = s.slice('UPDATE pins SET '.length, s.indexOf(' WHERE id ='));
        const assignments = setPart.split(',').map((x) => x.trim());
        assignments.forEach((a) => {
          const match = a.match(/^(\w+) = \$(\d+)$/);
          if (match) {
            p[match[1]] = params[Number(match[2]) - 1];
          }
        });
        p.updated_at = new Date().toISOString();
      }
      return { rows: p ? [p] : [] };
    }

    // DELETE pin
    if (s.startsWith('DELETE FROM pins WHERE id = $1')) {
      pins.delete(params[0]);
      return { rows: [] };
    }

    // VOTES
    if (s.startsWith('SELECT id FROM votes WHERE user_id = $1 AND pin_id = $2')) {
      const key = `${params[0]}:${params[1]}`;
      return { rows: votes.has(key) ? [{ id: votes.get(key).id }] : [] };
    }
    if (s.startsWith('INSERT INTO votes')) {
      const [user_id, pin_id] = params;
      const key = `${user_id}:${pin_id}`;
      if (votes.has(key)) {
        const err = new Error('unique violation');
        err.code = '23505';
        throw err;
      }
      votes.set(key, { id: makeUuid(), user_id, pin_id, created_at: new Date().toISOString() });
      return { rows: [] };
    }
    if (s.startsWith('DELETE FROM votes WHERE user_id = $1 AND pin_id = $2')) {
      votes.delete(`${params[0]}:${params[1]}`);
      return { rows: [] };
    }

    // WATCHLIST
    if (s.includes('FROM watchlist WHERE business_user_id = $1')) {
      return { rows: [...watchlist.values()].filter((w) => w.business_user_id === params[0]) };
    }
    if (s.startsWith('INSERT INTO watchlist')) {
      const [business_user_id, label, category, lat, lng, area_name, radius_m, demand_score_snapshot] = params;
      const item = {
        id: makeUuid(),
        business_user_id,
        label,
        category,
        lat,
        lng,
        area_name,
        radius_m,
        demand_score_snapshot,
        created_at: new Date().toISOString(),
      };
      watchlist.set(item.id, item);
      return { rows: [item] };
    }
    if (s.startsWith('SELECT id, business_user_id FROM watchlist WHERE id = $1')) {
      const item = watchlist.get(params[0]);
      return { rows: item ? [item] : [] };
    }
    if (s.startsWith('DELETE FROM watchlist WHERE id = $1')) {
      watchlist.delete(params[0]);
      return { rows: [] };
    }

    // REPORTS
    if (s.startsWith('INSERT INTO reports')) {
      const [pin_id, reporter_id, reason, details] = params;
      const key = `${pin_id}:${reporter_id}`;
      if (reports.has(key)) {
        const err = new Error('duplicate report');
        err.code = '23505';
        throw err;
      }
      reports.set(key, { id: makeUuid(), pin_id, reporter_id, reason, details, created_at: new Date().toISOString() });
      return { rows: [] };
    }

    throw new Error(`Unhandled mock SQL query: ${s}`);
  }

  return { query, store: { users, pins, votes, watchlist, reports } };
}

export async function startTestServer(app) {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  async function request(path, { method = 'GET', body, cookie } = {}) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (cookie) headers['Cookie'] = cookie;
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const setCookie = res.headers.get('set-cookie');
    const json = await res.json().catch(() => ({}));
    return {
      status: res.status,
      data: json,
      cookie: setCookie ? setCookie.split(';')[0] : null,
    };
  }

  return {
    request,
    close: () => new Promise((resolve) => server.close(resolve)),
    haversineMeters,
  };
}
