import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import api, { accountHost, coachingState, normalizeMatch, publishedPayload } from '../service/index.js';
import { csvExport, csvImport, parseAssistantMatch, parsePractice, performance } from '../src/performance.js';
import { getReplayResult, summarizeReplay } from '../src/replay.js';
import { sandboxEnabled, verifyStripeEvent } from '../service/stripe.js';

test('a rating snapshot and a mixed session preserve unknown individual results', () => {
  const profile = 'player-a';
  const at = '2026-12-02T15:00:00Z';
  const snapshot = normalizeMatch({ id: 'snapshot', kind: 'snapshot', end: 1599, profile, playlist: 'doubles', at });
  const {record, previous} = parseAssistantMatch('I went 8–4 in doubles and finished at 1,620 MMR.', [snapshot], profile, 'A', new Date('2026-12-02T17:00:00Z'));
  assert.equal(previous, 1599);
  assert.equal(record.start, null);
  assert.equal(record.end, 1620);
  assert.equal(record.source, 'manual');
  const result = performance([snapshot, record]);
  assert.equal(result.delta, null);
  assert.equal(result.streak, 0);
  assert.equal(result.rate, 67);
  assert.equal(result.games, 12);
  assert.equal(result.current, 1620);
  assert.equal(result.peak, 1620);
  assert.equal(performance([snapshot, { ...record, start: previous }]).delta, 21);
  assert.equal(parseAssistantMatch('How many wins do I need for 1600 MMR?', [], profile), null);
  assert.equal(parseAssistantMatch('I lost a game of ones.', [], profile).record.losses, 1);
  assert.deepEqual(parsePractice('I practiced flip resets for 30 minutes.'), { label: 'flip resets', minutes: 30 });
});

test('CSV round-trip preserves rating observations and rejects invalid rows', () => {
  const row = normalizeMatch({ id: 'initial', at: '2026-12-03T15:00:00Z', playlist: 'doubles', wins: 1, end: 1610, mood: 'Focused', overtime: true });
  const [record] = csvImport(csvExport([row]), 'player-a', 'A', () => 'new-id');
  assert.equal(record.start, null);
  assert.equal(record.end, 1610);
  assert.equal(record.profile, 'player-a');
  assert.equal(record.mood, 'Focused');
  assert.equal(record.overtime, true);
  assert.equal(record.source, 'csv');
  assert.throws(() => csvImport('at,playlist,wins\nDecember 5,wrong,1', '', ''), /row 2/);
});

test('replay scoreboards yield a result only when team and final scores are available', () => {
  const summary = summarizeReplay([
    ['Team0Score', 4], ['Team1Score', 2], ['PlayerStats', [{ Name: 'Blue', Team: 0, Goals: 2 }, { Name: 'Orange', Team: 1, Goals: 1 }]],
  ]);
  assert.equal(getReplayResult(summary, 0).wins, 1);
  assert.equal(getReplayResult(summary, 1).losses, 1);
  assert.equal(getReplayResult(summary, 0).assists, null);
  assert.equal(getReplayResult({ ...summary, blue: null }, 0), null);
});

function database() {
  const db = new DatabaseSync(':memory:');
  for (const path of ['0000_profiles.sql', '0001_coaching.sql', '0002_platform.sql', '0003_stripe_sandbox.sql']) {
    db.exec(readFileSync(new URL('../service/drizzle/' + path, import.meta.url), 'utf8'));
  }
  return {
    close: () => db.close(),
    prepare(sql) {
      const statement = db.prepare(sql);
      return { bind: (...values) => ({
        first: async () => statement.get(...values),
        all: async () => ({ results: statement.all(...values) }),
        run: async () => ({ meta: statement.run(...values) }),
      }) };
    },
  };
}

test('founder privileges, journal drafts, community blocks and bookings are enforced in SQLite', async (t) => {
  const DB = database();
  t.after(DB.close);
  const env = { DB, ACADEMY_FOUNDER_EMAIL: 'founder@example.test' };
  const call = (path, user, values, method = values ? 'POST' : 'GET', origin = accountHost) => api.fetch(new Request(accountHost + '/api/' + path, {
    method, headers: { ...(user ? { 'oai-authenticated-user-id': user, 'oai-authenticated-user-email': user + '@example.test' } : {}),
      Origin: origin, 'Content-Type': 'application/json' }, ...(values ? { body: JSON.stringify(values) } : {}),
  }), env);
  const json = async (...args) => (await call(...args)).json();
  const article = { action: 'publish', status: 'draft', title: 'Review guide', category: 'Replay', body: 'Open a saved replay.' };
  assert.equal((await json('session', 'founder')).member.founder, true);
  assert.equal((await call('journal', 'student', article)).status, 403);
  assert.equal((await call('journal', 'founder', article, 'POST', 'https://example.test')).status, 403);
  assert.equal((await call('journal', 'founder', article)).status, 200);
  assert.equal((await json('journal')).posts.length, 0);
  const [draft] = (await json('journal', 'founder')).posts;
  assert.equal((await call('journal', 'founder', { ...article, id: draft.id, status: 'publish' })).status, 200);
  assert.equal((await json('journal')).posts[0].title, article.title);

  assert.equal((await call('syndicate', 'coach', { action: 'apply', name: 'Coach', rank: 'GC2', language: 'English',
    region: 'NA', specialty: 'Doubles', bio: 'A private test profile.' })).status, 200);
  assert.equal((await json('syndicate')).coaches.length, 0);
  const [application] = (await json('syndicate', 'founder')).applicants;
  assert.equal((await call('syndicate', 'founder', { action: 'coach-review', id: application.slug, status: 'approved' })).status, 200);
  const at = new Date(Date.now() + 3600000);
  for (const [user, time] of [['student', at], ['second', new Date(at.valueOf() + 900000)]]) {
    assert.equal((await call('syndicate', user, { action: 'request', id: application.slug, at: time.toISOString(), student: 'Player', note: 'Review doubles.' })).status, 200);
  }
  const [first, second] = (await json('syndicate', 'coach')).requests.toReversed();
  assert.equal((await json('syndicate', 'unrelated')).requests.length, 0);
  assert.equal((await call('syndicate', 'student', { action: 'booking', id: first.id, status: 'accepted' })).status, 409);
  assert.equal((await call('syndicate', 'coach', { action: 'booking', id: first.id, status: 'accepted' })).status, 200);
  assert.equal((await call('syndicate', 'coach', { action: 'booking', id: second.id, status: 'accepted' })).status, 409);
  assert.equal((await call('syndicate', 'student', { action: 'booking', id: first.id, status: 'cancelled' })).status, 200);
  assert.equal((await call('syndicate', 'coach', { action: 'booking', id: second.id, status: 'accepted' })).status, 200);
  assert.equal((await call('syndicate', 'student', { action: 'post', kind: 'discussion', author: 'Player', body: 'Looking for practice ideas.' })).status, 200);
  assert.equal((await json('syndicate')).community.length, 0);
  const [post] = (await json('syndicate', 'second')).community;
  assert.equal((await call('syndicate', 'second', { action: 'report', id: post.id, reason: 'Test report' })).status, 200);
  assert.equal((await json('syndicate', 'founder')).reports.length, 1);
  assert.equal((await call('syndicate', 'second', { action: 'block', id: post.id })).status, 200);
  assert.equal((await json('syndicate', 'second')).community.length, 0);
  assert.equal((await call('consigliere', 'student', { message: 'hello', consent: true })).status, 503);
  assert.equal((await call('stripe/checkout', 'student', { confirm: true, id: second.id })).status, 503);
});

test('Stripe sandbox rejects live credentials and authenticates signed test messages', async () => {
  const secret = 'whsec_example';
  const config = { STRIPE_TEST_ENABLED: 'true', STRIPE_TEST_KEY: 'sk_test_example',
    STRIPE_TEST_CENTS: '1500', STRIPE_TEST_FEE_CENTS: '150', STRIPE_TEST_WEBHOOK_SECRET: secret };
  assert.equal(sandboxEnabled(config), true);
  assert.equal(sandboxEnabled({ ...config, STRIPE_TEST_KEY: 'sk_live_example' }), false);
  const timestamp = Math.floor(Date.now() / 1000);
  const raw = '{"livemode":false}';
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = Buffer.from(await crypto.subtle.sign('HMAC', key, encoder.encode(timestamp + '.' + raw))).toString('hex');
  const header = 't=' + timestamp + ',v1=' + signature;
  assert.equal(await verifyStripeEvent(raw, header, secret), true);
  assert.equal(await verifyStripeEvent(raw + ' ', header, secret), false);
  assert.equal(await verifyStripeEvent(raw, header, secret, (timestamp + 301) * 1000), false);
});

test('account normalization retains old progress and publishes only explicitly selected public fields', () => {
  const state = coachingState({ plan: { stage: 'grand-champion', playlist: 'doubles', minutes: 25, focus: '' } });
  assert.equal(state.plan.stage, 'grand-champion');
  assert.equal(state.plan.target, 'ssl');
  assert.deepEqual(state.matches, []);
  const result = publishedPayload({ name: 'A', platform: 'epic', items: [], ranks: [], messages: [{ text: 'Private' }], replays: [{ notes: 'Private' }] });
  assert.equal(result.messages, undefined);
  assert.equal(result.replays, undefined);
});
