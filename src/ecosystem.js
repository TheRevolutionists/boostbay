import { ledgerModes, normalizeMatch } from '../service/index.js';
import { drills, playlists, stages } from '../service/curriculum.js';
import { action, area, assistant, dashboard, form, input, ledger, modes, replayCenter, select, skillTree, widgetsForm } from './ecosystem-views.js';
import { byDate, csvExport, csvImport, filterMatches, localDay, parseAssistantMatch, parsePractice, performance, playlistFromText } from './performance.js';
import { journal, platformForm, playerSettings, syndicate } from './platform-views.js';
import { masteryLevels, skillBranches } from './skill-tree.js';
import { deleteReplayFile, loadReplayFile, saveReplayFile } from './storage.js';
import { esc } from './views.js';
import { getReplayResult, readReplay } from './replay.js';
import { platforms, trackerUrl } from './inventory.js';

const makeId = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const details = (html) => '<div class="dialog-body eco-dialog">' + html + '</div>';
const toLocal = (value = new Date()) => {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const dateFromInput = (value) => {
  const found = new Date(value);
  if (!value || !Number.isFinite(found.valueOf())) throw new Error('Enter a valid date and time.');
  return found.toISOString();
};
const jsonOptions = (data) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });

function download(name, raw, type) {
  const url = URL.createObjectURL(raw instanceof Blob ? raw : new Blob([raw], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

function matchForm(row = {}) {
  const numbers = { wins: 'Wins', losses: 'Losses', start: 'Starting MMR', end: 'Ending MMR' };
  const extras = { goals: 'Goals', assists: 'Assists', saves: 'Saves', shots: 'Shots', score: 'Score' };
  const text = { teammates: 'Teammates', opponents: 'Opponents', car: 'Car', mistake: 'Mistake tag', mood: 'Mental state', session: 'Session type' };
  return form('match', `<div class="eco-fields">${modes(row.playlist || 'doubles')}${input('at', 'Date and time', 'type="datetime-local" required', toLocal(row.at))}
    ${select('kind', 'Entry type', { results: 'Match or session', snapshot: 'Rating snapshot' }, row.kind || 'results')}
    ${input('season', 'Season', 'maxlength="40"', row.season)}${Object.entries(numbers).map(([id, name]) => input(id, name, 'type="number" min="0" max="' + (id === 'wins' || id === 'losses' ? '100' : '5000') + '"', row[id])).join('')}
    ${input('rank', 'Rank', 'maxlength="50"', row.rank)}${input('division', 'Division', 'maxlength="20"', row.division)}</div>
    <details><summary>Match details</summary><div class="eco-fields">${Object.entries(extras).map(([id, name]) => input(id, name, 'type="number" min="0" max="' + (id === 'score' ? '99999' : '999') + '"', row[id])).join('')}
    ${Object.entries(text).map(([id, name]) => input(id, name, 'maxlength="125"', row[id])).join('')}${input('replay', 'HTTPS replay link', 'type="url" maxlength="500"', row.replay)}
    <label class="eco-checkbox"><input type="checkbox" name="overtime" ${row.overtime ? 'checked' : ''}> Overtime</label></div></details>${area('notes', 'Notes', 500, row.notes)}
    <p class="eco-footnote">Use a snapshot to record a known rating without a result. Leave ratings blank if you didn’t record them.</p>`, 'Save entry', row.id);
}

const replayForm = (row = {}) => form('replay', input('title', 'Replay title', 'required maxlength="100"', row.title) +
  `<div class="eco-fields">${modes(row.playlist || 'doubles')}${input('at', 'Played at', 'required type="datetime-local"', toLocal(row.at))}</div>` +
  input('season', 'Season', 'maxlength="40"', row.season) + input('url', 'HTTPS replay or video link', 'type="url" maxlength="500"', row.url) +
  (!row.filename ? '<label>Save a replay file on this device<input name="file" type="file" accept=".replay"></label>' : `<p class="eco-footnote">${esc(row.filename)} is attached as a local file.</p>`) +
  area('notes', 'Review notes', 500, row.notes), 'Save replay', row.id);

export function createEcosystem({ getState, save, erase, getMember, getProfiles, api, draw, openModal, announce, getView }) {
  let selected;
  let proposal;
  let replaySelection = '';
  let chatEngine = 'local';
  let chatTask = 'auto';
  let day = localDay();
  let branch = 0;
  let journalSearch = '';
  let savedOnly = false;
  let coachSearch = '';
  let historyLimit = 35;
  const data = {};
  const filters = { playlist: '', range: 'all', season: '' };
  const currentId = () => selected ?? getState().primaryProfile ?? '';
  const currentProfile = () => {
    const id = currentId();
    const found = [...getProfiles(), ...getState().players].find((entry) => entry.id === id);
    const old = getState().matches.find((row) => row.profile === id && row.player);
    return found || (old ? { id, name: old.player } : null);
  };
  const me = () => ({ profile: currentId(), player: currentProfile()?.handle || currentProfile()?.name || '' });
  const close = () => document.getElementById('modal')?.close();
  const modal = (heading, html) => openModal(heading, details(html));
  const ordered = () => filterMatches(getState().matches, { ...filters, profile: currentId() || 'personal' });

  async function retrieve(section, force = false) {
    if (data[section]?.loading || data[section] && !force) return;
    data[section] = { ...data[section], loading: true, error: '' };
    try { data[section] = await api('/api/' + section); }
    catch (error) { data[section] = { ...data[section], error: error.message }; }
    finally {
      data[section].loading = false;
      if (getView() === section || section === 'syndicate' && ['dashboard', 'ledger'].includes(getView())) draw();
    }
  }

  function body(view) {
    const state = getState();
    const profiles = [...getProfiles().filter((profile) => !profile.demo), ...state.players];
    const member = getMember();
    const opts = Object.fromEntries(profiles.map((profile) => [profile.id, profile.name]));
    const missing = [...new Set(state.matches.map((row) => row.profile).filter((id) => id && id !== 'personal' && !Object.hasOwn(opts, id)))];
    for (const id of missing) opts[id] = state.matches.find((row) => row.profile === id)?.player || 'Saved Rocket League profile';
    if (member && ['dashboard', 'ledger'].includes(view) && !data.syndicate) void retrieve('syndicate');
    const profile = currentProfile();
    const ctx = { profile, profileId: currentId() || 'personal', day, branch, filters, proposal, member, historyLimit,
      tracker: profile?.platform ? trackerUrl(profile) : '', bookings: data.syndicate?.requests || [],
      claude: member?.claude, engine: chatEngine, task: chatTask, replay: replaySelection,
      profileSelect: select('eco-profile', 'Player profile', { '': 'Personal Ledger', ...opts }, currentId()) };
    if (view === 'dashboard') return dashboard(state, ctx);
    if (view === 'ledger') return ledger(state, ctx);
    if (view === 'skills') return skillTree(state, ctx);
    if (view === 'replays') return replayCenter(state, ctx);
    if (view === 'consigliere') return assistant(state, ctx);
    if (view === 'journal' || view === 'syndicate') {
      if (!data[view]) void retrieve(view);
      const platform = data[view];
      return view === 'journal' ? journal(state, { platform, member, search: journalSearch, savedOnly })
        : syndicate({ platform, member, search: coachSearch });
    }
    return playerSettings(state);
  }

  async function change(event) {
    const target = event.target;
    if (!target.closest('.eco-filter, .eco-dashboard-head, .eco-panel') || target.form) return;
    const name = target.name;
    if (name === 'eco-profile') {
      selected = target.value;
      try { await save({ ...getState(), primaryProfile: selected }); }
      catch (error) { announce(error.message); }
    } else if (name === 'branch') branch = Number(target.value);
    else if (Object.hasOwn(filters, name)) {
      filters[name] = target.value;
      historyLimit = 35;
    } else return;
    draw();
    document.querySelector(`[name="${name}"]`)?.focus();
  }

  async function update(changes, message) {
    await save({ ...getState(), ...changes });
    if (message) announce(message);
    draw();
  }
  const toggle = (items, id) => items.includes(id) ? items.filter((value) => value !== id) : [id, ...items];
  const replace = (items, row) => [row, ...items.filter((entry) => entry.id !== row.id)];
  function ensureRoom(found, limit, label) {
    if (found.length > limit) throw new Error(`This workspace holds up to ${limit} ${label}. Export older records before replacing them.`);
    return found;
  }

  function voice() {
    const Voice = window.SpeechRecognition || window.webkitSpeechRecognition;
    const field = document.querySelector('[data-eco-form="chat"] textarea');
    const status = document.getElementById('eco-voice-status');
    if (!Voice || !field) return announce('Voice input is unavailable in this browser.');
    const recognition = new Voice();
    recognition.lang = navigator.language || 'en-US';
    recognition.onresult = (event) => { field.value = (field.value + ' ' + event.results[0][0].transcript).trim().slice(0, 1200); };
    recognition.onend = () => { if (status.isConnected) status.textContent = ''; };
    recognition.onerror = () => announce('Voice input ended. Check microphone access or type your message.');
    recognition.start();
    status.textContent = 'Listening…';
  }

  const actions = {
    widgets: () => modal('Customize dashboard', widgetsForm(getState())),
    goal: () => modal('Add a goal', form('goal', input('title', 'What are you working toward?', 'required maxlength="100"'), 'Save goal')),
    player: (id) => {
      const record = id ? getState().players.find((entry) => entry.id === id) || {} : {};
      modal(record.id ? 'Edit Rocket League profile' : 'Add a Rocket League profile', form('player',
        input('name', 'Profile name', 'required maxlength="80"', record.name) +
        select('platform', 'Platform', platforms, record.platform || 'epic') +
        input('handle', 'Tracker username or SteamID64', 'maxlength="120"', record.handle), 'Save player profile', record.id));
    },
    'goal-toggle': (id) => update({ goals: getState().goals.map((item) => item.id === id ? { ...item, done: !item.done } : item) }, 'Goal updated.'),
    match: (id) => modal(id ? 'Edit Ledger entry' : 'Record results', matchForm(getState().matches.find((row) => row.id === id))),
    'match-delete': (id) => modal('Remove this entry?', form('match-delete', '<p>This entry will be removed from the Ledger and your dashboard totals.</p>', 'Remove entry', id)),
    csv: () => modal('Import Ledger CSV', form('csv', '<label>Choose a CSV file<input type="file" name="file" accept=".csv,text/csv" required></label><p class="eco-footnote">Entries are added to the selected player profile. Rating snapshots use kind=snapshot and an ending rating.</p>' +
      action('template', 'Download CSV template', 'Download'), 'Import entries')),
    template: () => download('ledger-template.csv', csvExport([]) || 'at,player,playlist,season,kind,wins,losses,start,end,rank,division', 'text/csv'),
    export: (kind) => download('ledger.' + kind, kind === 'json' ? JSON.stringify(ordered(), null, 2) : csvExport(ordered()), kind === 'json' ? 'application/json' : 'text/csv'),
    'export-account': () => download('godfather-academy-progress.json', JSON.stringify(getState(), null, 2), 'application/json'),
    'erase-account': () => modal('Delete private progress?', form('erase-account', '<p>This deletes saved training, Ledger entries, private goals, replay records, and assistant history for this workspace.</p><label>Type DELETE to confirm<input name="confirmation" required autocomplete="off"></label>', 'Delete private progress')),
    print: () => window.print(),
    'history-more': () => { historyLimit += 35; draw(); },
    'calendar-day': (id) => { day = id; draw(); document.querySelector(`[data-eco-action="calendar-day"][aria-pressed="true"]`)?.focus(); },
    'calendar-month': (id) => {
      const selectedDay = new Date(day + 'T12:00');
      day = localDay(new Date(selectedDay.getFullYear(), selectedDay.getMonth() + Number(id), 1));
      draw();
      document.querySelector(`[data-eco-action="calendar-month"][data-id="${id}"]`)?.focus();
    },
    assess: (id) => {
      const node = skillBranches.flatMap((entry) => entry.skills).find((skill) => skill.id === id);
      const recorded = getState().mastery.find((skill) => skill.id === id);
      if (!node) return;
      modal(node.title, form('assess', '<p>' + esc(node.cue) + '</p>' +
        select('level', 'Mastery level', Object.fromEntries(masteryLevels.map((level, index) => [index + 1, level])), String(recorded?.level || 1)) +
        select('method', 'Evidence type', { self: 'Self-assessment', benchmark: 'Measured benchmark' }, recorded?.method || 'self') +
        area('evidence', 'Evidence for level 4 or higher', 300, recorded?.evidence), 'Save assessment', id));
    },
    replay: (id) => modal(id ? 'Edit replay' : 'Add replay', replayForm(getState().replays.find((row) => row.id === id))),
    'replay-mark': (id) => modal('Add timestamp', form('replay-mark', input('seconds', 'Seconds into replay', 'type="number" min="0" max="36000" required') +
      area('note', 'What happened?', 300), 'Save timestamp', id)),
    'replay-file': async (id) => {
      const file = await loadReplayFile(id);
      const replay = getState().replays.find((row) => row.id === id);
      if (!file || !replay) throw new Error('The replay file is stored only on the device that uploaded it.');
      download(replay.filename, file);
    },
    'replay-analyze': async (id) => {
      const file = await loadReplayFile(id);
      if (!file) throw new Error('Analyze this replay on the device that uploaded the file.');
      const summary = await readReplay(file);
      await update({ replays: getState().replays.map((replay) => replay.id === id ? { ...replay, summary } : replay) }, 'Replay scoreboard extracted.');
    },
    'replay-log': (id) => {
      const replay = getState().replays.find((row) => row.id === id);
      if (!replay?.summary?.players.length) return;
      const label = getProfiles().find((entry) => entry.id === currentId())?.name || me().player || 'Personal Ledger';
      modal('Record replay result', form('replay-log', `<p>This will add a result to ${esc(label)}. Choose your player from the extracted scoreboard.</p>` +
        select('player', 'Your player', Object.fromEntries(replay.summary.players.map((player, index) => [String(index), player.name + (player.team === 0 ? ' · Blue' : player.team === 1 ? ' · Orange' : '')]))), 'Record result', id));
    },
    'coach-replay': (id) => {
      if (!getMember()?.claude || !getState().replays.some((row) => row.id === id)) return;
      replaySelection = id;
      chatEngine = 'claude';
      chatTask = 'training';
      location.hash = 'consigliere';
    },
    'remove-program': (id) => modal('Remove this training plan?', form('remove-program', '<p>The session will be removed from your saved plans.</p>', 'Remove plan', id)),
    voice,
    preferences: () => modal('Consigliere preferences', form('preferences', area('preferences', 'Training preferences or schedule', 500, getState().preferences),
      'Save preferences') + action('clear-chat', 'Clear conversation', 'Trash2')),
    'clear-chat': () => modal('Clear conversation?', form('clear-chat', '<p>This clears saved conversation messages and any pending entry.</p>', 'Clear conversation')),
    dismiss: () => { proposal = null; draw(); },
    confirm: async () => {
      if (!proposal) return;
      const { record, previous } = proposal;
      const state = getState();
      if (proposal.program) {
        const program = { ...proposal.program, id: makeId(), at: now() };
        await save({ ...state, programs: ensureRoom([program, ...state.programs], 20, 'training plans') });
        proposal = null;
        draw();
        announce('Training plan saved to The Academy.');
        return;
      }
      if (proposal.practice) {
        const summary = `${proposal.practice.label} · ${proposal.practice.minutes} min practice`;
        const run = { id: makeId(), drill: 'practice', stage: state.plan?.stage || 'unranked', at: now(), ...proposal.practice };
        await save({ ...state, runs: ensureRoom([run, ...state.runs], 250, 'practice records'),
          audits: [{ id: makeId(), at: run.at, kind: 'practice', summary, record: run.id }, ...state.audits] });
        proposal = null;
        draw();
        announce('Practice logged.');
        return;
      }
      const start = document.getElementById('eco-use-baseline')?.checked ? previous : record.start;
      const summary = record.kind === 'snapshot' ? `${ledgerModes[record.playlist]} · ${record.end} MMR` : `${ledgerModes[record.playlist]} · ${record.wins} W / ${record.losses} L`;
      await save({ ...state, matches: ensureRoom([normalizeMatch({ ...record, start }), ...state.matches], 1000, 'Ledger records'),
        audits: [{ id: makeId(), at: now(), summary, record: record.id }, ...state.audits] });
      proposal = null;
      draw();
      announce('Entry recorded in The Ledger.');
    },
    undo: (id) => {
      const state = getState();
      const record = state.audits.find((entry) => entry.id === id && !entry.undone);
      if (!record) return;
      return update({ ...(record.kind === 'practice' ? { runs: state.runs.filter((entry) => entry.id !== record.record) } :
        { matches: state.matches.filter((entry) => entry.id !== record.record) }),
        audits: state.audits.map((entry) => entry.id === id ? { ...entry, undone: true } : entry) }, 'Assistant entry undone.');
    },
    bookmark: (id) => update({ bookmarks: toggle(getState().bookmarks, id) }, 'Bookmark updated.'),
    article: (id) => modal(id ? 'Edit article' : 'Write an article', platformForm('article', data.journal?.posts?.find((post) => post.id === id))),
    apply: () => modal('Apply to coach', platformForm('apply')),
    'booking-request': (id) => modal('Request coaching', platformForm('booking-request', { id })),
    'community-post': () => modal('New community post', platformForm('community-post')),
    'community-report': (id) => modal('Report this post', platformForm('community-report', { id })),
    'community-block': (id) => modal('Block this author?', form('community-block', '<p>Posts from this author will be hidden in your member feed.</p>', 'Block author', id)),
    'community-hide': (id) => modal('Remove community post?', form('community-hide', '<p>This will remove the post from the community board.</p>', 'Remove post', id)),
    'stripe-onboard': () => modal('Stripe sandbox onboarding', form('stripe-onboard', '<p>Continue to Stripe to connect a test account for coaching.</p>', 'Continue to Stripe')),
    'stripe-checkout': (id) => modal('Open test checkout?', form('stripe-checkout', '<p>Use Stripe sandbox test information for this session.</p>', 'Continue to test checkout', id)),
    'stripe-refund': (id) => modal('Refund test charge?', form('stripe-refund', '<p>Stripe will reverse this sandbox payment and the corresponding test transfer.</p>', 'Confirm test refund', id)),
    setting: (id) => modal(id ? 'Edit settings' : 'Save settings', platformForm('setting', getState().settings.find((row) => row.id === id))),
    threshold: (id) => modal(id ? 'Edit threshold' : 'Add threshold', platformForm('threshold', getState().thresholds.find((row) => row.id === id))),
  };

  function handle(event) {
    const button = event.target.closest('[data-eco-action]');
    if (!button) return false;
    const id = button.dataset.id;
    const command = button.dataset.ecoAction;
    const [kind, status] = command.split('-');
    const handler = actions[command] || (['booking', 'coach'].includes(kind) && (() => submitPlatform('syndicate', {
      action: kind === 'coach' ? 'coach-review' : 'booking', status, id,
    })));
    if (!handler) return false;
    button.disabled = true;
    Promise.resolve().then(() => handler(id)).catch((error) => announce(error.message)).finally(() => { button.disabled = false; });
    return true;
  }

  async function submitPlatform(section, values) {
    await api('/api/' + section, jsonOptions(values));
    await retrieve(section, true);
    announce('Update saved.');
  }

  async function chat(values) {
    const state = getState();
    const message = String(values.get('message') || '').trim();
    if (!message) throw new Error('Type a message to continue.');
    if (/\bsk-ant-[a-z0-9_-]{10,}/i.test(message)) throw new Error('Store API keys as Secrets in Site settings.');
    const identity = { ...me(), profile: currentId() || 'personal' };
    const rows = state.matches.filter((row) => row.profile === identity.profile);
    const parsed = parseAssistantMatch(message, state.matches, identity.profile, identity.player);
    const practice = !parsed ? parsePractice(message) : null;
    const cloud = values.get('engine') === 'claude';
    const chosen = values.get('task');
    let next = null;
    let answer = '';
    if (cloud) {
      const task = chosen === 'match' || chosen === 'training' ? chosen :
        /\b(?:training|practice|warm.?up)\s+(?:plan|session|routine)|\b(?:plan|routine)\b/i.test(message) ? 'training' :
          parsed?.record || /\b(?:log|record)\b[^.!?]*\b(?:match(?:es)?|games?|results?|wins?|loss(?:es)?|mmr)\b/i.test(message) ? 'match' : 'ask';
      const result = await api('/api/consigliere', jsonOptions({ message, task, consent: true, profile: identity.profile,
        replay: values.get('replay') || '' }));
      if (result.record) {
        const record = { ...result.record, ...identity };
        const previous = rows.filter((item) => item.playlist === record.playlist && item.end !== null && item.at <= record.at)
          .toSorted(byDate)[0]?.end ?? null;
        next = { record, previous };
        answer = 'I prepared a Ledger entry. Review it before recording.';
      } else if (result.program) {
        next = { program: { ...result.program, profile: identity.profile, evidence: result.evidence } };
        answer = 'Your training plan is ready to review.';
      } else {
        answer = result.message || 'Include the playlist, what happened, and any ending MMR you recorded.';
      }
    } else if (parsed?.error) answer = parsed.error;
    else if (parsed?.record) {
      next = parsed;
      answer = 'I prepared a Ledger entry. Check the playlist, result, and available ratings before saving.';
    } else if (practice) {
      next = { practice };
      answer = 'I prepared an entry for your daily practice log. Check the activity and duration before saving.';
    } else if (/train|warm.?up|practic|pack|reach/i.test(message)) {
      const minutes = Math.max(15, Math.min(120, Number(message.match(/\b(\d{2,3})[ -]*(?:min|minute)/i)?.[1] || state.plan?.minutes || 30)));
      const mode = playlistFromText(message) || state.plan?.playlist || 'doubles';
      const topic = /possess|challeng/i.test(message) ? drills['early-choice'] : /aerial|save/i.test(message) ? drills.backboard :
        /shot/i.test(message) ? drills.powershots : drills[stages.find((stage) => stage.id === state.plan?.stage)?.drills[0] || 'contact'];
      const warm = Math.round(minutes * .2), work = Math.round(minutes * .52);
      answer = `${minutes} min plan: ${warm} min warm-up, ${work} min on “${topic.title},” and ${minutes - warm - work} min applying it in a match or replay. Benchmark: ${topic.target}`;
      if (topic.code) answer += ` Pack code ${topic.code}.`;
      if (playlists[mode]) answer += ' ' + playlists[mode].cue;
    } else if (/win|los|mmr|improv|season|stat|perform/i.test(message)) {
      const playlist = playlistFromText(message);
      const data = filterMatches(rows, { playlist });
      const recent = performance(filterMatches(data, { range: 'month' }));
      const start = new Date();
      start.setDate(start.getDate() - 30);
      const previous = performance(filterMatches(data, { range: 'month' }, start));
      answer = recent.games ? `Last 30 days${playlist ? ' in ' + ledgerModes[playlist] : ''}: ${recent.wins} wins, ${recent.losses} losses, ${recent.rate}% wins.` :
        'There are no recorded results in the last 30 days for this view.';
      if (previous.games) answer += ` The prior 30 days: ${previous.wins} wins, ${previous.losses} losses, ${previous.rate}% wins.`;
      const cue = data.find((record) => record.mistake);
      if (cue) answer += ' One recorded mistake to check in a replay: ' + cue.mistake + '.';
    } else answer = 'Try asking for a training session or a results summary, or tell me your wins and losses with the playlist. Use The Garage, Replay Center, or The Syndicate to manage those records.';
    const latest = getState();
    await save({ ...latest, messages: [{ id: makeId(), role: 'assistant', text: answer, provider: cloud ? 'claude' : 'local' },
      { id: makeId(), role: 'user', text: message }, ...latest.messages] });
    proposal = next;
    chatEngine = cloud ? 'claude' : 'local';
    chatTask = chosen || 'auto';
    replaySelection = '';
    draw();
  }

  async function submit(element) {
    const button = element.querySelector('[type="submit"]');
    if (button.disabled) return;
    button.disabled = true;
    const errorField = element.querySelector('.eco-error');
    errorField.hidden = true;
    const values = new FormData(element);
    const value = Object.fromEntries(values);
    const id = element.dataset.id;
    const type = element.dataset.ecoForm;
    const state = getState();
    const closed = Boolean(element.closest('dialog'));
    try {
      if (type === 'match') {
        const existing = state.matches.find((row) => row.id === id);
        const identity = existing ? { profile: existing.profile, player: existing.player } : { ...me(), profile: currentId() || 'personal' };
        const row = normalizeMatch({ ...value, ...identity, id: id || makeId(), at: dateFromInput(value.at), source: existing?.source,
          assistant: existing?.assistant, replayRef: existing?.replayRef, overtime: values.has('overtime') });
        if (!row) throw new Error('Enter wins or losses, or choose a snapshot and enter an ending rating.');
        await update({ matches: ensureRoom(replace(state.matches, row), 1000, 'Ledger records') }, 'Entry saved.');
      } else if (type === 'match-delete') await update({ matches: state.matches.filter((row) => row.id !== id) }, 'Entry removed.');
      else if (type === 'csv') {
        if (value.file.size > 2_000_000) throw new Error('Choose a CSV under 2 MB.');
        const imported = csvImport(await value.file.text(), currentId() || 'personal', me().player);
        if (!imported.length) throw new Error('This CSV has no entries.');
        const fingerprint = (row) => csvExport([row]);
        const existing = new Set(state.matches.filter((row) => row.profile === (currentId() || 'personal')).map(fingerprint));
        const unique = imported.filter((row) => {
          const key = fingerprint(row);
          if (existing.has(key)) return false;
          existing.add(key);
          return true;
        });
        await update({ matches: ensureRoom([...unique, ...state.matches], 1000, 'Ledger records') }, `${unique.length} entries imported · ${imported.length - unique.length} duplicates skipped.`);
      } else if (type === 'widgets') await update({ widgets: values.getAll('widget') }, 'Dashboard saved.');
      else if (type === 'goal') {
        if (!value.title.trim()) throw new Error('Enter a goal.');
        await update({ goals: ensureRoom([{ id: makeId(), title: value.title }, ...state.goals], 50, 'goals') }, 'Goal saved.');
      } else if (type === 'player') {
        if (!value.name.trim()) throw new Error('Enter a profile name.');
        const profileId = id || makeId();
        await save({ ...state, players: ensureRoom(replace(state.players, { ...value, id: profileId }), 30, 'player profiles'), primaryProfile: profileId });
        selected = profileId;
        draw();
        announce('Player profile saved.');
      } else if (type === 'assess') {
        if (Number(value.level) >= 4 && !value.evidence.trim()) throw new Error('Add an observation or measured result for level 4 or higher.');
        await update({ mastery: replace(state.mastery, { ...value, id, level: Number(value.level) }) }, 'Assessment saved.');
      } else if (type === 'replay') {
        const existing = state.replays.find((row) => row.id === id);
        const replayId = id || makeId();
        const file = value.file?.size ? value.file : null;
        if (!value.title.trim()) throw new Error('Enter a replay title.');
        if (file && (!file.name.toLowerCase().endsWith('.replay') || file.size > 20_000_000)) throw new Error('Choose a Rocket League .replay file under 20 MB.');
        if (value.url && !/^https:\/\//i.test(value.url)) throw new Error('Use a public HTTPS link.');
        const replays = ensureRoom(replace(state.replays, { ...existing, ...value, id: replayId, at: dateFromInput(value.at),
          profile: existing?.profile || currentId() || 'personal', filename: file?.name || existing?.filename }), 100, 'replays');
        if (file) await saveReplayFile(replayId, file);
        try { await update({ replays }, 'Replay saved.'); }
        catch (error) {
          if (file) await deleteReplayFile(replayId).catch(() => {});
          throw error;
        }
      } else if (type === 'replay-mark') {
        if (!value.note.trim()) throw new Error('Enter a replay note.');
        const mark = { id: makeId(), seconds: Number(value.seconds), note: value.note };
        const replays = state.replays.map((row) => row.id === id ? { ...row, marks: ensureRoom([...row.marks, mark], 40, 'timestamps').sort((a, b) => a.seconds - b.seconds) } : row);
        await update({ replays }, 'Timestamp saved.');
      } else if (type === 'replay-log') {
        const replay = state.replays.find((row) => row.id === id);
        const stats = getReplayResult(replay?.summary, Number(value.player));
        if (!stats) throw new Error('The final score and player team are required to identify a result. You can log this match manually in The Ledger.');
        if (state.matches.some((row) => row.replayRef === id && row.profile === (currentId() || 'personal'))) throw new Error('This replay is already recorded for the selected player profile.');
        const record = normalizeMatch({ ...me(), ...stats, id: makeId(), profile: currentId() || 'personal', at: replay.at,
          playlist: replay.playlist, season: replay.season, source: 'replay', replay: replay.url, replayRef: id });
        await update({ matches: ensureRoom([record, ...state.matches], 1000, 'Ledger records') }, 'Replay result added to The Ledger.');
      } else if (type === 'chat') await chat(values);
      else if (type === 'remove-program') await update({ programs: state.programs.filter((row) => row.id !== id) }, 'Training plan removed.');
      else if (type === 'clear-chat') { proposal = null; await update({ messages: [] }, 'Conversation cleared.'); }
      else if (type === 'preferences') await update({ preferences: value.preferences }, 'Preferences saved.');
      else if (type === 'journal-search') { journalSearch = value.search.trim(); savedOnly = values.has('saved'); draw(); }
      else if (type === 'coach-search') { coachSearch = value.search.trim(); draw(); }
      else if (type === 'erase-account') {
        if (value.confirmation !== 'DELETE') throw new Error('Type DELETE to confirm.');
        await erase();
        await Promise.allSettled(state.replays.filter((replay) => replay.filename).map((replay) => deleteReplayFile(replay.id)));
        selected = undefined;
        proposal = null;
        draw();
        announce('Private progress deleted.');
      } else if (type === 'setting') {
        if (!value.title.trim()) throw new Error('Enter a profile name.');
        await update({ settings: ensureRoom(replace(state.settings, { ...value, id: id || makeId(), at: now() }), 40, 'setting profiles') }, 'Settings saved.');
      } else if (type === 'threshold') {
        if (!value.title.trim()) throw new Error('Enter a rank or division.');
        await update({ thresholds: ensureRoom(replace(state.thresholds, { ...value, id: id || makeId() }), 100, 'thresholds') }, 'Threshold saved.');
      } else if (type === 'article') {
        const existing = data.journal?.posts?.find((post) => post.id === id);
        const at = value.status === 'schedule' ? value.at ? dateFromInput(value.at) : existing?.published_at : '';
        await submitPlatform('journal', { ...value, id, at, action: 'publish' });
      } else if (type.startsWith('stripe-')) {
        const result = await api('/api/stripe/' + type.slice(7), jsonOptions({ id, confirm: true }));
        if (result.url) location.assign(result.url);
        else {
          await retrieve('syndicate', true);
          announce('Stripe sandbox refund submitted.');
        }
      } else {
        const platformActions = { apply: 'apply', 'booking-request': 'request', 'community-post': 'post', 'community-report': 'report', 'community-block': 'block', 'community-hide': 'hide' };
        if (type === 'booking-request') value.at = dateFromInput(value.at);
        if (Object.hasOwn(platformActions, type)) await submitPlatform('syndicate', { ...value, id, action: platformActions[type] });
      }
      if (closed) close();
    } catch (error) {
      errorField.textContent = error.message;
      errorField.hidden = false;
    } finally { button.disabled = false; }
  }
  return { body, change, handle, submit, refresh: (view) => retrieve(view, true) };
}
