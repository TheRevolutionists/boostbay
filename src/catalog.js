import { itemCategory } from './inventory.js';

const shopHome = 'https://itemshop.gg/rocket-league';
const wikiHome = 'https://rocketleague.fandom.com';
const shopTypes = new Set(['Cars', 'Decals', 'Wheels', 'Boosts', 'Goal Explosions', 'Titles', 'Toppers', 'Antennas', 'Trails', 'Paint Finishes', 'Banners', 'Avatar Borders', 'Anthems']);
const paintedNone = /^(none|unpainted|default|0|no\s*paint)$/i;
const normalize = (value) => String(value ?? '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '');
const paintKey = (value) => paintedNone.test(value) ? '' : normalize(value);

const wikiTypes = {
  Cars: ['Bodies', 'Car Bodies'], Wheels: ['Wheels'], Decals: ['Decals'], Boosts: ['Rocket Boosts', 'Boosts'],
  'Goal Explosions': ['Goal Explosions'], Toppers: ['Toppers'], Antennas: ['Antennas'], Trails: ['Trails'],
  'Paint Finishes': ['Paint Finishes'], Banners: ['Player Banners', 'Banners'], 'Avatar Borders': ['Avatar Borders'], Anthems: ['Player Anthems'],
};
const wikiSuffix = {
  Cars: 'body', Wheels: 'wheel', Decals: 'decal', Boosts: 'rocket_boost', 'Goal Explosions': 'goal_explosion',
  Toppers: 'topper', Antennas: 'antenna', Trails: 'trail', 'Paint Finishes': 'paint_finish',
  Banners: 'player_banner', 'Avatar Borders': 'avatar_border', Anthems: 'player_anthem',
};
const byWikiItem = new Map();
const pending = new Map();
let shop = [];
let latestShop;
let shopPending;

function isImage(value, host, directory) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname === host && !url.port && !url.username && !url.password && url.pathname.startsWith(directory);
  } catch {
    return false;
  }
}

export function shopEntries(payload) {
  return (payload?.data?.sections || []).flatMap(({ items }) => items || [])
    .flatMap((item) => [item, ...(item.contents || [])]).flatMap((item) => {
      const url = item.images?.render || item.images?.card || item.image;
      const category = itemCategory(item.type);
      if (!shopTypes.has(category) || !item.name || !isImage(url, 'cdn.source.gs', '/rocket-league/')) return [];
      return [{
        name: normalize(item.name), category, paint: paintKey(item.paint?.name),
        id: String(item.itemKey || '').match(/^rl:(\d+)$/)?.[1],
        url, source: shopHome, credit: 'Data from itemshop.gg',
      }];
    });
}

export function matchingShop(item, records = shop) {
  const id = item.productId || item.details?.find(([field]) => field === 'Product ID')?.[1];
  const name = normalize(item.name);
  const category = item.category;
  const paint = paintKey(item.paint);
  const candidates = records.filter((entry) =>
    (entry.id && entry.id === id && (entry.category === category || category === 'Uncategorized')) ||
    (entry.name === name && entry.category === category));
  const exact = candidates.find((entry) => entry.id && entry.id === id && entry.paint === paint)
    || candidates.find((entry) => entry.name === name && entry.category === category && entry.paint === paint);
  if (exact) return { ...exact, kind: 'Rocket League shop preview' };
  const base = paint && candidates.find((entry) => !entry.paint);
  return base ? { ...base, kind: 'Base item preview' } : undefined;
}

function wikiKey(item) {
  return [item.category, normalize(item.name), paintKey(item.paint)].join('|');
}

function wikiFileTitle(item, paint) {
  const parts = [item.name, paint, wikiSuffix[item.category], 'icon.png'].filter(Boolean);
  return 'File:' + parts.join('_').replace(/\s+/g, '_');
}

function filePicture(title, page, basePaint) {
  if (page?.ns !== 6 || normalize(title) !== normalize(page.title)) return;
  const url = page.imageinfo?.[0]?.thumburl || page.imageinfo?.[0]?.url;
  if (!isImage(url, 'static.wikia.nocookie.net', '/rocketleague/images/')) return;
  return {
    url, source: wikiHome + '/wiki/' + encodeURIComponent(page.title.replaceAll(' ', '_')),
    kind: basePaint ? 'Base item preview' : 'Rocket League item preview', credit: 'Rocket League Wiki',
  };
}

export function wikiPicture(item, page) {
  if (normalize(item.name) !== normalize(page?.title) || page.ns !== 0) return;
  const category = wikiTypes[item.category];
  if (!category?.some((label) => page.categories?.some((entry) => entry.title === 'Category:' + label))) return;
  const url = page.thumbnail?.source;
  if (typeof page.pageimage !== 'string' || !normalize(page.pageimage).startsWith(normalize(item.name)) ||
      !isImage(url, 'static.wikia.nocookie.net', '/rocketleague/images/')) return;
  return {
    url, source: wikiHome + '/wiki/' + encodeURIComponent(page.title.replaceAll(' ', '_')),
    kind: 'Rocket League item preview', credit: 'Rocket League Wiki',
  };
}

export function catalogPicture(item) {
  const fromShop = matchingShop(item);
  const wiki = byWikiItem.get(wikiKey(item));
  if (fromShop?.kind === 'Base item preview' && wiki?.kind === 'Rocket League item preview') return wiki;
  return fromShop || wiki;
}

function updateShop() {
  if (shopPending) return shopPending;
  if (latestShop && Date.now() - latestShop < 120000) return Promise.resolve();
  latestShop = Date.now();
  shopPending = fetch('https://itemshop.gg/api/v1/shop/rocket-league', { signal: AbortSignal.timeout(5000), credentials: 'omit', referrerPolicy: 'no-referrer' })
    .then(async (response) => {
      if (response.ok) {
        const latest = shopEntries(await response.json());
        const combined = new Map([...shop, ...latest].map((entry) => [[entry.name, entry.category, entry.paint, entry.id].join('|'), entry]));
        shop = [...combined.values()];
      }
    }).catch(() => {}).finally(() => { shopPending = null; });
  return shopPending;
}

function updateWiki(items) {
  const candidates = new Map();
  const lookups = new Set();
  for (const item of items) {
    const lookup = wikiKey(item);
    if (wikiTypes[item.category] && item.name.length <= 100 && !/[|\[\]{}<>\r\n]/.test(item.name) &&
        !byWikiItem.has(lookup) && !item.photo && !item.providedImage) {
      if (pending.has(lookup)) lookups.add(pending.get(lookup));
      else candidates.set(lookup, item);
    }
  }
  if (candidates.size) {
    const batch = fetchWiki(candidates).finally(() => {
      for (const lookup of candidates.keys()) pending.delete(lookup);
    });
    for (const lookup of candidates.keys()) pending.set(lookup, batch);
    lookups.add(batch);
  }
  return Promise.all(lookups);
}

async function fetchWiki(candidates) {
  try {
    const url = new URL('/api.php', wikiHome);
    const names = [...candidates.values()].flatMap((item) => [item.name, wikiFileTitle(item), ...(paintKey(item.paint) ? [wikiFileTitle(item, item.paint)] : [])]);
    url.search = new URLSearchParams({
      action: 'query', prop: 'pageimages|categories|imageinfo', format: 'json', formatversion: '2',
      pithumbsize: '400', iiprop: 'url', iiurlwidth: '400', cllimit: 'max', origin: '*',
      clcategories: [...new Set([...candidates.values()].flatMap((item) => wikiTypes[item.category]))].map((name) => 'Category:' + name).join('|'),
      titles: [...new Set(names)].join('|'),
    });
    const response = await fetch(url, { signal: AbortSignal.timeout(5000), credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!response.ok) return;
    const pages = (await response.json()).query?.pages;
    if (!Array.isArray(pages)) return;
    for (const [lookup, item] of candidates) {
      const findPage = (title) => pages.find((page) => normalize(page.title) === normalize(title));
      const baseTitle = wikiFileTitle(item);
      const shade = paintKey(item.paint) ? wikiFileTitle(item, item.paint) : '';
      const article = wikiPicture(item, findPage(item.name));
      const picture = (shade && filePicture(shade, findPage(shade), false)) ||
        filePicture(baseTitle, findPage(baseTitle), Boolean(shade)) ||
        (article && (shade ? { ...article, kind: 'Base item preview' } : article));
      byWikiItem.set(lookup, picture || null);
    }
  } catch { /* Keep the artwork already displayed if the catalog is unavailable. */ }
}

export function loadCatalog(items) {
  return Promise.all([updateShop(), updateWiki(items)]);
}
