import { haversineMeters } from './geo.js';
import { config } from '../config.js';

/**
 * Formats a Date or ISO string into YYYY-MM-DD (UTC).
 */
function toDayKey(dateInput) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  return d.toISOString().slice(0, 10);
}

/**
 * Builds a 30-day trend series for a hotspot cluster:
 * each entry has:
 * - date: YYYY-MM-DD
 * - dailyNew: new unique supporters appearing on that day
 * - cumulativeSupporters: total unique supporters known up to that day
 */
export function buildTrend30d(clusterPins, now = new Date()) {
  // Track the earliest date each unique supporter engaged in this hotspot
  const earliestBySupporter = new Map();

  for (const pin of clusterPins) {
    const pinDay = new Date(pin.created_at).getTime();
    const prevCreator = earliestBySupporter.get(pin.creator_id);
    if (prevCreator === undefined || pinDay < prevCreator) {
      earliestBySupporter.set(pin.creator_id, pinDay);
    }

    const voters = Array.isArray(pin.voters) ? pin.voters : [];
    for (const v of voters) {
      const uid = typeof v === 'string' ? v : v.user_id;
      const vTime = typeof v === 'string' ? pinDay : new Date(v.created_at || pin.created_at).getTime();
      const prev = earliestBySupporter.get(uid);
      if (prev === undefined || vTime < prev) {
        earliestBySupporter.set(uid, vTime);
      }
    }
  }

  // Build 30 UTC day keys ending on `now`
  const days = [];
  const endUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  for (let i = 29; i >= 0; i--) {
    const dayDate = new Date(endUtc - i * 86400000);
    days.push(toDayKey(dayDate));
  }

  const startDayKey = days[0];
  let cumulative = 0;
  const dailyCounts = new Map(days.map((d) => [d, 0]));

  for (const ts of earliestBySupporter.values()) {
    const dayKey = toDayKey(new Date(ts));
    if (dayKey < startDayKey) {
      cumulative += 1;
    } else if (dailyCounts.has(dayKey)) {
      dailyCounts.set(dayKey, dailyCounts.get(dayKey) + 1);
    }
  }

  return days.map((date) => {
    const dailyNew = dailyCounts.get(date) || 0;
    cumulative += dailyNew;
    return {
      date,
      label: date.slice(5), // MM-DD
      dailyNew,
      cumulativeSupporters: cumulative,
    };
  });
}

/**
 * Groups open pins of the SAME category within `radiusMeters` (default 500 m) into hotspots.
 * Demand score = number of UNIQUE supporters across all pins in the group
 * (creator + unique upvoters), so one person is NEVER counted twice.
 *
 * Output strictly strips all creator/voter IDs and personal information for Business privacy.
 */
export function computeHotspots(
  pins,
  { radiusMeters = config.hotspotRadiusMeters, minSupporters = 1, now = new Date() } = {}
) {
  const openPins = pins.filter((p) => (p.status || 'Open') === 'Open');

  // Partition by category
  const byCategory = new Map();
  for (const pin of openPins) {
    if (!byCategory.has(pin.category)) {
      byCategory.set(pin.category, []);
    }
    byCategory.get(pin.category).push(pin);
  }

  const hotspots = [];

  for (const [category, catPins] of byCategory.entries()) {
    // Compute unique supporter set per pin for deterministic sorting
    const enriched = catPins.map((pin) => {
      const supporterIds = new Set();
      if (pin.creator_id) supporterIds.add(pin.creator_id);
      const voters = Array.isArray(pin.voters) ? pin.voters : [];
      for (const v of voters) {
        const uid = typeof v === 'string' ? v : v.user_id;
        if (uid) supporterIds.add(uid);
      }
      return { pin, supporterCount: supporterIds.size };
    });

    // Highest demand pins become seeds first; tie-break by oldest created_at then id
    enriched.sort((a, b) => {
      if (b.supporterCount !== a.supporterCount) return b.supporterCount - a.supporterCount;
      const tDiff = new Date(a.pin.created_at).getTime() - new Date(b.pin.created_at).getTime();
      if (tDiff !== 0) return tDiff;
      return String(a.pin.id).localeCompare(String(b.pin.id));
    });

    const assigned = new Set();

    for (const seed of enriched) {
      if (assigned.has(seed.pin.id)) continue;

      const cluster = [seed.pin];
      assigned.add(seed.pin.id);

      for (const candidate of enriched) {
        if (assigned.has(candidate.pin.id)) continue;
        const dist = haversineMeters(
          Number(seed.pin.lat),
          Number(seed.pin.lng),
          Number(candidate.pin.lat),
          Number(candidate.pin.lng)
        );
        if (dist <= radiusMeters) {
          cluster.push(candidate.pin);
          assigned.add(candidate.pin.id);
        }
      }

      // Unique supporters across ALL pins in this hotspot cluster
      const uniqueSupporters = new Set();
      let latSum = 0;
      let lngSum = 0;
      const areaCounts = new Map();

      for (const p of cluster) {
        if (p.creator_id) uniqueSupporters.add(p.creator_id);
        const voters = Array.isArray(p.voters) ? p.voters : [];
        for (const v of voters) {
          const uid = typeof v === 'string' ? v : v.user_id;
          if (uid) uniqueSupporters.add(uid);
        }
        latSum += Number(p.lat);
        lngSum += Number(p.lng);
        const area = p.area_name || 'Unknown area';
        areaCounts.set(area, (areaCounts.get(area) || 0) + 1);
      }

      const demandScore = uniqueSupporters.size;
      if (demandScore < minSupporters) continue;

      // Pick most common area name in cluster
      let topArea = seed.pin.area_name || 'Unknown area';
      let topAreaCount = 0;
      for (const [area, count] of areaCounts.entries()) {
        if (count > topAreaCount) {
          topArea = area;
          topAreaCount = count;
        }
      }

      const centroidLat = Number((latSum / cluster.length).toFixed(6));
      const centroidLng = Number((lngSum / cluster.length).toFixed(6));

      // Stable privacy-safe hotspot ID derived from seed pin
      const hotspotId = `hs_${seed.pin.id}`;

      hotspots.push({
        id: hotspotId,
        category,
        areaName: topArea,
        lat: centroidLat,
        lng: centroidLng,
        radiusMeters,
        pinCount: cluster.length,
        demandScore,
        trend30d: buildTrend30d(cluster, now),
        latestPinAt: cluster
          .map((p) => new Date(p.created_at).getTime())
          .reduce((max, t) => (t > max ? t : max), 0),
        pins: cluster.map((p) => {
          const pSet = new Set();
          if (p.creator_id) pSet.add(p.creator_id);
          for (const v of Array.isArray(p.voters) ? p.voters : []) {
            const uid = typeof v === 'string' ? v : v.user_id;
            if (uid) pSet.add(uid);
          }
          return {
            id: p.id,
            title: p.title,
            category: p.category,
            description: p.description || null,
            lat: Number(p.lat),
            lng: Number(p.lng),
            areaName: p.area_name,
            status: p.status || 'Open',
            supporterCount: pSet.size,
            createdAt: p.created_at,
          };
        }),
      });
    }
  }

  hotspots.sort((a, b) => {
    if (b.demandScore !== a.demandScore) return b.demandScore - a.demandScore;
    if (b.pinCount !== a.pinCount) return b.pinCount - a.pinCount;
    return b.latestPinAt - a.latestPinAt;
  });

  return hotspots.map((h, idx) => ({
    ...h,
    rank: idx + 1,
    latestPinAt: new Date(h.latestPinAt).toISOString(),
  }));
}
