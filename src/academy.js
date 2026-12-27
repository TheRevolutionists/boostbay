import { coachingState, normalizeMatch } from '../service/index.js';
import { accountOrigin, accountPage, academyHeader, drillDetail, renderAcademy } from './academy-views.js';
import { drills, playlists, stages, stageIndex, workshopMaps } from '../service/curriculum.js';
import { number, parseRanks, platforms, trackerUrl } from './inventory.js';
import { esc } from './views.js';
import { icon, rankBadge } from './icons.js';
import { ecosystemLabels } from './ecosystem-views.js';
import { createEcosystem } from './ecosystem.js';
import { localDay, playlistFromText, performance } from './performance.js';

const storageKey = 'boostbay-coaching-v1';
const blast = 'https://rocketleague.blast.tv/user';
const initial = () => coachingState(null);

function loadGuest() {
  try { return coachingState(JSON.parse(localStorage.getItem(storageKey))); }
  catch { return initial(); }
}

async function api(path, options = {}) {
  const response = await fetch(new URL(path, accountOrigin), {
    cache: 'no-store', credentials: accountPage ? 'same-origin' : 'omit', signal: AbortSignal.timeout(22000), ...options,
  });
  if (response.status === 204) return null;
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || 'The service is temporarily unavailable.');
  return payload;
}

export function createAcademy({ announce, draw, openModal, activeView, getProfiles }) {
  let state = loadGuest();
  let revision = 0;
  let member = null;
  let pending = accountPage;
  let accountError = '';
  let saving = false;
  let skill = '';
  let timerId;
  let timerEnds;
  let seconds = 0;
  let lookup;
  let searching = false;
  const ecosystem = createEcosystem({ getState: () => state, getMember: () => member, getProfiles,
    api, draw, openModal, announce, getView: activeView, save, erase });

  async function init() {
    if (!accountPage) return;
    try {
      const result = await api('/api/session');
      member = result.member;
      if (member) {
        const progress = await api('/api/coaching');
        state = progress.state ? coachingState(progress.state) : loadGuest();
        revision = progress.revision;
      }
    } catch (error) {
      accountError = error.message;
    } finally {
      pending = false;
      draw();
    }
  }

  async function save(next) {
    if (saving) throw new Error('Your previous update is still saving.');
    if (pending) throw new Error('Wait for your account to finish loading.');
    saving = true;
    try {
      const clean = coachingState(next);
      if (member) {
        if (accountError) throw new Error(accountError);
        const result = await api('/api/coaching', {
          method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ revision, state: clean }),
        });
        revision = result.revision;
        state = coachingState(result.state);
      } else {
        localStorage.setItem(storageKey, JSON.stringify(clean));
        state = clean;
      }
    } finally {
      saving = false;
    }
  }

  async function erase() {
    if (saving || pending) throw new Error('Wait for the current account update.');
    saving = true;
    try {
      if (accountPage && accountError) throw new Error(accountError);
      if (member) await api('/api/coaching', { method: 'DELETE' });
      localStorage.removeItem(storageKey);
      revision = 0;
      state = initial();
    } finally { saving = false; }
  }

  function body(view) {
    return Object.hasOwn(ecosystemLabels, view) ? ecosystem.body(view) : renderAcademy(view, state, { skill, member, pending, error: accountError });
  }

  function top(view) { return academyHeader(view, member); }

  async function recordRankSnapshot(profile, ranks, source) {
    const previous = state.matches.toSorted((a, b) => b.at.localeCompare(a.at));
    const records = ranks.map((row) => normalizeMatch({ ...row, playlist: playlistFromText(row.playlist), end: row.mmr,
      id: crypto.randomUUID(), at: new Date().toISOString(), kind: 'snapshot', profile: profile.id,
      player: profile.handle || profile.name, source })).filter(Boolean).filter((row) => {
      const latest = previous.find((record) => record.profile === row.profile && record.playlist === row.playlist && (record.end !== null || record.rank));
      return !latest || latest.end !== row.end || latest.rank !== row.rank || latest.division !== row.division;
    });
    if (records.length && state.matches.length + records.length <= 1000) {
      await save({ ...state, primaryProfile: state.primaryProfile || profile.id, matches: [...records, ...state.matches] });
    }
  }

  function legacy(profile) {
    const { wins, losses, games } = performance(state.matches.filter((row) => row.profile === profile.id));
    return { wins, losses, games, practiceDays: new Set(state.runs.map((row) => localDay(row.at))).size,
      matchReady: state.mastery.filter((entry) => entry.level >= 5).length };
  }

  function trainingStage(drillId, requested) {
    return stages[stageIndex(requested)]?.id || state.plan?.stage || stages.find((stage) => stage.drills.includes(drillId))?.id || 'unranked';
  }

  function stopTimer() {
    clearInterval(timerId);
    timerId = null;
  }

  function timer(button) {
    const clock = document.getElementById('practice-clock');
    if (!clock) return;
    if (timerId) {
      seconds = Math.ceil(Math.max(0, timerEnds - Date.now()) / 1000);
      stopTimer();
      button.textContent = 'Resume timer';
      return;
    }
    if (!seconds) seconds = Number(button.dataset.minutes) * 60;
    timerEnds = Date.now() + seconds * 1000;
    button.textContent = 'Pause timer';
    const tick = () => {
      if (!clock.isConnected || !clock.closest('dialog')?.open) return stopTimer();
      seconds = Math.ceil(Math.max(0, timerEnds - Date.now()) / 1000);
      clock.value = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
      if (!seconds) {
        stopTimer();
        button.textContent = 'Restart timer';
        announce('Practice timer finished.');
      }
    };
    timerId = setInterval(tick, 250);
    tick();
  }

  const actions = {
    'jump-active': () => document.getElementById('active-plan')?.scrollIntoView({ block: 'start' }),
    'jump-builder': () => document.getElementById('plan-builder')?.scrollIntoView({ block: 'start' }),
    filter: (button) => { skill = button.dataset.skill; draw(); },
    'favorite-drill': async (button) => {
      const id = button.dataset.drill;
      if (!drills[id] && !workshopMaps.some((entry) => entry.id === id)) return;
      const favorites = state.favorites.includes(id) ? state.favorites.filter((value) => id !== value) : [id, ...state.favorites];
      await save({ ...state, favorites });
      draw();
      announce(favorites.includes(id) ? 'Drill saved to favorites.' : 'Drill removed from favorites.');
    },
    'pause-plan': async () => {
      if (!state.plan) return;
      const paused = !state.plan.paused;
      await save({ ...state, plan: { ...state.plan, paused } });
      draw();
      announce(paused ? 'Plan paused.' : 'Plan resumed.');
    },
    drill: (button) => {
      const drill = drills[button.dataset.drill];
      if (!drill) return;
      stopTimer();
      seconds = 0;
      openModal(drill.title, drillDetail(drill, trainingStage(drill.id, button.dataset.stage)));
    },
    timer,
    'copy-code': async (button) => {
      await navigator.clipboard.writeText(button.dataset.code);
      announce('Training pack code copied.');
    },
    record: async (button) => {
      const drill = drills[button.dataset.drill];
      if (!drill) return;
      button.disabled = true;
      try {
        const run = { id: crypto.randomUUID(), drill: drill.id, stage: trainingStage(drill.id, button.dataset.stage), minutes: drill.minutes, at: new Date().toISOString() };
        await save({ ...state, runs: [run, ...state.runs] });
        stopTimer();
        document.getElementById('modal')?.close();
        draw();
        announce('Drill set logged.');
      } finally { button.disabled = false; }
    },
    'preview-stage': (button) => {
      const stage = stages[stageIndex(button.dataset.stage)];
      if (!stage) return;
      openModal(stage.rank + ' training', `<div class="dialog-body academy-drill-detail"><h3>${esc(stage.title)}</h3><p>${esc(stage.focus)}</p><ul class="stage-preview">${stage.drills.map((id) => `<li><button class="text-button" data-academy-action="drill" data-drill="${id}" data-stage="${stage.id}">${esc(drills[id].title)}</button></li>`).join('')}</ul><h3>Readiness check</h3><p>${esc(stage.ready)}</p></div>`);
    },
    advance: async () => {
      if (!state.plan || state.plan.paused) return;
      const index = stageIndex(state.plan.stage);
      if (index >= stageIndex(state.plan.target)) return;
      const stage = stages[index];
      const trained = new Set(state.runs.filter((run) => run.stage === stage.id).map((run) => run.drill));
      if (!stages[index + 1] || !stage.drills.every((id) => trained.has(id))) return;
      await save({ ...state, plan: { ...state.plan, stage: stages[index + 1].id } });
      draw();
      announce(`Training plan advanced to ${stages[index + 1].rank}.`);
    },
  };

  function handleAction(event) {
    if (ecosystem.handle(event)) return true;
    const button = event.target.closest('[data-academy-action]');
    const action = actions[button?.dataset.academyAction];
    if (!action) return false;
    Promise.resolve().then(() => action(button)).catch((error) => announce(error.message));
    return true;
  }

  function rankSearch(profile) {
    const values = lookup || { username: profile.demo ? '' : profile.handle || profile.name, platform: profile.platform || 'epic' };
    const profileUrl = values.username ? trackerUrl({ name: values.username, handle: values.username, platform: values.platform }) : '';
    return `<section class="panel academy-panel rank-search" aria-labelledby="lookup-heading">
      <div class="panel-title"><span class="heading-icon">${icon('Search')}</span><h2 id="lookup-heading">Look up a Rocket League player</h2></div>
      <form class="academy-form rank-search-form" data-academy-form="lookup">
        <label>Platform<select name="platform">${Object.entries(platforms).map(([id, platform]) => `<option value="${id}" ${values.platform === id ? 'selected' : ''}>${esc(platform)}</option>`).join('')}</select></label>
        <label>${values.platform === 'steam' ? 'Username or SteamID64' : 'Rocket League username'}<input name="username" maxlength="120" value="${esc(values.username)}" placeholder="Enter a player name" required></label>
        <button class="button primary" type="submit" ${searching ? 'disabled' : ''}>${icon('Search')}${searching ? 'Searching…' : 'Find ranks'}</button>
      </form>
      ${lookup?.status === 'live' ? `<div class="rank-list">${lookup.ranks.map((row) => {
        const { theme, symbol } = rankBadge(row.rank);
        return `<div class="rank-row"><span class="rank-medal ${theme}">${icon(symbol)}</span><span class="rank-label"><span>${esc(row.playlist)}</span><strong>${esc(row.rank)}</strong>${row.division ? `<small>${esc(row.division)}</small>` : ''}</span><span class="rating">${row.mmr === null ? '—' : number(row.mmr)}<small>MMR</small></span></div>`;
      }).join('')}</div><p class="feed-message">Provider checked ${esc(new Date(lookup.checkedAt).toLocaleString())}</p>` : ''}
      ${lookup?.status === 'provider-unavailable' ? '<p class="academy-muted" role="status">An authorized in-site rank feed is currently unavailable. Open the live player profile to see the latest ratings.</p>' : ''}
      ${lookup?.error ? `<p class="storage-warning" role="alert">${esc(lookup.error)}</p>` : ''}
      <div class="rank-search-links">${profileUrl ? `<a class="button outline" href="${esc(profileUrl)}" target="_blank" rel="noopener noreferrer">${icon('ExternalLink')}Open live Tracker profile</a>` : ''}<a class="text-button" href="${blast}" target="_blank" rel="noopener noreferrer">${icon('ExternalLink')}Search BLAST ranks</a></div>
    </section>`;
  }

  async function submit(form) {
    if (form.hasAttribute('data-eco-form')) return ecosystem.submit(form);
    const values = new FormData(form);
    if (form.dataset.academyForm === 'lookup') {
      if (searching) return;
      const username = String(values.get('username') || '').trim();
      const platform = String(values.get('platform') || 'epic');
      if (!username) return announce('Enter the player’s username.');
      searching = true;
      lookup = { username, platform };
      draw();
      try {
        const query = new URLSearchParams({ username, platform });
        const result = await api('/api/ranks?' + query);
        lookup = { ...lookup, ...result, ...(result.status === 'live' ? { ranks: parseRanks(result) } : {}) };
      } catch (error) { lookup.error = error.message; }
      finally {
        searching = false;
        if (activeView() === 'competitive') draw();
      }
      return;
    }
    const button = form.querySelector('[type="submit"]');
    if (button.disabled) return;
    button.disabled = true;
    try {
      if (form.dataset.academyForm === 'plan') {
        const plan = { stage: values.get('stage'), playlist: values.get('playlist'), minutes: Number(values.get('minutes')), focus: values.get('focus'),
          target: values.get('target'), paused: state.plan?.paused, days: values.getAll('days').map(Number) };
        await save({ ...state, plan });
        draw();
        document.getElementById('active-plan')?.scrollIntoView({ block: 'start' });
        announce('Coaching plan saved.');
      } else {
        const cue = String(values.get('cue') || '').trim();
        if (!cue) throw new Error('Enter the cue you want to practice next.');
        const review = { id: crypto.randomUUID(), label: values.get('label'), playlist: values.get('playlist'), issue: values.get('issue'), cue, at: new Date().toISOString() };
        await save({ ...state, reviews: [review, ...state.reviews] });
        draw();
        announce('Replay review saved.');
      }
    } catch (error) { announce(error.message); }
    finally { button.disabled = false; }
  }

  return { init, body, top, handleAction, submit, rankSearch, stopTimer, change: ecosystem.change, recordRankSnapshot, legacy };
}
