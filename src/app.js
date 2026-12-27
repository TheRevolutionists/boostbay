import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import './styles.css';
import './academy.css';
import './ecosystem.css';
import Papa from 'papaparse';
import { icon } from './icons.js';
import { categories, feedUrl, maxFileSize, number, parseRanks, platforms } from './inventory.js';
import { demo } from './demo.js';
import { deleteProfile, loadProfiles, saveProfile } from './storage.js';
import { activity, collection, competitive, esc, header, hero, itemDetail, labels, rankOverview, results, stats } from './views.js';
import { preparePhoto } from './photos.js';
import { normalizePreset, presetParts } from '../service/index.js';
import { input, pane, title } from './ecosystem-views.js';
import { rankPlaylist, ranksFromText } from './rank-import.js';
import { newEditingKey, personalUrl, publishProfile, requestedProfile, sharedProfile, shareLink, unpublishProfile } from './sharing.js';
import { academyLabels, garageNav } from './academy-views.js';
import { createAcademy } from './academy.js';

const app = document.getElementById('app');
const freshFilters = () => ({ category: 'All items', query: '', rarity: '', sort: 'original', layout: 'grid', page: 1, painted: false, collectionScope: '' });
let filters = freshFilters();
let profiles = [demo];
let activeId = 'demo';
let activeView = viewFromUrl();
let navigationFilters = null;
let avatarDraft = '';
let toastTimer;
let priorFocus;
let refreshTimer;
let storageIssue = false;
let visitingProfile;
let shareError = '';
const refreshes = new Set();

app.insertAdjacentHTML('afterend', `<dialog id="modal" aria-labelledby="dialog-title"></dialog><div id="toast" role="status" aria-live="polite" hidden></div>`);
const modal = document.getElementById('modal');
const profile = () => visitingProfile || profiles.find((entry) => entry.id === activeId) || demo;
const garageView = () => filters.collectionScope === 'combined' ? { ...profile(), combined: true, items: profiles.filter((entry) => !entry.demo).flatMap((entry) =>
  entry.items.map((item) => ({ ...item, id: entry.id + '/' + item.id, account: entry.name }))) } : profile();
const academy = createAcademy({ announce, draw, openModal, activeView: () => activeView, getProfiles: () => profiles });

function viewFromUrl() {
  const hash = location.hash.slice(1);
  if (Object.hasOwn(labels, hash) || requestedProfile === null && Object.hasOwn(academyLabels, hash)) return hash;
  return requestedProfile === null ? 'dashboard' : 'overview';
}

function siteFooter() {
  return `<footer class="footer shell"><span>THE GODFATHER’S ACADEMY</span><small>An independent Rocket League companion. Rocket League and associated marks belong to Epic Games and Psyonix.</small><button type="button" class="text-button" data-action="help">${icon('CircleHelp')}Garage help</button></footer>`;
}

const companion = (view) => requestedProfile === null && view !== 'consigliere' ? `<a class="eco-float" href="#consigliere" aria-label="Open The Consigliere">${icon('MessageCircle')}<span>Consigliere</span></a>` : '';

function draw() {
  if (requestedProfile !== null && !visitingProfile) {
    app.innerHTML = `<main class="shell"><div class="empty-state profile-status"><span class="stat-icon violet">${icon('Globe')}</span><h1>${shareError ? 'Profile unavailable' : 'Loading profile…'}</h1>${shareError ? `<p role="alert">${esc(shareError)}</p><a class="button primary" href="${esc(personalUrl)}">Open The Academy</a>` : ''}</div></main>`;
    return;
  }
  if (Object.hasOwn(academyLabels, activeView)) {
    app.innerHTML = `${academy.top(activeView)}<main class="shell" id="main" tabindex="-1">${academy.body(activeView)}</main>${siteFooter()}${companion(activeView)}`;
    return;
  }
  const entry = profile();
  const overview = activeView === 'overview';
  const ranks = activeView === 'competitive';
  const presets = activeView === 'presets';
  const subheading = ranks ? 'Playlist ranks and rating history' : 'Browse and filter your collection';
  app.innerHTML = `${entry.shared ? header(entry, profiles, activeView) : academy.top(activeView)}
    <main class="shell" id="main" tabindex="-1">
      ${entry.shared ? '' : `<div class="garage-toolbar">${garageNav(activeView)}${header(entry, profiles, activeView, true)}</div>`}
      ${storageIssue ? '<p class="storage-warning" role="status">Browser storage is unavailable. The Garage uses IndexedDB to save your collection.</p>' : ''}
      ${presets ? presetGallery(entry) : `${overview ? `${hero(entry)}${stats(entry)}${publicAchievements(entry)}` : `<div class="page-heading">${entry.shared ? `<a href="#overview">${icon('ChevronLeft')}Legacy</a>` : ''}<h1>${esc(labels[activeView])}</h1><p>${subheading}</p></div>`}
      <div class="dashboard ${ranks ? 'competitive-page' : ''}">
        ${ranks ? `<div>${entry.shared ? '' : academy.rankSearch(entry)}<div id="rank-main">${rankOverview(entry)}${competitive(entry, true, refreshes.has(entry.id))}</div><a class="button outline" href="#ledger" ${entry.shared ? 'hidden' : ''}>Open rating history in The Ledger</a></div>` : collection(garageView(), activeView, filters)}
        <aside id="dashboard-side" class="sidebar" aria-label="Garage updates">${ranks ? '' : competitive(entry, false, refreshes.has(entry.id))}${activity(entry)}</aside>
      </div>`}
    </main>
    ${siteFooter()}${companion(activeView)}`;
}

function updateResults() {
  const target = document.getElementById('results');
  if (target) {
    target.innerHTML = results(garageView(), activeView, filters);
  }
}

function updateRanks() {
  const rankMain = document.getElementById('rank-main');
  const side = document.getElementById('dashboard-side');
  const entry = profile();
  if (rankMain) rankMain.innerHTML = rankOverview(entry) + competitive(entry, true, refreshes.has(entry.id));
  if (side) side.innerHTML = (rankMain ? '' : competitive(entry, false, refreshes.has(entry.id))) + activity(entry);
}

function announce(message) {
  const toast = document.getElementById('toast');
  clearTimeout(toastTimer);
  toast.hidden = false;
  toast.textContent = message;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 5500);
}

function openModal(title, contents) {
  const wasOpen = modal.open;
  if (!wasOpen) priorFocus = document.activeElement;
  modal.innerHTML = `<div class="dialog-heading"><h2 id="dialog-title">${esc(title)}</h2><button type="button" class="icon-button" data-action="close" aria-label="Close dialog">${icon('X')}</button></div>${contents}`;
  if (!wasOpen) modal.showModal();
  (modal.querySelector('[autofocus]') || modal.querySelector('.icon-button'))?.focus();
}

const formError = '<p class="form-error" role="alert" hidden></p>';
const footer = (label) => `<div class="dialog-footer"><button type="button" class="button outline" data-action="close">Cancel</button><button class="button primary" type="submit">${esc(label)}</button></div>`;

function platformOptions(selected = 'epic') {
  return Object.entries(platforms).map(([id, label]) => `<option value="${id}" ${id === selected ? 'selected' : ''}>${esc(label)}</option>`).join('');
}

function profileFields(entry = {}) {
  return `<label>Rocket League name<input name="name" autocomplete="off" maxlength="80" required value="${esc(entry.name)}" placeholder="Your display name" autofocus></label>
    <div class="form-row"><label>Platform<select name="platform">${platformOptions(entry.platform)}</select></label>
    <label>Tracker identifier <span class="optional">Optional</span><input name="handle" maxlength="120" value="${esc(entry.handle)}" placeholder="Platform handle or ID"></label></div>`;
}

const garageButton = (command, name, symbol, id = '') => `<button type="button" class="button outline" data-action="${command}" data-id="${esc(id)}">${icon(symbol)}${esc(name)}</button>`;
const colorLabels = { bluePrimary: 'Blue team primary', blueAccent: 'Blue team accent', orangePrimary: 'Orange team primary', orangeAccent: 'Orange team accent' };

function manualItem(id) {
  const entry = profile();
  if (entry.shared) return;
  if (entry.demo) return manageDialog(true, 'item');
  const row = entry.items.find((item) => item.id === id) || {};
  const attributes = new Map(row.details || []);
  const options = [...new Set([...categories, row.category].filter(Boolean))];
  openModal(row.id ? 'Edit garage item' : 'Add garage item', `<form data-form="item-edit" data-id="${esc(row.id)}"><div class="dialog-body eco-dialog">
    ${input('name', 'Item name', 'maxlength="150" required autofocus', row.name)}<div class="eco-fields">
    <label>Category<select name="category">${options.map((category) => `<option ${(row.category || (activeView === 'titles' ? 'Titles' : 'Cars')) === category ? 'selected' : ''}>${esc(category)}</option>`).join('')}</select></label>
    ${input('rarity', 'Rarity', 'maxlength="90"', row.rarity)}${input('paint', 'Paint', 'maxlength="70"', row.paint)}
    ${input('certification', 'Certification', 'maxlength="90"', row.certification)}${input('quantity', 'Quantity', 'type="number" min="1" max="99999" required', row.quantity || 1)}
    ${input('series', 'Series or collection', 'maxlength="100"', attributes.get('Series'))}
    ${input('acquired', 'Acquired on', 'type="date"', attributes.get('Acquisition date'))}<label>Item photo<input name="photo" type="file" accept="image/jpeg,image/png,image/webp,image/avif"></label>
    </div><label>Notes<textarea name="notes" rows="3" maxlength="450">${esc(attributes.get('Notes'))}</textarea></label>
    <div class="eco-controls"><label class="eco-checkbox"><input type="checkbox" name="favorite" ${row.favorite ? 'checked' : ''}> Favorite</label>
    <label class="eco-checkbox"><input type="checkbox" name="wishlist" ${row.wishlist ? 'checked' : ''}> Wishlist</label></div>${formError}
    ${row.id ? garageButton('item-remove', 'Remove item', 'Trash2', row.id) : ''}</div>${footer('Save item')}</form>`);
}

function publicAchievements(entry) {
  const data = entry.legacy || (!entry.demo && !entry.shared ? academy.legacy(entry) : null);
  if (!data || !(data.games || data.practiceDays || data.matchReady)) return '';
  return pane(entry.shared ? 'Self-reported accomplishments' : 'Legacy overview', `<div class="eco-metrics">${[
    ['Games recorded', data.games], ['Wins–losses', `${data.wins}–${data.losses}`], ['Practice days', data.practiceDays], ['Match-ready skills', data.matchReady],
  ].map(([label, value]) => `<div class="eco-metric"><small>${label}</small><strong>${value}</strong></div>`).join('')}</div>`, 'Award', 'eco-garage-summary');
}

function presetGallery(entry) {
  return `${title('Car presets', 'Save car builds, team colors, and screenshots.', entry.shared ? '' : garageButton('preset', 'New preset', 'Plus'))}
    <div class="eco-grid eco-skill-grid">${(entry.presets || []).map((row) => pane(row.title, `
      ${row.photo ? `<img class="eco-preset-photo" src="${esc(row.photo)}" alt="${esc(row.title)} screenshot" loading="lazy">` : ''}
      <dl class="item-details">${Object.entries(row.parts).filter(([, value]) => value).map(([key, value]) => `<div><dt>${presetParts[key]}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
      <div class="eco-controls">${Object.entries(row.colors).filter(([, color]) => color).map(([key, color]) => `<span class="eco-swatch" title="${colorLabels[key]} ${esc(color)}" style="--swatch:${esc(color)}" aria-label="${colorLabels[key]} ${esc(color)}"></span>`).join('')}</div>
      ${entry.shared ? '' : garageButton('preset', 'Edit preset', 'Settings', row.id)}`, 'CarFront')).join('') ||
    '<p class="eco-empty">This garage has no saved presets yet.</p>'}</div>`;
}

function presetDialog(id) {
  const entry = profile();
  if (entry.shared) return;
  if (entry.demo) return manageDialog(true, 'preset');
  const row = entry.presets?.find((preset) => preset.id === id) || {};
  openModal(row.id ? 'Edit car preset' : 'New car preset', `<form data-form="preset" data-id="${esc(row.id)}"><div class="dialog-body eco-dialog">
    ${input('title', 'Preset name', 'required maxlength="80" autofocus', row.title)}<div class="eco-fields">${Object.entries(presetParts).map(([key, label]) => input(key, label, 'maxlength="80"', row.parts?.[key])).join('')}
    ${Object.entries(colorLabels).map(([key, label]) => input(key, label, 'type="color"', row.colors?.[key] || (key.startsWith('blue') ? '#24457c' : '#a5461e'))).join('')}
    </div><label>Screenshot<input name="photo" type="file" accept="image/jpeg,image/png,image/webp,image/avif"></label>${row.photo ? '<label class="eco-checkbox"><input type="checkbox" name="removePhoto"> Remove current screenshot</label>' : ''}
    ${row.id ? garageButton('preset-remove', 'Remove preset', 'Trash2', row.id) : ''}${formError}</div>${footer('Save preset')}</form>`);
}

function manageDialog(create = false, next = '') {
  const entry = create ? {} : profile();
  avatarDraft = entry.avatar || '';
  openModal(create ? 'Create player profile' : 'Edit player profile', `<form data-form="profile" data-create="${create}" data-next="${next}"><div class="dialog-body">
    ${profileFields(entry)}
    <label>Bio <span class="optional">Optional</span><textarea name="bio" rows="3" maxlength="280" placeholder="Tell players about your garage">${esc(entry.bio)}</textarea></label>
    <div class="avatar-form"><span id="avatar-preview" class="avatar profile-avatar">${avatarDraft ? `<img src="${esc(avatarDraft)}" alt="Profile photo">` : icon('UserRound')}</span>
      <label class="button outline image-picker">${icon('ImagePlus')} Choose profile photo<input type="file" id="avatar-photo" aria-label="Profile photo" accept="image/jpeg,image/png,image/webp,image/avif"></label>
      <button type="button" class="text-button" data-action="remove-avatar" ${avatarDraft ? '' : 'hidden'}>${icon('Trash2')}Remove photo</button>
    </div>${formError}
    ${create ? '' : '<button type="button" class="text-button danger" data-action="delete-confirm">Remove this profile</button>'}
    </div>${footer(create ? 'Create profile' : 'Save profile')}</form>`);
}

function avatarPreview() {
  document.getElementById('avatar-preview').innerHTML = avatarDraft ? `<img src="${esc(avatarDraft)}" alt="Profile photo">` : icon('UserRound');
  modal.querySelector('[data-action="remove-avatar"]').hidden = !avatarDraft;
}

function shareDialog() {
  const entry = profile();
  if (entry.demo || entry.shared) return;
  const saved = entry.shareSettings || { inventory: true, ranks: true, photos: false };
  openModal('Share player profile', `<form data-form="share"><div class="dialog-body">
    <p>Anyone with the link can view the player name, platform, Tracker identifier, bio, and profile photo. Choose what else to share.</p>
    <div class="share-options">
      <label><input type="checkbox" name="inventory" ${saved.inventory ? 'checked' : ''}>Collection and titles</label>
      <label><input type="checkbox" name="ranks" ${saved.ranks ? 'checked' : ''}>Current rank snapshot</label>
      <label><input type="checkbox" name="photos" ${saved.photos ? 'checked' : ''}>Item photos you added</label>
      <label><input type="checkbox" name="presets" ${saved.presets ? 'checked' : ''}>Car presets and screenshots</label>
      <label><input type="checkbox" name="legacy" ${saved.legacy ? 'checked' : ''}>Self-reported match and practice totals</label>
    </div>
    ${entry.sharedAt ? `<label>Public profile link<div class="link-field"><input id="public-link" value="${esc(shareLink(entry.id))}" readonly aria-label="Public profile link"><button type="button" class="button outline" data-action="copy-share">${icon('Copy')}Copy</button></div></label><div class="share-links"><a class="text-button" href="${esc(shareLink(entry.id))}" target="_blank" rel="noopener noreferrer">${icon('ExternalLink')}Open public profile</a><button type="button" class="text-button danger" data-action="unpublish-confirm">${icon('Trash2')}Unpublish</button></div>` : ''}
    ${formError}</div>${footer(entry.sharedAt ? 'Update public profile' : 'Publish profile')}</form>`);
}

async function copyLink(url) {
  try {
    await navigator.clipboard.writeText(url);
    announce('Profile link copied.');
  } catch {
    openModal('Profile link', `<div class="dialog-body"><label>Copy this link<input readonly value="${esc(url)}" autofocus></label></div>`);
    modal.querySelector('input').select();
  }
}

async function replaceItemPhoto(id, photo) {
  const entry = profile();
  if (entry.demo || entry.shared) return;
  const items = entry.items.map((item) => item.id === id ? { ...item, photo } : item);
  const item = items.find((candidate) => candidate.id === id);
  if (!item) return;
  await keep({ ...entry, items });
  updateResults();
  openModal(item.name, itemDetail(item, true));
  announce(photo ? 'Item photo saved.' : 'Item photo removed.');
}

const standardPlaylists = ['Ranked Doubles', 'Ranked Standard', 'Ranked Duel'];

function rankDialog(showImport = false) {
  const entry = profile();
  const rows = [...entry.ranks];
  for (const playlist of standardPlaylists) {
    if (!rows.some((row) => row.playlist.toLowerCase() === playlist.toLowerCase())) rows.push({ playlist, rank: '', mmr: '', division: '' });
  }
  openModal('Rank settings', `<form data-form="ranks">
    <div class="dialog-body">
      <p>Save a snapshot for any playlist, or connect an authorized JSON rank feed to refresh ranks every minute while this garage is open.</p>
      <details class="rank-capture" ${showImport ? 'open' : ''}>
        <summary>Import from Rocket League</summary>
        <p>Open your official profile, choose Current Season, and capture the playlist cards. You can also paste their text below.</p>
        <div class="rank-import">
          <a class="button outline" href="https://www.rocketleague.com/signin" target="_blank" rel="noopener noreferrer">${icon('ExternalLink')}Open official profile</a>
          <label class="button outline image-picker">${icon('ImagePlus')}Read a screenshot<input type="file" id="rank-image" accept="image/png,image/jpeg,image/webp" aria-label="Rank screenshot"></label>
        </div>
        <label>Paste playlist stats<textarea id="rank-paste" rows="3" maxlength="24000" placeholder="Ranked Doubles, Champion II, Division 2, Skill Rating 1107"></textarea></label>
        <button type="button" class="text-button" data-action="parse-rank-text">${icon('FileUp')}Read pasted ranks</button>
        <p class="rank-capture-status" role="status"></p>
      </details>
      <label>Authorized rank feed <span class="optional">Optional</span><input name="feed" type="url" maxlength="1000" value="${esc(entry.feed)}" placeholder="https://example.com/ranks.json"></label>
      <div class="rank-import"><button type="button" class="button outline" data-action="choose-ranks">${icon('FileUp')}Load ranks JSON</button><input type="file" id="rank-file" accept=".json,application/json" hidden><a class="text-button" href="${import.meta.env.BASE_URL}examples/ranks.json" download>Example JSON</a></div>
      <div id="rank-fields">${rows.map((row) => rankFields(row)).join('')}</div>
      <button type="button" class="text-button" data-action="add-rank">${icon('Plus')}Add a playlist</button>
      ${formError}
    </div>${footer('Save rank settings')}
  </form>`);
}

function rankFields(row = {}) {
  return `<div class="rank-form-row"><label>Playlist<input name="playlist" maxlength="100" value="${esc(row.playlist)}" placeholder="Ranked Doubles"></label><label>Rank<input name="rank" maxlength="100" value="${esc(row.rank)}" placeholder="Champion II"></label><label>Division<input name="division" maxlength="40" value="${esc(row.division)}" placeholder="III"></label><label>MMR<input name="mmr" type="number" min="0" max="100000" step="1" value="${esc(row.mmr)}"></label>
    <div class="rank-extra-inputs"><label>Matches<input name="matches" type="number" min="0" max="1000000" step="1" value="${esc(row.matches)}"></label><label>Win streak<input name="winStreak" type="number" min="0" max="1000000" step="1" value="${esc(row.winStreak)}"></label></div></div>`;
}

function draftRanks(form) {
  return Array.from(form.querySelectorAll('.rank-form-row'), (row) =>
    Object.fromEntries(Array.from(row.querySelectorAll('input'), (input) => [input.name, input.value.trim()])));
}

function fillCapturedRanks(form, incoming) {
  if (!incoming.length) throw new Error('No playlist ranks found. Use a clear screenshot that includes the playlist names and ranks, or paste the playlist cards.');
  const rows = new Map(draftRanks(form).filter((row) => row.playlist).map((row) => [rankPlaylist(row.playlist).toLowerCase(), row]));
  for (const row of incoming) {
    const id = rankPlaylist(row.playlist).toLowerCase();
    rows.set(id, { ...rows.get(id), ...row });
  }
  form.querySelector('#rank-fields').innerHTML = [...rows.values()].slice(0, 100).map(rankFields).join('');
  form.querySelector('.rank-capture-status').textContent = `${incoming.length} ${incoming.length === 1 ? 'playlist read' : 'playlists read'}. Check the values below, then save.`;
  formMessage(form, '');
}

function formMessage(form, message) {
  const target = form.querySelector('.form-error');
  target.hidden = !message;
  target.textContent = message;
}

function log(entry, kind, title, detail) {
  return [{ kind, title, detail, date: new Date().toISOString() }, ...entry.activity].slice(0, 30);
}

async function keep(entry) {
  await saveProfile(entry);
  const existing = profiles.some((profile) => profile.id === entry.id);
  profiles = existing ? profiles.map((profile) => profile.id === entry.id ? entry : profile) : [...profiles, entry];
}

function useProfile(id) {
  if (!profiles.some((item) => item.id === id)) return;
  activeId = id;
  try { localStorage.setItem('boostbay-profile', id); } catch { /* IndexedDB remains available independently. */ }
  filters = freshFilters();
  draw();
  scheduleRefresh();
}

function navigate(view, overrides = {}) {
  navigationFilters = overrides;
  if (viewFromUrl() === view && activeView === view) {
    filters = { ...freshFilters(), ...overrides };
    navigationFilters = null;
    draw();
  } else location.hash = view;
}

function accountFields(values) {
  const name = String(values.get('name')).trim();
  const platform = String(values.get('platform'));
  if (!name || !Object.hasOwn(platforms, platform)) throw new Error('Enter a Rocket League name and platform.');
  return { name, platform, handle: String(values.get('handle') || '').trim() };
}

async function saveRanks(form, values, entry) {
  let feed;
  try { feed = feedUrl(String(values.get('feed') || '')); }
  catch { throw new Error('Enter a valid HTTPS rank feed URL with no username, password, or fragment.'); }
  const rows = draftRanks(form)
    .filter((row) => row.rank || row.mmr || row.division);
  const ranks = rows.length ? parseRanks(rows) : [];
  const changed = JSON.stringify(ranks) !== JSON.stringify(entry.ranks);
  const newFeed = feed !== (entry.feed || '');
  await keep({ ...entry, feed, ranks, feedChecked: newFeed ? null : entry.feedChecked, feedError: newFeed ? '' : entry.feedError,
    ranksDate: changed && ranks.length ? new Date().toISOString() : entry.ranksDate,
    activity: changed ? log(entry, 'rank', 'Rank snapshot updated', `${ranks.length} playlists`) : entry.activity,
  });
  updateRanks();
  scheduleRefresh();
  if (changed && ranks.length) {
    try { await academy.recordRankSnapshot(entry, ranks, form.dataset.rankSource || 'manual'); }
    catch { return announce('Garage ranks saved. The Ledger could not sync the snapshot.'); }
  }
  announce('Rank settings saved.');
}

async function refreshRanks(id = activeId) {
  const initial = profiles.find((entry) => entry.id === id);
  if (!initial?.feed || refreshes.has(id)) return;
  refreshes.add(id);
  if (id === activeId && !modal.open) updateRanks();
  let ranks;
  let error = '';
  try {
    const response = await fetch(initial.feed, { credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error(`Rank feed returned HTTP ${response.status}.`);
    ranks = parseRanks(await response.json());
  } catch (issue) {
    error = issue instanceof TypeError || issue instanceof SyntaxError || issue.name === 'TimeoutError'
      ? 'Rank feed could not load. Check its URL, JSON, and browser access settings.'
      : issue.message;
  }

  try {
    const existing = profiles.find((entry) => entry.id === id);
    if (!existing || existing.feed !== initial.feed) return;
    if (error) {
      await keep({ ...existing, feedError: error });
      return;
    }
    const changes = ranks.filter((row) => {
      const prior = existing.ranks.find((old) => old.playlist.toLowerCase() === row.playlist.toLowerCase());
      return !prior || prior.rank !== row.rank || prior.division !== row.division || prior.mmr !== row.mmr;
    });
    await keep({
      ...existing, ranks, ranksDate: new Date().toISOString(), feedChecked: new Date().toISOString(), feedError: '',
      activity: changes.length ? log(existing, 'rank', changes.length === 1 ? `${changes[0].playlist} · ${changes[0].rank}` : 'Playlist ranks refreshed',
        changes.length === 1 && changes[0].mmr !== null ? `${number(changes[0].mmr)} MMR` : `${changes.length} updated`) : existing.activity,
    });
  } catch {
    announce('Rank data loaded, but the browser could not save it.');
  } finally {
    refreshes.delete(id);
    if (id === activeId && !modal.open) updateRanks();
    if (id === activeId && profile().feed && profile().feed !== initial.feed) void refreshRanks(id);
  }
}

function scheduleRefresh() {
  clearInterval(refreshTimer);
  if (!profile().feed) return;
  void refreshRanks();
  refreshTimer = setInterval(() => { if (!document.hidden) void refreshRanks(); }, 60000);
}

function exportCollection(entry) {
  const fields = ['Name', 'Category', 'Rarity', 'Paint', 'Certification', 'Quantity', 'Account', 'Favorite', 'Wishlist'];
  const extras = [...new Set(entry.items.flatMap((item) => item.details.map(([label]) => label)))];
  const data = entry.items.map((item) => {
    const details = new Map(item.details);
    return [item.name, item.category, item.rarity, item.paint, item.certification, item.quantity, item.account || entry.name,
      item.favorite ? 'Yes' : '', item.wishlist ? 'Yes' : '', ...extras.map((label) => details.get(label) || '')];
  });
  const url = URL.createObjectURL(new Blob([Papa.unparse({ fields: [...fields, ...extras], data }, { escapeFormulae: true })], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'garage-inventory.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  announce('Inventory CSV downloaded.');
}

const actions = {
  'item-edit': (button) => manualItem(button.dataset.id),
  'item-remove': (button) => openModal('Remove garage item?', `<form data-form="item-remove" data-id="${esc(button.dataset.id)}"><div class="dialog-body"><p>This item will be removed from your garage.</p>${formError}</div>${footer('Remove item')}</form>`),
  preset: (button) => presetDialog(button.dataset.id),
  'preset-remove': (button) => openModal('Remove preset?', `<form data-form="preset-remove" data-id="${esc(button.dataset.id)}"><div class="dialog-body"><p>This preset will be removed from your garage.</p>${formError}</div>${footer('Remove preset')}</form>`),
  switch: (button) => useProfile(button.dataset.id),
  profile: () => manageDialog(),
  'create-profile': () => manageDialog(true),
  share: shareDialog,
  'copy-share': () => void copyLink(shareLink(profile().id)),
  'copy-view': () => void copyLink(shareLink(profile().id)),
  'remove-avatar': () => { avatarDraft = ''; avatarPreview(); },
  'remove-item-photo': (button) => {
    void replaceItemPhoto(button.dataset.id, '').catch((error) => { modal.querySelector('.photo-error').textContent = error.message; });
  },
  'unpublish-confirm': () => openModal('Unpublish profile?', `<form data-form="unpublish"><div class="dialog-body"><p>The public link will stop working. You can publish again from this browser at any time.</p>${formError}</div>${footer('Unpublish profile')}</form>`),
  ranks: () => rankDialog(),
  'capture-ranks': () => rankDialog(true),
  'parse-rank-text': (button) => {
    const form = button.closest('form');
    try { fillCapturedRanks(form, ranksFromText(form.querySelector('#rank-paste').value)); }
    catch (error) { form.querySelector('.rank-capture-status').textContent = error.message; }
  },
  refresh: () => void refreshRanks(),
  export: () => exportCollection(garageView()),
  close: () => modal.close(),
  'choose-ranks': () => document.getElementById('rank-file').click(),
  'add-rank': () => {
    const fields = document.getElementById('rank-fields');
    if (fields.children.length >= 100) return;
    fields.insertAdjacentHTML('beforeend', rankFields());
    fields.lastElementChild.querySelector('input').focus();
  },
  'delete-confirm': () => openModal('Remove profile?', `<form data-form="delete"><div class="dialog-body"><p>Remove the saved inventory, ranks, and activity for <strong>${esc(profile().name)}</strong> from this browser.${profile().sharedAt ? ' The public link will also stop working.' : ''}</p>${formError}</div>${footer('Remove profile')}</form>`),
  category: (button) => { filters.category = button.dataset.category; filters.page = 1; draw(); },
  layout: (button) => { filters.layout = button.dataset.layout; draw(); document.querySelector(`[data-layout="${filters.layout}"]`)?.focus(); },
  page: (button) => { filters.page = Number(button.dataset.page); updateResults(); document.querySelector('.item-card')?.focus(); },
  clear: () => { filters = { ...freshFilters(), layout: filters.layout }; draw(); },
  painted: () => { filters.painted = false; filters.page = 1; updateResults(); },
  item: (button) => {
    const current = garageView();
    const item = current.items.find((item) => item.id === button.dataset.id);
    if (item) openModal(item.name, itemDetail(item, !current.demo && !current.shared && !current.combined));
  },
  help: () => openModal('Garage help', '<div class="dialog-body"><p>Create a Rocket League player profile, then use Add item to record items, titles, photos, and wishlists. Use Presets to save car builds and Share profile to publish the sections you choose.</p><p>The Garage saves to this browser. Private training and Ledger progress can sync when you sign in.</p></div>'),
};

document.addEventListener('click', (event) => {
  if (event.target.closest('.skip-link')) {
    event.preventDefault();
    document.getElementById('main')?.focus();
    return;
  }
  if (academy.handleAction(event)) return;
  const action = event.target.closest('[data-action]');
  if (action?.dataset.action && actions[action.dataset.action]) {
    actions[action.dataset.action](action);
    return;
  }
  const shortcut = event.target.closest('a[data-category], a[data-painted]');
  if (shortcut && !(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) {
    event.preventDefault();
    navigate('inventory', { category: shortcut.dataset.category || 'All items', painted: Boolean(shortcut.dataset.painted) });
  }
  if (!event.target.closest('.profile-menu')) document.querySelector('.profile-menu[open]')?.removeAttribute('open');
});

document.addEventListener('submit', (event) => {
  if (!event.target.matches('form[data-academy-form], form[data-eco-form]')) return;
  event.preventDefault();
  void academy.submit(event.target);
});

document.addEventListener('input', (event) => {
  if (event.target.id !== 'search') return;
  filters.query = event.target.value;
  filters.page = 1;
  updateResults();
});

document.addEventListener('change', async (event) => {
  const { id, value, files } = event.target;
  void academy.change(event);
  if (id === 'rank-image') {
    if (!files[0]) return;
    const input = event.target;
    const form = input.closest('form');
    const status = form.querySelector('.rank-capture-status');
    const submit = form.querySelector('[type="submit"]');
    input.disabled = true;
    submit.disabled = true;
    status.textContent = 'Preparing the screenshot reader…';
    try {
      const { readRankScreenshot } = await import('./rank-ocr.js');
      const ranks = await readRankScreenshot(files[0], (message) => { status.textContent = message; });
      if (form.isConnected && modal.open) {
        fillCapturedRanks(form, ranks);
        form.dataset.rankSource = 'screenshot';
      }
    } catch (error) {
      status.textContent = error.message || 'The screenshot could not be read.';
    } finally {
      input.disabled = false;
      input.value = '';
      submit.disabled = false;
    }
    return;
  }
  if (id === 'avatar-photo' || id === 'item-photo') {
    if (!files[0]) return;
    const input = event.target;
    const form = input.closest('form');
    const submit = form?.querySelector('[type="submit"]');
    input.disabled = true;
    if (submit) submit.disabled = true;
    try {
      const photo = await preparePhoto(files[0], id === 'avatar-photo' ? 256 : 440);
      if (!input.isConnected || !modal.open) return;
      if (id === 'item-photo') await replaceItemPhoto(input.dataset.id, photo);
      else {
        avatarDraft = photo;
        avatarPreview();
        formMessage(form, '');
      }
    } catch (error) {
      if (!input.isConnected) return;
      if (form) formMessage(form, error.message);
      else modal.querySelector('.photo-error').textContent = error.message;
    } finally {
      input.disabled = false;
      input.value = '';
      if (submit) submit.disabled = false;
    }
    return;
  }
  if (id === 'rank-file') {
    const form = event.target.closest('form');
    try {
      if (!files[0]) return;
      if (files[0].size > maxFileSize) throw new Error('The rank file exceeds the 20 MB limit.');
      const rows = parseRanks(JSON.parse(await files[0].text()));
      if (!form.isConnected) return;
      document.getElementById('rank-fields').innerHTML = rows.map(rankFields).join('');
      formMessage(form, '');
    } catch (error) {
      formMessage(form, error instanceof SyntaxError ? 'The rank file contains invalid JSON.' : error.message);
    }
    return;
  }
  if (id === 'extra-category') {
    filters.category = value || 'All items';
    filters.page = 1;
    draw();
    return;
  }
  if (id === 'collection-scope') {
    filters.collectionScope = value;
    filters.category = 'All items';
    filters.rarity = '';
    filters.page = 1;
    draw();
    document.getElementById(id)?.focus();
    return;
  }
  if (id !== 'rarity' && id !== 'sort') return;
  filters[id] = value;
  filters.page = 1;
  updateResults();
});

document.addEventListener('error', (event) => {
  if (!(event.target instanceof HTMLImageElement)) return;
  const fallback = event.target.dataset.imageFallback;
  if (!fallback) return;
  event.target.dataset.failedSource = event.target.getAttribute('src') || '';
  delete event.target.dataset.imageFallback;
  event.target.src = fallback;
  if (event.target.closest('dialog')) {
    modal.querySelector('[data-image-source]')?.remove();
    const caption = modal.querySelector('.photo-caption span');
    if (caption) caption.textContent = 'Category illustration';
  }
}, true);

modal.addEventListener('close', () => {
  academy.stopTimer();
  if (priorFocus?.isConnected) priorFocus.focus();
  else document.querySelector('.profile-menu summary')?.focus();
});

modal.addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;
  if (!form.dataset.form) return;
  const submit = form.querySelector('[type="submit"]');
  if (submit.disabled) return;
  const entry = profile();
  submit.disabled = true;
  formMessage(form, '');
  try {
    const values = new FormData(form);
    if (form.dataset.form === 'item-edit') {
      const row = entry.items.find((item) => item.id === form.dataset.id);
      const name = String(values.get('name')).trim();
      if (entry.shared || entry.demo || !name) throw new Error('Add an item name and select a saved profile.');
      const detail = new Map(row?.details || []);
      for (const [label, key] of [['Series', 'series'], ['Acquisition date', 'acquired'], ['Notes', 'notes']]) {
        const value = String(values.get(key) || '').trim();
        if (value) detail.set(label, value);
        else detail.delete(label);
      }
      const photo = values.get('photo');
      const item = { ...row, id: row?.id || crypto.randomUUID(), name, category: String(values.get('category')), quantity: Number(values.get('quantity')),
        paint: String(values.get('paint')).trim(), rarity: String(values.get('rarity')).trim() || 'Unspecified', raw: row?.raw || [],
        certification: String(values.get('certification')).trim(), favorite: values.has('favorite'), wishlist: values.has('wishlist'),
        details: [...detail], photo: photo.size ? await preparePhoto(photo) : row?.photo || '' };
      const items = row ? entry.items.map((candidate) => candidate.id === row.id ? item : candidate) : [item, ...entry.items];
      await keep({ ...entry, items, activity: log(entry, 'inventory', row ? 'Item edited' : 'Item added', name) });
      draw();
      announce('Garage item saved.');
    }
    if (form.dataset.form === 'item-remove') {
      await keep({ ...entry, items: entry.items.filter((item) => item.id !== form.dataset.id) });
      draw();
      announce('Garage item removed.');
    }
    if (form.dataset.form === 'preset') {
      const record = entry.presets?.find((item) => item.id === form.dataset.id);
      const file = values.get('photo');
      const next = normalizePreset({ id: record?.id || crypto.randomUUID(), title: values.get('title'),
        colors: Object.fromEntries(Object.keys(colorLabels).map((key) => [key, values.get(key)])),
        parts: Object.fromEntries(Object.keys(presetParts).map((key) => [key, values.get(key)])),
        photo: file.size ? await preparePhoto(file, 560) : values.has('removePhoto') ? '' : record?.photo });
      if (!next) throw new Error('Enter a preset name.');
      await keep({ ...entry, presets: [next, ...(entry.presets || []).filter((preset) => preset.id !== next.id)] });
      navigate('presets');
      announce('Car preset saved.');
    }
    if (form.dataset.form === 'preset-remove') {
      await keep({ ...entry, presets: (entry.presets || []).filter((row) => row.id !== form.dataset.id) });
      draw();
      announce('Car preset removed.');
    }
    if (form.dataset.form === 'profile') {
      const create = form.dataset.create === 'true';
      const initial = create ? { id: crypto.randomUUID(), items: [], ranks: [], activity: [] } : entry;
      const updated = { ...initial, ...accountFields(values), bio: String(values.get('bio') || '').trim(), avatar: avatarDraft };
      await keep(updated);
      if (create) {
        useProfile(updated.id);
        navigate(form.dataset.next === 'preset' ? 'presets' : form.dataset.next === 'item' ? 'inventory' : 'overview');
        if (form.dataset.next === 'preset') presetDialog();
        if (form.dataset.next === 'item') manualItem();
      } else draw();
      announce(create ? 'Player profile created.' : 'Player profile saved.');
    }
    if (form.dataset.form === 'share') {
      const settings = { inventory: values.has('inventory'), ranks: values.has('ranks'), photos: values.has('photos') && values.has('inventory'),
        presets: values.has('presets'), legacy: values.has('legacy') };
      const keyed = entry.shareKey ? entry : { ...entry, shareKey: newEditingKey() };
      if (!entry.shareKey) await keep(keyed);
      const { updatedAt } = await publishProfile({ ...keyed, legacy: academy.legacy(keyed) }, settings);
      await keep({ ...profile(), sharedAt: updatedAt, shareSettings: settings });
      shareDialog();
      announce(entry.sharedAt ? 'Public profile updated.' : 'Public profile published. Your link is ready.');
    }
    if (form.dataset.form === 'unpublish') {
      await unpublishProfile(entry).catch((error) => { if (error.status !== 404) throw error; });
      await keep({ ...profile(), sharedAt: null });
      shareDialog();
      announce('Public profile unpublished.');
    }
    if (form.dataset.form === 'ranks') await saveRanks(form, values, entry);
    if (form.dataset.form === 'delete') {
      if (entry.sharedAt) await unpublishProfile(entry).catch((error) => { if (error.status !== 404) throw error; });
      await deleteProfile(entry.id);
      profiles = profiles.filter((item) => item.id !== entry.id);
      useProfile('demo');
      announce('Saved garage removed.');
    }
    if (form.isConnected) modal.close();
  } catch (error) {
    formMessage(form, error.message || 'This garage could not be saved.');
  } finally {
    submit.disabled = false;
  }
});

window.addEventListener('hashchange', () => {
  activeView = viewFromUrl();
  filters = { ...freshFilters(), ...navigationFilters, layout: filters.layout };
  navigationFilters = null;
  draw();
  window.scrollTo(0, 0);
});

async function start() {
  if (requestedProfile !== null) {
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex, nofollow';
    document.head.append(robots);
    try {
      visitingProfile = await sharedProfile(requestedProfile);
      document.title = `${visitingProfile.name} · The Godfather’s Academy`;
    } catch (error) {
      shareError = error.status === 404 ? 'The owner may have unpublished this profile.' : error.message;
    }
    draw();
    return;
  }
  const initialId = activeId;
  try {
    profiles = [demo, ...await loadProfiles()];
    const remembered = localStorage.getItem('boostbay-profile');
    if (initialId === activeId && profiles.some((entry) => entry.id === remembered)) activeId = remembered;
  } catch {
    storageIssue = true;
  }
  draw();
  scheduleRefresh();
}

draw();
void start();
if (requestedProfile === null) void academy.init();
