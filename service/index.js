const version = 1;
const maxBytes = 1_700_000;
export const maxPublicBytes = maxBytes;
const allowedPlatforms = new Set(['epic', 'steam', 'psn', 'xbl', 'switch']);
const publicId = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const ownerKey = /^[a-f0-9]{64}$/;
export const accountHost = 'https://boostbay-profile-service.peacefullatch3.chatgpt.site';
export const publicSite = 'https://therevolutionists.github.io/boostbay/';
const supportedStages = new Set(['unranked', 'bronze', 'silver', 'gold', 'platinum', 'diamond', 'champion', 'grand-champion', 'ssl']);
const supportedPlaylists = new Set(['duel', 'doubles', 'standard']);
const supportedFocus = new Set(['', 'Control', 'Recoveries', 'Game sense', 'Shooting', 'Defense', 'Aerials']);
const activityId = /^[a-z0-9-]{1,70}$/;

function field(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function validDate(input) {
  return typeof input === 'string' && Number.isFinite(Date.parse(input)) ? new Date(input).toISOString() : null;
}

export function coachingState(input) {
  const plan = input?.plan;
  const selection = plan && supportedStages.has(plan.stage) && supportedPlaylists.has(plan.playlist) &&
    supportedFocus.has(plan.focus) && [15, 25, 40, 60].includes(plan.minutes)
    ? { stage: plan.stage, playlist: plan.playlist, focus: plan.focus, minutes: plan.minutes } : null;
  const runs = (Array.isArray(input?.runs) ? input.runs : []).slice(0, 250).flatMap((row) => {
    const at = validDate(row?.at);
    if (!at || !activityId.test(row?.id || '') || !activityId.test(row?.drill || '') || !supportedStages.has(row?.stage) ||
      !Number.isInteger(row?.minutes) || row.minutes < 0 || row.minutes > 120) return [];
    return [{ id: row.id, drill: row.drill, stage: row.stage, minutes: row.minutes, at }];
  });
  const reviews = (Array.isArray(input?.reviews) ? input.reviews : []).slice(0, 100).flatMap((row) => {
    const at = validDate(row?.at);
    const cue = field(row?.cue, 420);
    if (!at || !activityId.test(row?.id || '') || !cue || !supportedPlaylists.has(row?.playlist)) return [];
    return [{ id: row.id, label: field(row.label, 90), playlist: row.playlist, issue: field(row.issue, 160), cue, at }];
  });
  return {
    plan: selection,
    runs: [...new Map(runs.map((row) => [row.id, row])).values()],
    reviews: [...new Map(reviews.map((row) => [row.id, row])).values()],
  };
}

export function photoData(value) {
  return typeof value === 'string' && value.length <= 100_000 &&
    /^data:image\/(?:webp|jpeg|png);base64,[a-z0-9+/]+={0,2}$/i.test(value) ? value : '';
}

export function publishedPayload(input) {
  const name = field(input?.name, 80);
  if (!name || !allowedPlatforms.has(input.platform) || !Array.isArray(input.items) || !Array.isArray(input.ranks)) {
    throw new Error('This profile is missing a name, platform, inventory, or ranks list.');
  }

  const items = input.items.map((item) => ({
    name: field(item?.name, 250), category: field(item?.category, 100) || 'Uncategorized',
    rarity: field(item?.rarity, 100) || 'Unspecified', paint: field(item?.paint, 80),
    certification: field(item?.certification, 100),
    quantity: Number.isSafeInteger(item?.quantity) && item.quantity >= 0 ? item.quantity : 1,
    ...(photoData(item?.photo) ? { photo: item.photo } : {}),
  }));
  const ranks = input.ranks.slice(0, 100).map((row) => ({
    playlist: field(row?.playlist, 100), rank: field(row?.rank, 100), division: field(row?.division, 40),
    mmr: Number.isSafeInteger(row?.mmr) && row.mmr >= 0 && row.mmr <= 100000 ? row.mmr : null,
    ...Object.fromEntries(['matches', 'winStreak'].filter((key) => Number.isSafeInteger(row?.[key]) &&
      row[key] >= 0 && row[key] <= 1000000).map((key) => [key, row[key]])),
  })).filter((row) => row.playlist && row.rank);

  return {
    version, name, platform: input.platform, handle: field(input.handle, 120), bio: field(input.bio, 280),
    avatar: photoData(input.avatar), items: items.filter((item) => item.name), ranks,
  };
}

function allowedOrigin(origin) {
  if (origin === 'https://therevolutionists.github.io' || origin === accountHost) return true;
  try {
    const url = new URL(origin);
    return ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) && ['http:', 'https:'].includes(url.protocol);
  } catch {
    return false;
  }
}

function reply(origin, data, status = 200) {
  const headers = new Headers({
    'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex',
    'Content-Type': 'application/json; charset=utf-8', Vary: 'Origin',
  });
  if (allowedOrigin(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Allow-Methods', 'GET, PUT, DELETE, OPTIONS');
    headers.set('Access-Control-Allow-Headers', 'Content-Type, X-Boostbay-Key');
    headers.set('Access-Control-Max-Age', '600');
  }
  return new Response(data === null ? null : JSON.stringify(data), { status, headers });
}

async function digest(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function readPayload(request) {
  if (Number(request.headers.get('Content-Length')) > maxBytes) throw new RangeError('This profile is too large to publish.');
  const reader = request.body?.getReader();
  if (!reader) throw new Error('Provide a profile to publish.');
  const decoder = new TextDecoder();
  let count = 0;
  let raw = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      count += value.byteLength;
      if (count > maxBytes) {
        await reader.cancel();
        throw new RangeError('This profile is too large to publish.');
      }
      raw += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
  return publishedPayload(JSON.parse(raw + decoder.decode()));
}

async function allowCreation(env, request, scope = 'profile', limit = 20) {
  const address = request.headers.get('CF-Connecting-IP') || 'local';
  const day = new Date().toISOString().slice(0, 10);
  const bucket = day + ':' + await digest((scope === 'profile' ? '' : scope + ':') + day + ':' + address);
  const row = await env.DB.prepare(`INSERT INTO publishing_limits (bucket, count) VALUES (?, 1)
    ON CONFLICT(bucket) DO UPDATE SET count = count + 1 WHERE count < ? RETURNING count`).bind(bucket, limit).first();
  return Boolean(row);
}

function session(request) {
  const owner = request.headers.get('oai-authenticated-user-id');
  const email = request.headers.get('oai-authenticated-user-email');
  if (!owner || !email) return null;
  let name = request.headers.get('oai-authenticated-user-full-name');
  if (name && request.headers.get('oai-authenticated-user-full-name-encoding') === 'percent-encoded-utf-8') {
    try { name = decodeURIComponent(name); } catch { name = ''; }
  }
  return { owner, name: field(name || email.split('@')[0], 80) };
}

async function coachingRoute(request, env, url) {
  const identity = session(request);
  if (url.pathname === '/api/session') {
    return request.method === 'GET'
      ? reply(null, { member: identity ? { name: identity.name } : null })
      : reply(null, { error: 'Unsupported method.' }, 405);
  }
  if (!identity) return reply(null, { error: 'Sign in to save coaching progress to your account.' }, 401);
  if (request.method === 'GET') {
    const row = await env.DB.prepare('SELECT state, revision FROM coaching_progress WHERE owner_id = ?').bind(identity.owner).first();
    return reply(null, row ? { state: coachingState(JSON.parse(row.state)), revision: row.revision } : { state: null, revision: 0 });
  }
  if (request.method !== 'PUT' || request.headers.get('Origin') !== url.origin) return reply(null, { error: 'Open your Boostbay account to save progress.' }, 403);
  const input = await boundedJson(request, 230_000);
  const revision = input?.revision;
  if (!Number.isSafeInteger(revision) || revision < 0) return reply(null, { error: 'Refresh your progress before trying again.' }, 400);
  const state = coachingState(input.state);
  const updatedAt = new Date().toISOString();
  const existing = revision === 0
    ? await env.DB.prepare('INSERT OR IGNORE INTO coaching_progress (owner_id, state, revision, updated_at) VALUES (?, ?, 1, ?)').bind(identity.owner, JSON.stringify(state), updatedAt).run()
    : await env.DB.prepare('UPDATE coaching_progress SET state = ?, revision = revision + 1, updated_at = ? WHERE owner_id = ? AND revision = ?').bind(JSON.stringify(state), updatedAt, identity.owner, revision).run();
  if (!existing.meta.changes) return reply(null, { error: 'Progress changed on another device. Reload before saving.' }, 409);
  return reply(null, { state, revision: revision + 1 });
}

async function boundedJson(request, size) {
  if (Number(request.headers.get('Content-Length')) > size) throw new RangeError('This update is too large.');
  const reader = request.body?.getReader();
  if (!reader) throw new SyntaxError('Provide a JSON body.');
  const decoder = new TextDecoder();
  let bytes = 0;
  let raw = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > size) {
        await reader.cancel();
        throw new RangeError('This update is too large.');
      }
      raw += decoder.decode(value, { stream: true });
    }
  } finally { reader.releaseLock(); }
  return JSON.parse(raw + decoder.decode());
}

async function rankLookup(request, env, url) {
  const origin = request.headers.get('Origin');
  if (request.method !== 'GET') return reply(origin, { error: 'Unsupported method.' }, 405);
  const platform = url.searchParams.get('platform');
  const name = field(url.searchParams.get('username'), 120);
  if (!name || !allowedPlatforms.has(platform)) return reply(origin, { error: 'Enter a Rocket League username and platform.' }, 400);
  if (!env.RANK_PROVIDER_URL) return reply(origin, { status: 'provider-unavailable' });
  if (!await allowCreation(env, request, 'ranks', 70)) return reply(origin, { error: 'Too many rank lookups today.' }, 429);
  const upstream = new URL(env.RANK_PROVIDER_URL);
  if (upstream.protocol !== 'https:' || upstream.username || upstream.password) return reply(origin, { error: 'The authorized rank provider is misconfigured.' }, 503);
  upstream.searchParams.set('platform', platform);
  upstream.searchParams.set('username', name);
  const headers = { Accept: 'application/json' };
  if (env.RANK_PROVIDER_TOKEN) headers.Authorization = `Bearer ${env.RANK_PROVIDER_TOKEN}`;
  const result = await fetch(upstream, { headers, redirect: 'error', signal: AbortSignal.timeout(9000) });
  if (result.status === 404) return reply(origin, { error: 'The provider could not find this player.' }, 404);
  if (!result.ok) return reply(origin, { error: 'The authorized rank provider is unavailable.' }, 502);
  const payload = await result.json();
  const ranks = publishedPayload({ name, platform, items: [], ranks: payload.ranks }).ranks;
  if (!ranks.length) return reply(origin, { error: 'The provider returned no playlist ranks.' }, 404);
  return reply(origin, { status: 'live', ranks, updatedAt: validDate(payload.updatedAt), checkedAt: new Date().toISOString() });
}

async function appAsset(request, url) {
  const path = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  if (!['GET', 'HEAD'].includes(request.method) || !/^(?:index\.html|mark\.svg|(?:assets|images|ocr|examples)\/[a-z0-9._/-]+)$/i.test(path) || path.includes('..')) return null;
  const upstream = new URL(path, publicSite);
  upstream.search = url.search;
  return fetch(upstream, { method: request.method, redirect: 'error' });
}

async function route(request, env, ctx) {
  const origin = request.headers.get('Origin');
  const url = new URL(request.url);
  const { pathname } = url;
  if (pathname === '/health') return reply(origin, { service: 'Boostbay' });
  if (pathname === '/api/session' || pathname === '/api/coaching') return coachingRoute(request, env, url);
  if (pathname === '/api/ranks') return rankLookup(request, env, url);
  const app = await appAsset(request, url);
  if (app) return app;
  const id = pathname.match(/^\/profiles\/([a-f0-9-]+)$/)?.[1];
  if (!id || !publicId.test(id)) return reply(origin, { error: 'Profile not found.' }, 404);
  if (request.method === 'OPTIONS') return reply(origin, null, allowedOrigin(origin) ? 204 : 403);
  if (request.method === 'GET') {
    const row = await env.DB.prepare('SELECT payload, updated_at FROM profiles WHERE id = ?').bind(id).first();
    return row ? reply(origin, { profile: JSON.parse(row.payload), updatedAt: row.updated_at })
      : reply(origin, { error: 'This profile is unavailable.' }, 404);
  }
  if (!['PUT', 'DELETE'].includes(request.method)) return reply(origin, { error: 'Unsupported method.' }, 405);
  if (!allowedOrigin(origin)) return reply(origin, { error: 'Publish from Boostbay.' }, 403);
  const key = request.headers.get('X-Boostbay-Key');
  if (!ownerKey.test(key || '')) return reply(origin, { error: 'The editing key is missing.' }, 401);
  const hash = await digest(key);
  if (request.method === 'DELETE') {
    const result = await env.DB.prepare('DELETE FROM profiles WHERE id = ? AND edit_hash = ?').bind(id, hash).run();
    return result.meta.changes ? reply(origin, null, 204) : reply(origin, { error: 'This profile is unavailable or belongs to another browser.' }, 404);
  }

  const existing = await env.DB.prepare('SELECT 1 AS editable FROM profiles WHERE id = ? AND edit_hash = ?').bind(id, hash).first();
  if (!existing && !await allowCreation(env, request)) return reply(origin, { error: 'Too many new profiles today. Try again tomorrow.' }, 429);
  const data = await readPayload(request);
  const updatedAt = new Date().toISOString();
  const result = await env.DB.prepare(`INSERT INTO profiles (id, edit_hash, payload, updated_at) VALUES (?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at WHERE profiles.edit_hash = excluded.edit_hash`)
    .bind(id, hash, JSON.stringify(data), updatedAt).run();
  if (!result.meta.changes) return reply(origin, { error: 'This profile is managed by another browser.' }, 409);
  if (!existing && ctx?.waitUntil) {
    const day = updatedAt.slice(0, 10);
    ctx.waitUntil(env.DB.prepare('DELETE FROM publishing_limits WHERE bucket < ?').bind(day).run());
  }
  return reply(origin, { updatedAt });
}

export default {
  async fetch(request, env, ctx) {
    try {
      return await route(request, env, ctx);
    } catch (error) {
      const inputError = error instanceof SyntaxError || error instanceof RangeError || error.message.startsWith('This profile is ') || error.message.startsWith('Provide a profile');
      return reply(request.headers.get('Origin'), { error: inputError ? error.message : 'The profile service is temporarily unavailable.' },
        error instanceof RangeError ? 413 : inputError ? 400 : 503);
    }
  },
};
