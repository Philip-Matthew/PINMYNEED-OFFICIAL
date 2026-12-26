import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../app.js';
import { createMockDb, startTestServer } from './testHelpers.js';

test('role permissions, ownership checks, daily limit, and business privacy', async () => {
  const db = createMockDb();
  const app = createApp({ query: db.query });
  const srv = await startTestServer(app);

  try {
    // Sign up People User A
    const userA = await srv.request('/api/auth/signup', {
      method: 'POST',
      body: { name: 'Karthik', email: 'a@test.com', password: 'password123', role: 'people' },
    });
    assert.equal(userA.status, 201);
    assert.equal(userA.data.user.role, 'people');
    assert.ok(userA.cookie);

    // Sign up People User B
    const userB = await srv.request('/api/auth/signup', {
      method: 'POST',
      body: { name: 'Priya', email: 'b@test.com', password: 'password123', role: 'people' },
    });
    assert.equal(userB.status, 201);

    // Sign up Business Owner
    const biz = await srv.request('/api/auth/signup', {
      method: 'POST',
      body: { name: 'Tea Corp', email: 'biz@test.com', password: 'password123', role: 'business' },
    });
    assert.equal(biz.status, 201);

    // Business owner CANNOT create pins
    const bizPinAttempt = await srv.request('/api/pins', {
      method: 'POST',
      cookie: biz.cookie,
      body: {
        title: 'Blocked pin',
        category: 'Tea/Coffee Shop',
        lat: 13.0418,
        lng: 80.2341,
        areaName: 'T. Nagar, Chennai',
      },
    });
    assert.equal(bizPinAttempt.status, 403);

    // People User A CAN create a pin
    const created = await srv.request('/api/pins', {
      method: 'POST',
      cookie: userA.cookie,
      body: {
        title: 'Need filter coffee stall',
        category: 'Tea/Coffee Shop',
        description: 'Open early mornings',
        lat: 13.0418,
        lng: 80.2341,
        areaName: 'T. Nagar, Chennai',
      },
    });
    assert.equal(created.status, 201);
    const pinId = created.data.pin.id;
    assert.equal(created.data.pin.supporterCount, 1);

    // Business owner CANNOT upvote or report
    const bizVote = await srv.request(`/api/pins/${pinId}/vote`, {
      method: 'POST',
      cookie: biz.cookie,
    });
    assert.equal(bizVote.status, 403);

    const bizReport = await srv.request(`/api/pins/${pinId}/report`, {
      method: 'POST',
      cookie: biz.cookie,
      body: { reason: 'Spam' },
    });
    assert.equal(bizReport.status, 403);

    // People User B CANNOT edit or delete User A's pin
    const editOther = await srv.request(`/api/pins/${pinId}`, {
      method: 'PATCH',
      cookie: userB.cookie,
      body: { title: 'Hijacked title' },
    });
    assert.equal(editOther.status, 403);

    const deleteOther = await srv.request(`/api/pins/${pinId}`, {
      method: 'DELETE',
      cookie: userB.cookie,
    });
    assert.equal(deleteOther.status, 403);

    // People user CANNOT access business-only endpoints (hotspots, heatmap, watchlist, status)
    const peopleHotspots = await srv.request('/api/hotspots', { cookie: userA.cookie });
    assert.equal(peopleHotspots.status, 403);

    const peopleHeatmap = await srv.request('/api/hotspots/heatmap', { cookie: userA.cookie });
    assert.equal(peopleHeatmap.status, 403);

    const peopleWatchlist = await srv.request('/api/watchlist', { cookie: userA.cookie });
    assert.equal(peopleWatchlist.status, 403);

    const peopleStatus = await srv.request(`/api/pins/${pinId}/status`, {
      method: 'PATCH',
      cookie: userA.cookie,
      body: { status: 'Planned' },
    });
    assert.equal(peopleStatus.status, 403);

    // Business owner sees pin totals ONLY — NEVER creator identity or contact details
    const bizPins = await srv.request('/api/pins', { cookie: biz.cookie });
    assert.equal(bizPins.status, 200);
    const serialized = bizPins.data.pins[0];
    assert.equal(serialized.creator_id, undefined);
    assert.equal(serialized.creatorId, undefined);
    assert.equal(serialized.email, undefined);
    assert.equal(serialized.creatorName, undefined);
    assert.equal(serialized.supporterCount, 1);

    // Business owner CAN claim an Open pin as Planned
    const claimed = await srv.request(`/api/pins/${pinId}/status`, {
      method: 'PATCH',
      cookie: biz.cookie,
      body: { status: 'Planned', statusNote: 'Opening next quarter' },
    });
    assert.equal(claimed.status, 200);
    assert.equal(claimed.data.pin.status, 'Planned');

    // Daily limit: People User A can create 4 more pins today (5 total), 6th returns 429
    for (let i = 2; i <= 5; i++) {
      const r = await srv.request('/api/pins', {
        method: 'POST',
        cookie: userA.cookie,
        body: {
          title: `Need #${i}`,
          category: 'Pharmacy',
          lat: 13.05 + i * 0.01,
          lng: 80.25,
          areaName: 'Chennai',
        },
      });
      assert.equal(r.status, 201);
    }
    const sixth = await srv.request('/api/pins', {
      method: 'POST',
      cookie: userA.cookie,
      body: {
        title: 'Over limit pin',
        category: 'ATM',
        lat: 13.09,
        lng: 80.26,
        areaName: 'Chennai',
      },
    });
    assert.equal(sixth.status, 429);
  } finally {
    await srv.close();
  }
});
