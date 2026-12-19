const version = 1;
const maxBytes = 1_700_000;
export const maxPublicBytes = maxBytes;
const allowedPlatforms = new Set(['epic', 'steam', 'psn', 'xbl', 'switch']);
const publicId = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const ownerKey = /^[a-f0-9]{64}$/;

function field(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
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
  if (origin === 'https://therevolutionists.github.io') return true;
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

async function allowCreation(env, request) {
  const address = request.headers.get('CF-Connecting-IP') || 'local';
  const day = new Date().toISOString().slice(0, 10);
  const bucket = day + ':' + await digest(day + ':' + address);
  const row = await env.DB.prepare(`INSERT INTO publishing_limits (bucket, count) VALUES (?, 1)
    ON CONFLICT(bucket) DO UPDATE SET count = count + 1 WHERE count < 20 RETURNING count`).bind(bucket).first();
  return Boolean(row);
}

async function route(request, env, ctx) {
  const origin = request.headers.get('Origin');
  const { pathname } = new URL(request.url);
  if (pathname === '/') return reply(origin, { service: 'Boostbay profiles' });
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
