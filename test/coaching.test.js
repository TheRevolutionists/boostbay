import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { accountHost, coachingState } from '../service/index.js';
import { drills, practiceBlocks, stages } from '../service/curriculum.js';

test('every rank stage has real drills and every day fits its selected practice time', () => {
  assert.deepEqual(stages.map((stage) => stage.id), ['unranked', 'bronze', 'silver', 'gold', 'platinum', 'diamond', 'champion', 'grand-champion', 'gc2', 'gc3', 'ssl', 'pro']);
  for (const stage of stages) {
    assert.equal(stage.drills.length, 3);
    for (const id of stage.drills) assert.ok(drills[id]?.target);
  }
  for (const budget of [15, 25, 40, 60]) {
    const minutes = practiceBlocks(budget);
    assert.equal(minutes.reduce((sum, time) => sum + time, 0), budget);
    assert.ok(minutes.every((time) => time > 0));
  }
});

const plan = { stage: 'diamond', playlist: 'doubles', focus: 'Defense', minutes: 25 };
const state = {
  plan,
  runs: [{ id: 'test-run', drill: 'backboard', stage: 'diamond', minutes: 8, at: '2026-12-19T00:00:00Z' }],
  reviews: [{ id: 'test-review', label: 'Game 1', playlist: 'doubles', issue: 'Rotated through the play', cue: 'Take the inside pads', at: '2026-12-19T00:00:00Z' }],
};
const request = (path, owner, options = {}) => {
  const headers = new Headers(options.headers);
  if (owner) {
    headers.set('oai-authenticated-user-id', owner);
    headers.set('oai-authenticated-user-email', owner + '@example.test');
  }
  return new Request(accountHost + path, { ...options, headers });
};

function database() {
  const rows = new Map();
  return {
    prepare(sql) {
      return {
        bind(...args) {
          return {
            async first() { return rows.get(args[0]) || null; },
            async run() {
              if (sql.startsWith('INSERT OR IGNORE')) {
                const [id, state] = args;
                if (rows.has(id)) return { meta: { changes: 0 } };
                rows.set(id, { state, revision: 1 });
              } else {
                const [state, , id, revision] = args;
                if (rows.get(id)?.revision !== revision) return { meta: { changes: 0 } };
                rows.set(id, { state, revision: revision + 1 });
              }
              return { meta: { changes: 1 } };
            },
          };
        },
      };
    },
  };
}

test('managed sign-in is required and coaching records are private to their account', async () => {
  const env = { DB: database() };
  assert.equal((await worker.fetch(request('/api/coaching'), env)).status, 401);
  const put = (origin, revision) => request('/api/coaching', 'player-a', {
    method: 'PUT', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ state, revision }),
  });
  assert.equal((await worker.fetch(put('https://example.test', 0), env)).status, 403);
  assert.equal((await worker.fetch(put(accountHost, 0), env)).status, 200);
  const response = await worker.fetch(request('/api/coaching', 'player-a'), env);
  assert.deepEqual(await response.json(), { revision: 1, state: coachingState(state) });
  const other = await worker.fetch(request('/api/coaching', 'player-b'), env);
  assert.deepEqual(await other.json(), { revision: 0, state: null });
  assert.equal((await worker.fetch(put(accountHost, 0), env)).status, 409);

  const who = await worker.fetch(request('/api/session', 'player-a'), env);
  assert.deepEqual(await who.json(), { member: { name: 'player-a' } });
});

test('rank lookup reports provider availability without fabricating a rank', async () => {
  const missing = await worker.fetch(request('/api/ranks?username=Player&platform=epic'), {});
  assert.deepEqual(await missing.json(), { status: 'provider-unavailable' });
  const invalid = await worker.fetch(request('/api/ranks?username=Player&platform=bad'), {});
  assert.equal(invalid.status, 400);
});
