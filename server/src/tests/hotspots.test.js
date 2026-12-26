import test from 'node:test';
import assert from 'node:assert/strict';
import { computeHotspots } from '../utils/hotspots.js';

const NOW = new Date('2026-12-26T12:00:00Z');

test('hotspot clustering groups same-category pins within 500 m and never double-counts supporters', () => {
  const pins = [
    // Two Tea/Coffee Shop pins ~150 m apart
    {
      id: 'pin-1',
      title: 'Tea spot A',
      category: 'Tea/Coffee Shop',
      lat: 13.0418,
      lng: 80.2341,
      area_name: 'T. Nagar, Chennai',
      creator_id: 'user-1',
      status: 'Open',
      created_at: '2026-12-20T10:00:00Z',
      voters: [
        { user_id: 'user-2', created_at: '2026-12-21T10:00:00Z' },
        { user_id: 'user-3', created_at: '2026-12-22T10:00:00Z' },
      ],
    },
    {
      id: 'pin-2',
      title: 'Coffee kiosk B',
      category: 'Tea/Coffee Shop',
      lat: 13.0429,
      lng: 80.2345, // ~130 m north
      area_name: 'T. Nagar, Chennai',
      creator_id: 'user-2', // ALSO voted on pin-1 -> must NOT be double-counted!
      status: 'Open',
      created_at: '2026-12-23T10:00:00Z',
      voters: [
        { user_id: 'user-1', created_at: '2026-12-24T10:00:00Z' }, // creator of pin-1 -> NOT double-counted!
        { user_id: 'user-4', created_at: '2026-12-25T10:00:00Z' }, // new unique supporter
      ],
    },
    // Different category at same spot -> separate hotspot
    {
      id: 'pin-3',
      title: 'Pharmacy at same spot',
      category: 'Pharmacy',
      lat: 13.0418,
      lng: 80.2341,
      area_name: 'T. Nagar, Chennai',
      creator_id: 'user-1',
      status: 'Open',
      created_at: '2026-12-20T10:00:00Z',
      voters: [{ user_id: 'user-5', created_at: '2026-12-22T10:00:00Z' }],
    },
    // Same category but > 500 m away -> separate hotspot
    {
      id: 'pin-4',
      title: 'Far tea shop',
      category: 'Tea/Coffee Shop',
      lat: 13.0518, // ~1.1 km north
      lng: 80.2341,
      area_name: 'Nungambakkam, Chennai',
      creator_id: 'user-6',
      status: 'Open',
      created_at: '2026-12-21T10:00:00Z',
      voters: [],
    },
    // Planned pin -> excluded from Open hotspots
    {
      id: 'pin-5',
      title: 'Already planned tea shop',
      category: 'Tea/Coffee Shop',
      lat: 13.0419,
      lng: 80.2342,
      area_name: 'T. Nagar, Chennai',
      creator_id: 'user-7',
      status: 'Planned',
      created_at: '2026-12-19T10:00:00Z',
      voters: [],
    },
  ];

  const hotspots = computeHotspots(pins, { radiusMeters: 500, minSupporters: 1, now: NOW });

  // Expect 3 hotspots: T. Nagar Tea (4 unique), T. Nagar Pharmacy (2), Nungambakkam Tea (1)
  assert.equal(hotspots.length, 3);

  const top = hotspots[0];
  assert.equal(top.rank, 1);
  assert.equal(top.category, 'Tea/Coffee Shop');
  assert.equal(top.pinCount, 2);
  // Unique supporters: {user-1, user-2, user-3, user-4} = 4 (NOT 6!)
  assert.equal(top.demandScore, 4);

  // Verify privacy: no creator_id or voter IDs leak out
  assert.equal(top.creator_id, undefined);
  assert.equal(top.pins[0].creator_id, undefined);
  assert.equal(top.pins[0].voters, undefined);

  // Verify 30-day trend has 30 points and ends at demandScore = 4
  assert.equal(top.trend30d.length, 30);
  assert.equal(top.trend30d[29].cumulativeSupporters, 4);

  // Verify minSupporters filter
  const filtered = computeHotspots(pins, { radiusMeters: 500, minSupporters: 3, now: NOW });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].demandScore, 4);
});
