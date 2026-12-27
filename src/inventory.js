import Papa from 'papaparse';
import { photoData } from '../service/index.js';

export const platforms = { epic: 'Epic Games', steam: 'Steam', psn: 'PlayStation', xbl: 'Xbox', switch: 'Nintendo Switch' };
export const categories = ['Cars', 'Decals', 'Wheels', 'Boosts', 'Goal Explosions', 'Titles', 'Toppers', 'Antennas', 'Trails', 'Paint Finishes', 'Banners', 'Avatar Borders',
  'Anthems', 'Blueprints', 'Engine Audio', 'Tournament Rewards', 'Season Rewards', 'Event Rewards', 'Legacy Items', 'Esports Items'];
export const number = new Intl.NumberFormat('en').format;
export const maxFileSize = 20 * 1024 * 1024;

const key = (value) => String(value).toLowerCase().replace(/[^a-z0-9]/g, '');
const clean = (value, limit = 250) => ['string', 'number', 'boolean'].includes(typeof value) ? String(value).trim().slice(0, limit) : '';
function importedPicture(value) {
  const source = typeof value === 'object' ? value?.url : value;
  const photo = photoData(source);
  if (photo) return { photo };
  if (typeof source !== 'string' || source.length > 1500) return {};
  try {
    const url = new URL(source);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
      url.hostname.includes('.') && !url.hostname.endsWith('.local') && !/^[\d.]+$/.test(url.hostname)
      ? { providedImage: url.href } : {};
  } catch {
    return {};
  }
}
const aliases = new Map(Object.entries({
  car: 'Cars', body: 'Cars', bodies: 'Cars', carbody: 'Cars', vehicle: 'Cars', chassis: 'Cars',
  decal: 'Decals', skin: 'Decals', wheels: 'Wheels', wheel: 'Wheels',
  boost: 'Boosts', rocketboost: 'Boosts', rocketboosts: 'Boosts',
  goalexplosion: 'Goal Explosions', title: 'Titles', playertitle: 'Titles', playertitles: 'Titles',
  topper: 'Toppers', hat: 'Toppers', antenna: 'Antennas', trail: 'Trails',
  paintfinish: 'Paint Finishes', paint: 'Paint Finishes', playerbanner: 'Banners', banner: 'Banners',
  avatarborder: 'Avatar Borders', playeranthem: 'Anthems', anthem: 'Anthems', blueprint: 'Blueprints',
}));
for (const category of categories) aliases.set(key(category), category);
export const itemCategory = (slot) => aliases.get(key(slot));

const fields = [
  ['Product ID', 'productid', 'itemid', 'id'], ['Instance ID', 'instanceid'],
  ['Certification value', 'certificationvalue'], ['Certification label', 'certificationlabel', 'ranklabel'],
  ['Series', 'series', 'crate'], ['Tradable at export', 'tradeable', 'tradable'],
  ['Special edition', 'specialedition'], ['Blueprint item', 'blueprintitem'],
  ['Blueprint item ID', 'blueprintitemid'], ['Blueprint cost', 'blueprintcost'],
  ['Archived at export', 'archived', 'isarchived'], ['Original slot', 'slot', 'itemslot', 'productslot'],
];

function normalizeItem(row, index, defaultCategory = '') {
  const entry = typeof row === 'string' ? { name: row } : row;
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
  const normalized = new Map(Object.entries(entry).map(([column, value]) => [key(column), value]));
  const get = (...keys) => keys.map((column) => clean(normalized.get(column))).find(Boolean) || '';
  const name = get('name', 'itemname', 'productname', 'displayname', 'label', 'title', 'item');
  const product = get('productid', 'itemid');
  if (!name && !product) return null;
  const blueprint = Number(get('blueprintitemid')) > 0 || Boolean(get('blueprintitem'));
  const slot = get('slot', 'itemslot', 'productslot', 'type', 'itemtype', 'category') || defaultCategory;
  const quantity = Number(get('quantity', 'amount', 'count', 'stackcount') || 1);
  const linkedPicture = ['imageurl', 'thumbnailurl', 'thumbnail', 'image', 'photo'].map((column) => normalized.get(column)).find(Boolean);
  return {
    id: String(index), name: name || `Product ${product}`, productId: product, category: blueprint ? 'Blueprints' : (itemCategory(slot) || slot || 'Uncategorized'),
    rarity: get('rarity', 'quality', 'tier') || 'Unspecified',
    paint: get('paint', 'painted', 'color', 'colour'),
    certification: get('certification', 'cert'),
    quantity: Number.isSafeInteger(quantity) && quantity >= 0 ? quantity : 1,
    ...importedPicture(linkedPicture),
    details: fields.map(([label, ...columns]) => [label, get(...columns)]).filter(([, value]) => value),
    raw: Object.entries(entry).filter(([, value]) => ['string', 'number', 'boolean'].includes(typeof value))
      .map(([label, value]) => [label.slice(0, 120), String(value).slice(0, 1000)]),
  };
}

function csvRows(text) {
  const parsed = Papa.parse(text, { header: true, skipEmptyLines: 'greedy', transformHeader: (header) => header.trim() });
  if (parsed.errors.some((error) => error.type === 'Quotes')) throw new Error('The CSV has an unfinished quoted field.');
  const headers = (parsed.meta.fields || []).map(key);
  if (!headers.some((header) => ['name', 'itemname', 'productname', 'displayname', 'label', 'title', 'item', 'productid', 'itemid'].includes(header))) {
    throw new Error('The CSV needs a Name, Item Name, or Product ID column.');
  }
  if (!parsed.errors.some((error) => error.code === 'TooManyFields')) return parsed.data;
  // Some legacy exports leave commas inside item names unquoted.
  const rawRows = Papa.parse(text, { skipEmptyLines: 'greedy', delimiter: parsed.meta.delimiter }).data;
  const nameColumn = headers.findIndex((header) => ['name', 'itemname', 'productname', 'displayname', 'label', 'title', 'item'].includes(header));
  return parsed.data.map((row, index) => {
    const cells = rawRows[index + 1];
    if (nameColumn < 0 || !cells || cells.length <= headers.length) return row;
    const recovered = [...cells];
    recovered.splice(nameColumn, cells.length - headers.length + 1, cells.slice(nameColumn, nameColumn + cells.length - headers.length + 1).join(','));
    return Object.fromEntries(parsed.meta.fields.map((header, position) => [header, recovered[position]]));
  });
}

export function parseInventory(contents, filename = '') {
  const text = contents.replace(/^\uFEFF/, '').trim();
  if (!text) throw new Error('The inventory file is empty.');
  let rows;
  let titles = [];
  let ranks = [];
  if (/\.json$/i.test(filename) || /^[{\[]/.test(text)) {
    let source;
    try {
      source = JSON.parse(text, (field, value, context) => {
        if (key(field) === 'instanceid' && typeof value === 'number' && !Number.isSafeInteger(value)) {
          return context?.source || String(value);
        }
        return value;
      });
    } catch {
      throw new Error('The inventory file contains invalid JSON.');
    }
    rows = Array.isArray(source) ? source : source?.items ?? source?.inventory ?? source?.products ?? (Array.isArray(source?.titles) ? [] : undefined);
    if (!Array.isArray(rows)) throw new Error('JSON needs an items or inventory list.');
    titles = Array.isArray(source?.titles) ? source.titles : [];
    ranks = Array.isArray(source?.ranks) && source.ranks.length ? parseRanks(source) : [];
  } else {
    rows = csvRows(text);
  }
  const items = [...rows.map((row, index) => normalizeItem(row, index)),
    ...titles.map((row, index) => normalizeItem(row, index + rows.length, 'Titles'))].filter(Boolean);
  if (!items.length) throw new Error('No items or titles were found in this file.');
  return { items, ranks, skipped: rows.length + titles.length - items.length };
}

export function parseRanks(payload) {
  const rows = Array.isArray(payload) ? payload : payload?.ranks;
  if (!Array.isArray(rows) || !rows.length || rows.length > 100) throw new Error('The rank data needs a ranks list with 1–100 playlists.');
  const seen = new Set();
  return rows.map((row) => {
    const playlist = clean(row?.playlist, 100);
    const rank = clean(row?.rank, 100);
    const rating = row?.mmr;
    const mmr = rating == null || rating === '' ? null : Number(rating);
    const division = clean(row?.division, 40);
    const extras = {};
    for (const field of ['matches', 'winStreak']) {
      const value = row?.[field];
      if (value == null || value === '') continue;
      const count = Number(value);
      if (!Number.isSafeInteger(count) || count < 0 || count > 1000000) throw new Error('Matches and win streak must be whole numbers.');
      extras[field] = count;
    }
    if (!playlist || !rank || seen.has(key(playlist)) || (mmr !== null && (!Number.isSafeInteger(mmr) || mmr < 0 || mmr > 100000))) {
      throw new Error('Each rank needs a unique playlist, a rank name, and a valid optional MMR.');
    }
    seen.add(key(playlist));
    return { playlist, rank, mmr, division, ...extras };
  });
}

export function trackerUrl(profile) {
  const handle = profile.handle || profile.name;
  if (profile.platform === 'switch' || !handle || handle === '.' || handle === '..') {
    return 'https://rocketleague.tracker.network/rocket-league';
  }
  return `https://rocketleague.tracker.network/rocket-league/profile/${profile.platform}/${encodeURIComponent(handle)}/overview`;
}

export function feedUrl(input) {
  if (!input.trim()) return '';
  const url = new URL(input.trim());
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !(local && url.protocol === 'http:')) || url.username || url.password || url.hash) {
    throw new Error('Use an HTTPS feed URL without login details or fragments.');
  }
  return url.href;
}

export function summary(items) {
  const carNames = new Set();
  const titleNames = new Set();
  let total = 0;
  let painted = 0;
  for (const item of items) {
    if (item.category === 'Cars') carNames.add(item.name.toLowerCase());
    if (item.category === 'Titles') titleNames.add(item.name.toLowerCase());
    if (item.paint && !['none', 'unpainted', 'default', '0', 'nopaint'].includes(key(item.paint))) painted += item.quantity;
    total += item.quantity;
  }
  return { total, cars: carNames.size, titles: titleNames.size, painted };
}

export function rankIndex(rank) {
  const name = rank.toLowerCase();
  const levels = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'champion', 'grand champion', 'supersonic legend'];
  const level = levels.findLastIndex((entry) => name.startsWith(entry));
  const suffix = name.match(/\b(iii|ii|i|[123])$/)?.[1];
  return level < 0 ? -1 : level * 3 + ({ iii: 3, ii: 2, i: 1 }[suffix] || Number(suffix) || 1);
}
