import { icon } from './icons.js';
import { number, platforms, summary, rankIndex, trackerUrl } from './inventory.js';

const escapeTable = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => escapeTable[character]);
export const art = (name) => `${import.meta.env.BASE_URL}images/${name}.webp`;
export const date = (value) => value ? new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value)) : '';
const dateTime = (value) => new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(value));

export const labels = { overview: 'Overview', inventory: 'Inventory', titles: 'Titles', competitive: 'Competitive' };
const categoryIcon = { Cars: 'CarFront', Decals: 'Layers', Wheels: 'CircleDot', Boosts: 'Zap', 'Goal Explosions': 'Sparkles', Titles: 'Tag', Blueprints: 'Box' };
const rarityStyle = {
  'Black Market': 'market', Exotic: 'exotic', Import: 'import', 'Very Rare': 'very-rare', Rare: 'rare',
  Limited: 'limited', Legacy: 'legacy', Uncommon: 'uncommon',
};

export function header(profile, profiles, view) {
  return `<header class="topbar">
    <div class="top-inner">
      <a href="#overview" class="logo" aria-label="Boostbay home"><span class="logo-mark">${icon('Zap')}</span><span>BOOST<span>BAY</span></span></a>
      <nav class="navigation" aria-label="Main navigation">${Object.entries(labels).map(([id, label]) =>
        `<a href="#${id}" ${id === view ? 'aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
      <div class="top-actions">
        <details class="profile-menu">
          <summary title="Switch garage"><span class="avatar">${profile.demo ? 'O' : esc(Array.from(profile.name)[0]?.toUpperCase())}</span><span>${profile.demo ? 'Demo garage' : esc(profile.name)}</span>${icon('ChevronDown')}</summary>
          <div class="dropdown">
            ${profiles.map((entry) => `<button type="button" data-action="switch" data-id="${esc(entry.id)}">${icon(entry.demo ? 'CarFront' : 'UserRound')} <span>${entry.demo ? 'Demo garage' : esc(entry.name)}${entry.demo ? '' : `<small>${esc(platforms[entry.platform])}</small>`}</span>${profile.id === entry.id ? '<span class="status-dot"></span>' : ''}</button>`).join('')}
            <button type="button" data-action="import">${icon('Plus')} Add garage</button>
            ${profile.demo ? '' : `<button type="button" data-action="profile">${icon('Settings')} Manage garage</button>`}
          </div>
        </details>
        <button type="button" class="button primary top-import" data-action="import" aria-label="Import inventory" title="Import inventory">${icon('Upload')} <span>Import inventory</span></button>
      </div>
    </div>
  </header>`;
}

export function hero(profile) {
  return `<section class="hero" aria-labelledby="garage-title">
    <img class="hero-art" src="${art('garage')}" alt="">
    <div class="hero-content">
      <div class="eyebrow"><span class="status-dot"></span>${profile.demo ? 'DEMO GARAGE' : esc(platforms[profile.platform].toUpperCase())}</div>
      <h1 id="garage-title">${profile.demo ? 'YOUR ROCKET<br><em>LEAGUE GARAGE</em>' : `${esc(profile.name)}<br><em>GARAGE</em>`}</h1>
      <p>${profile.demo ? 'Your cars, items, titles, and ranks in one place.' : profile.importedAt ? `Inventory imported ${date(profile.importedAt)}.` : 'Import an inventory to start your collection.'}</p>
      <div class="hero-actions">
        <button type="button" class="button primary" data-action="${profile.demo ? 'import' : 'update'}">${icon('Upload')}${profile.demo ? 'Import your inventory' : 'Update inventory'}</button>
        <a class="button soft" href="#inventory">${icon('Grid2X2')}Browse collection</a>
      </div>
    </div>
    <span class="hero-detail" aria-hidden="true"></span>
  </section>`;
}

export function stats(profile) {
  const { total, cars, titles, painted } = summary(profile.items);
  const cards = [
    ['Package', 'Total items', total, 'All copies in your collection', 'inventory', 'violet'],
    ['CarFront', 'Car bodies', cars, 'Unique bodies', 'inventory', 'indigo'],
    ['Paintbrush', 'Painted items', painted, 'Painted variants', 'inventory', 'pink'],
    ['Tag', 'Player titles', titles, 'Unique titles', 'titles', 'teal'],
  ];
  return `<section class="stats" aria-label="Collection summary">${cards.map(([symbol, label, value, detail, destination, theme]) =>
    `<a class="stat" href="#${destination}" ${label === 'Car bodies' ? 'data-category="Cars"' : ''} ${label === 'Painted items' ? 'data-painted="true"' : ''}>
      <span class="stat-icon ${theme}">${icon(symbol)}</span><span class="stat-info"><span>${label}</span><strong>${number(value)}</strong><small>${detail}</small></span>${icon('ArrowUpRight', 'stat-arrow')}
    </a>`).join('')}</section>`;
}

export function competitive(profile, full = false, busy = false) {
  const status = profile.demo ? 'DEMO' : profile.feed ? profile.feedError ? 'FEED ERROR' : profile.feedChecked ? 'FEED CONNECTED' : 'FEED CONFIGURED' : 'SNAPSHOT';
  const ranks = full ? profile.ranks : profile.ranks.slice(0, 3);
  return `<section class="panel rank-panel" aria-labelledby="rank-heading">
    <div class="panel-heading"><div class="panel-title"><span class="heading-icon">${icon('Trophy')}</span><h2 id="rank-heading">${full ? 'Playlist ranks' : 'Competitive'}</h2></div><span class="source-pill ${profile.feed && !profile.feedError && profile.feedChecked ? 'connected' : ''}"><span class="status-dot"></span>${status}</span></div>
    ${ranks.length ? `<div class="rank-list">${ranks.map((row) => {
      const rankClass = row.rank.toLowerCase().startsWith('grand champion') ? 'grand' : row.rank.toLowerCase().split(' ')[0].replace(/[^a-z]/g, '');
      return `<div class="rank-row"><div class="rank-medal ${rankClass}">${icon('Gem')}</div><div class="rank-label"><span>${esc(row.playlist)}</span><strong>${esc(row.rank)}</strong>${full && row.division ? `<small>${esc(row.division)}</small>` : ''}</div><div class="rating">${row.mmr === null ? '—' : number(row.mmr)}<small>MMR</small></div></div>`;
    }).join('')}</div>` : '<p class="panel-empty">Add your ranks or connect a rank feed to see them here.</p>'}
    ${profile.feedError ? `<p class="feed-message" role="status">${esc(profile.feedError)}</p>` : ''}
    ${profile.feedChecked && !profile.feedError ? `<p class="feed-message">Checked ${dateTime(profile.feedChecked)} · refreshes every minute while open</p>` : ''}
    ${!profile.feed && profile.ranksDate ? `<p class="feed-message">Snapshot saved ${dateTime(profile.ranksDate)}</p>` : ''}
    <div class="panel-actions">
      <a class="button outline tracker" href="${esc(profile.demo ? 'https://rocketleague.tracker.network/rocket-league' : trackerUrl(profile))}" target="_blank" rel="noopener noreferrer">${icon('ArrowUpRight')}Open Rocket League Tracker</a>
      ${profile.demo ? (full ? '' : '<a class="text-button" href="#competitive">See playlist ranks</a>') : `<button type="button" class="text-button" data-action="ranks">${icon('Settings')}Rank settings</button>${profile.feed ? `<button type="button" class="text-button" data-action="refresh" ${busy ? 'disabled' : ''}>${icon('RefreshCw')}${busy ? 'Refreshing…' : 'Refresh now'}</button>` : ''}`}
    </div>
  </section>`;
}

export function activity(profile) {
  return `<section class="panel activity-panel" aria-labelledby="activity-heading">
    <div class="panel-heading"><div class="panel-title"><span class="heading-icon">${icon('Activity')}</span><h2 id="activity-heading">Recent activity</h2></div></div>
    ${profile.activity.length ? `<div class="activity-list">${profile.activity.slice(0, 5).map((entry) => `<div class="activity-row">
      <span class="activity-icon ${entry.kind === 'rank' ? 'teal' : 'violet'}">${icon(entry.kind === 'rank' ? 'Trophy' : 'FileUp')}</span><span><strong>${esc(entry.title)}</strong><small>${esc(entry.detail)}${entry.date ? ` · ${date(entry.date)}` : ''}</small></span>
      </div>`).join('')}</div>` : '<p class="panel-empty">Inventory imports and rank updates will appear here.</p>'}
  </section>`;
}

export function rankOverview(profile) {
  const best = profile.ranks.filter((row) => rankIndex(row.rank) >= 0).sort((a, b) => rankIndex(b.rank) - rankIndex(a.rank) || (b.mmr ?? 0) - (a.mmr ?? 0))[0];
  return `<div class="panel competitive-overview"><span class="stat-icon violet">${icon('Trophy')}</span><div><span>Highest playlist rank</span><h2>${best ? esc(best.rank) : '—'}</h2><p>${best ? esc(best.playlist) : 'Add a rank snapshot to compare your playlists.'}</p></div></div>`;
}

export function collection(profile, view, filters) {
  const titleView = view === 'titles';
  const categoryOptions = ['All items', 'Cars', 'Decals', 'Wheels', 'Boosts', 'Goal Explosions', 'Titles'];
  const actual = [...new Set(profile.items.map((item) => item.category))];
  const tabs = categoryOptions.filter((label) => label === 'All items' || actual.includes(label));
  const extra = actual.filter((label) => !tabs.includes(label)).sort();
  const available = titleView ? profile.items.filter((item) => item.category === 'Titles') : profile.items;
  const rarities = [...new Set(available.map((item) => item.rarity))].sort();
  return `<section class="collection" aria-labelledby="collection-heading">
    <div class="section-heading"><div><h2 id="collection-heading">${titleView ? 'Player titles' : 'Collection'}</h2><p>${titleView ? 'Browse the titles recorded in your inventory.' : 'Explore everything in your garage.'}</p></div><div class="view-toggle" role="group" aria-label="Collection layout"><button type="button" data-action="layout" data-layout="grid" aria-label="Grid view" aria-pressed="${filters.layout === 'grid'}">${icon('Grid2X2')}</button><button type="button" data-action="layout" data-layout="list" aria-label="List view" aria-pressed="${filters.layout === 'list'}">${icon('List')}</button></div></div>
    ${titleView ? '' : `<div class="tabs" role="group" aria-label="Item categories">${tabs.map((label) => `<button type="button" data-action="category" data-category="${esc(label)}" aria-pressed="${label === filters.category}">${esc(label)}</button>`).join('')}${extra.length ? `<label class="select-control more">${icon('ChevronDown')}<select id="extra-category" aria-label="More categories"><option value="">More</option>${extra.map((label) => `<option ${label === filters.category ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></label>` : ''}</div>`}
    <div class="toolbar">
      <label class="search">${icon('Search')}<input id="search" type="search" autocomplete="off" placeholder="${titleView ? 'Search titles…' : 'Search items…'}" value="${esc(filters.query)}" aria-label="${titleView ? 'Search titles' : 'Search items'}"></label>
      <label class="select-control rarity-select"><select id="rarity" aria-label="Filter by rarity"><option value="">All rarities</option>${rarities.map((rarity) => `<option ${filters.rarity === rarity ? 'selected' : ''}>${esc(rarity)}</option>`).join('')}</select>${icon('ChevronDown')}</label>
      <label class="select-control sort">${icon('ArrowDownUp')}<select id="sort" aria-label="Sort collection"><option value="original">File order</option><option value="name" ${filters.sort === 'name' ? 'selected' : ''}>Name A–Z</option><option value="quantity" ${filters.sort === 'quantity' ? 'selected' : ''}>Quantity</option><option value="rarity" ${filters.sort === 'rarity' ? 'selected' : ''}>Rarity</option></select>${icon('ChevronDown')}</label>
    </div>
    <div id="results">${results(profile, view, filters)}</div>
  </section>`;
}

export function results(profile, view, filters) {
  const search = filters.query.trim().toLowerCase();
  const category = view === 'titles' ? 'Titles' : filters.category;
  const items = profile.items.filter((item) =>
    (category === 'All items' || item.category === category) &&
    (!filters.rarity || item.rarity === filters.rarity) &&
    (!filters.painted || (item.paint && !/^(none|unpainted|default|0|no\s*paint)$/i.test(item.paint))) &&
    (!search || [item.name, item.category, item.rarity, item.paint, item.certification].some((field) => field.toLowerCase().includes(search))));
  if (filters.sort === 'name') items.sort((a, b) => a.name.localeCompare(b.name));
  if (filters.sort === 'quantity') items.sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name));
  if (filters.sort === 'rarity') items.sort((a, b) => a.rarity.localeCompare(b.rarity) || a.name.localeCompare(b.name));
  const pageSize = 12;
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.min(pages, filters.page);
  const start = (page - 1) * pageSize;
  return `<div class="results-meta"><span aria-live="polite">${number(items.length)} ${items.length === 1 ? 'entry' : 'entries'}</span>${filters.painted ? '<button type="button" class="clear-filter" data-action="painted">Painted only ×</button>' : ''}${profile.demo ? '' : `<button type="button" class="text-button export" data-action="export">${icon('Download')}Export CSV</button>`}</div>
    ${items.length ? `<div class="items ${filters.layout}">${items.slice(start, start + pageSize).map(itemCard).join('')}</div>` :
      `<div class="empty-state"><span class="stat-icon violet">${icon('Box')}</span><h3>${profile.items.length ? 'No matching items' : 'Your garage is empty'}</h3><p>${profile.items.length ? 'Try another search or clear the filters.' : 'Import an inventory to see your collection here.'}</p><button type="button" class="button outline" data-action="${profile.items.length ? 'clear' : 'update'}">${profile.items.length ? 'Clear filters' : 'Import inventory'}</button></div>`}
    ${pages > 1 ? `<nav class="pagination" aria-label="Collection pages">
      <button type="button" class="button outline" data-action="page" data-page="${page - 1}" ${page === 1 ? 'disabled' : ''}>${icon('ChevronLeft')}Previous</button><span>${page} / ${pages}</span><button type="button" class="button outline" data-action="page" data-page="${page + 1}" ${page === pages ? 'disabled' : ''}>Next${icon('ChevronRight')}</button>
    </nav>` : ''}`;
}

function itemCard(item) {
  const theme = rarityStyle[item.rarity] || 'neutral';
  return `<button type="button" class="item-card ${theme}" data-action="item" data-id="${esc(item.id)}">
    <span class="item-visual ${item.art ? 'with-art' : 'with-icon'}">${item.art ? `<img src="${art(item.art)}" alt="" loading="lazy" width="512" height="420">` : icon(categoryIcon[item.category] || 'Box')}
    ${item.quantity > 1 ? `<span class="quantity">×${number(item.quantity)}</span>` : ''}</span>
    <span class="item-copy"><span class="item-name">${esc(item.name)}</span><span class="item-sub">${esc(item.category)}${item.paint && !/^(none|default|unpainted|0)$/i.test(item.paint) ? ` <span aria-hidden="true">·</span> ${esc(item.paint)}` : ''}</span><span class="rarity"><span class="status-dot"></span>${esc(item.rarity)}</span></span>
  </button>`;
}

export function itemDetail(item) {
  const detail = [['Category', item.category], ['Rarity', item.rarity], ['Quantity', number(item.quantity)],
    ['Paint', item.paint], ['Certification', item.certification], ...item.details].filter(([, value]) => value);
  return `<div class="dialog-body">${item.art ? `<img class="dialog-art" alt="" src="${art(item.art)}">` : ''}
    <dl class="item-details">${detail.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
    ${item.raw.length ? `<details class="raw"><summary>Original file fields</summary><dl class="item-details">${item.raw.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value || '—')}</dd></div>`).join('')}</dl></details>` : ''}
  </div>`;
}
