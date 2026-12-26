import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../app.js';
import { createMockDb, startTestServer } from './testHelpers.js';

test('one-vote-per-user, self-vote block, remove upvote, and end-to-end hotspot visibility', async () => {
  const db = createMockDb();
  const app = createApp({ query: db.query });
  const srv = await startTestServer(app);

  try {
    const user1 = await srv.request('/api/auth/signup', {
      method: 'POST',
      body: { name: 'Resident 1', email: 'r1@test.com', password: 'password123', role: 'people' },
    });
    const user2 = await srv.request('/api/auth/signup', {
      method: 'POST',
      body: { name: 'Resident 2', email: 'r2@test.com', password: 'password123', role: 'people' },
    });
    const owner = await srv.request('/api/auth/signup', {
      method: 'POST',
      body: { name: 'Owner', email: 'o@test.com', password: 'password123', role: 'business' },
    });

    // User 1 pins a Tea/Coffee Shop need
    const createRes = await srv.request('/api/pins', {
      method: 'POST',
      cookie: user1.cookie,
      body: {
        title: 'Morning chai shop',
        category: 'Tea/Coffee Shop',
        lat: 13.0827,
        lng: 80.2707,
        areaName: 'Chennai Central',
      },
    });
    assert.equal(createRes.status, 201);
    const pinId = createRes.data.pin.id;
    assert.equal(createRes.data.pin.supporterCount, 1);

    // Creator cannot upvote their own pin
    const selfVote = await srv.request(`/api/pins/${pinId}/vote`, {
      method: 'POST',
      cookie: user1.cookie,
    });
    assert.equal(selfVote.status, 400);

    // Duplicate check within 200 m finds User 1's open tea shop pin
    const nearby = await srv.request(
      '/api/pins/nearby?lat=13.0832&lng=80.2709&category=Tea%2FCoffee%20Shop',
      { cookie: user2.cookie }
    );
    assert.equal(nearby.status, 200);
    assert.equal(nearby.data.matches.length, 1);
    assert.equal(nearby.data.matches[0].id, pinId);
    assert.ok(nearby.data.matches[0].distanceMeters <= 200);

    // User 2 upvotes -> supporters becomes 2
    const vote1 = await srv.request(`/api/pins/${pinId}/vote`, {
      method: 'POST',
      cookie: user2.cookie,
    });
    assert.equal(vote1.status, 201);
    assert.equal(vote1.data.supporterCount, 2);
    assert.equal(vote1.data.upvoteCount, 1);

    // User 2 tries to vote a second time -> blocked (409), count stays 2
    const voteDup = await srv.request(`/api/pins/${pinId}/vote`, {
      method: 'POST',
      cookie: user2.cookie,
    });
    assert.equal(voteDup.status, 409);
    assert.equal(voteDup.data.supporterCount, 2);

    // Business owner sees Tea/Coffee Shop hotspot with 2 supporters
    const hsRes = await srv.request('/api/hotspots', { cookie: owner.cookie });
    assert.equal(hsRes.status, 200);
    assert.equal(hsRes.data.hotspots.length, 1);
    assert.equal(hsRes.data.hotspots[0].category, 'Tea/Coffee Shop');
    assert.equal(hsRes.data.hotspots[0].demandScore, 2);

    // User 2 removes upvote -> supporters returns to 1
    const unvote = await srv.request(`/api/pins/${pinId}/vote`, {
      method: 'DELETE',
      cookie: user2.cookie,
    });
    assert.equal(unvote.status, 200);
    assert.equal(unvote.data.hasUpvoted, false);
    assert.equal(unvote.data.supporterCount, 1);
  } finally {
    await srv.close();
  }
});
