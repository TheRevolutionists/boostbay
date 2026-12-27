import { maxPublicBytes, publishedPayload } from '../service/index.js';

const endpoint = import.meta.env.VITE_PROFILE_SERVICE || 'https://boostbay-profile-service.peacefullatch3.chatgpt.site';
export const requestedProfile = new URLSearchParams(location.search).get('profile');
export const personalUrl = location.pathname;

export function shareLink(id) {
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set('profile', id);
  return url.href;
}

export function newEditingKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function request(id, options = {}) {
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id)) {
    throw new Error('This profile link is invalid.');
  }
  const url = new URL(`/profiles/${id}`, endpoint);
  const response = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(15000), ...options });
  if (response.status === 204) return {};
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.error || 'The profile service could not complete the request.');
    error.status = response.status;
    throw error;
  }
  return result;
}

export async function sharedProfile(id) {
  const { profile, updatedAt } = await request(id);
  if (profile?.version !== 1) throw new Error('This profile uses an unsupported format.');
  const payload = publishedPayload(profile);
  return {
    ...payload, id, shared: true, updatedAt, activity: [],
    items: payload.items.map((item, index) => ({ ...item, id: String(index), details: [], raw: [] })),
  };
}

export function publishProfile(entry, options) {
  const payload = publishedPayload({
    ...entry,
    items: options.inventory ? entry.items.filter((item) => !item.wishlist).map((item) => options.photos ? item : { ...item, photo: '' }) : [],
    ranks: options.ranks ? entry.ranks : [],
    presets: options.presets ? entry.presets || [] : undefined,
    legacy: options.legacy ? entry.legacy : undefined,
  });
  const body = JSON.stringify(payload);
  if (new TextEncoder().encode(body).byteLength > maxPublicBytes) {
    throw new Error('This profile is too large. Try sharing without item photos.');
  }
  return request(entry.id, {
    method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-Boostbay-Key': entry.shareKey }, body,
  });
}

export function unpublishProfile(entry) {
  return request(entry.id, { method: 'DELETE', headers: { 'X-Boostbay-Key': entry.shareKey } });
}
