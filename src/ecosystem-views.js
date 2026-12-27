import { dashboardWidgets, ledgerModes } from '../service/index.js';
import { drills, stages } from '../service/curriculum.js';
import { byDate, clock, filterMatches, localDay, performance, playlistFromText } from './performance.js';
import { masteryLevels, skillBranches } from './skill-tree.js';
import { icon, rankBadge } from './icons.js';
import { esc, date } from './views.js';
import { rankIndex } from './inventory.js';

export const ecosystemLabels = { dashboard: 'Dashboard', ledger: 'The Ledger', skills: 'Skill tree', replays: 'Replay center',
  consigliere: 'The Consigliere', journal: 'The Journal', syndicate: 'The Syndicate', settings: 'Player settings' };
export const labels = { performance: 'Today’s performance', ratings: 'Playlist ratings', practice: 'Training', goals: 'Personal goals',
  activity: 'Recent activity', recommendations: 'Next up' };
export const sources = { manual: 'Self-reported', csv: 'CSV import', screenshot: 'Screenshot · reviewed by player', replay: 'Replay import' };
export const title = (name, text, actions = '') => `<header class="eco-page"><div><h1>${esc(name)}</h1><p>${esc(text)}</p></div><div class="eco-controls">${actions}</div></header>`;
export const action = (id, label, symbol, detail = '', primary = false) => `<button type="button" class="button ${primary ? 'primary' : 'outline'}" data-eco-action="${id}" data-id="${esc(detail)}">${symbol ? icon(symbol) : ''}${esc(label)}</button>`;
export const form = (id, inside, label, detail = '') => `<form class="eco-form" data-eco-form="${id}" data-id="${esc(detail)}">${inside}<p class="eco-error" role="alert" hidden></p><button class="button primary" type="submit">${esc(label)}</button></form>`;
export const select = (name, label, options, value = '', required = false) => `<label>${esc(label)}<select name="${name}" ${required ? 'required' : ''}>${Object.entries(options).map(([id, text]) => `<option value="${esc(id)}" ${id === value ? 'selected' : ''}>${esc(text)}</option>`).join('')}</select></label>`;
export const input = (name, label, attrs = '', value = '') => `<label>${esc(label)}<input name="${name}" ${attrs} value="${esc(value ?? '')}"></label>`;
export const area = (name, label, limit = 500, value = '') => `<label>${esc(label)}<textarea name="${name}" maxlength="${limit}" rows="3">${esc(value)}</textarea></label>`;
export const modes = (value, any = false) => select('playlist', 'Playlist', any ? { '': 'All playlists', ...ledgerModes } : ledgerModes, value);
export const pane = (heading, content, symbol = '', extra = '') => `<section class="panel eco-panel ${extra}"><h2>${symbol ? icon(symbol) : ''}${esc(heading)}</h2>${content}</section>`;
const signed = (value) => value === null ? '—' : value > 0 ? '+' + value : String(value);
const metric = (label, value, detail = '') => `<div class="eco-metric"><small>${esc(label)}</small><strong>${esc(value)}</strong>${detail ? `<small>${esc(detail)}</small>` : ''}</div>`;
const empty = (text) => `<p class="eco-empty">${esc(text)}</p>`;
const count = (total, word) => `${total} ${word}${total === 1 ? '' : 's'}`;

function ratingRows(rows, profile, thresholds) {
  return `<div class="eco-rating-list">${Object.entries(ledgerModes).map(([id, name]) => {
    const records = rows.filter((record) => record.playlist === id);
    const s = performance(records);
    const saved = profile?.ranks?.find((record) => record.playlist === name || playlistFromText(record.playlist) === id);
    const rank = s.rank || saved?.rank || '';
    const rating = s.current ?? saved?.mmr ?? null;
    const season = s.rated[0]?.season || '';
    const next = thresholds.filter((row) => row.playlist === id && row.season === season && rating !== null && row.mmr > rating).sort((a, b) => a.mmr - b.mmr)[0];
    const high = records.filter((row) => rankIndex(row.rank) >= 0).sort((a, b) => rankIndex(b.rank) - rankIndex(a.rank))[0]?.rank;
    const badge = rankBadge(rank);
    return `<div class="eco-rating"><span class="rank-medal ${badge.theme}">${icon(badge.symbol)}</span><div><strong>${name}</strong><small>${esc(rank || 'Awaiting rating')}${saved && s.current === null ? ' · Garage' : ''}</small>
      ${high && high !== rank ? `<small>Highest rank · ${esc(high)}</small>` : ''}${next ? `<small>${next.mmr - rating} MMR to ${esc(next.title)}</small>` : ''}</div><div><strong>${rating ?? '—'}</strong><small>${s.peak === null ? 'MMR' : 'Peak ' + s.peak}</small></div></div>`;
  }).join('')}</div>`;
}

export function dashboard(state, ctx) {
  const rows = filterMatches(state.matches, { profile: ctx.profileId });
  const daily = performance(filterMatches(rows, { range: 'today' }));
  const todayRuns = state.runs.filter((run) => localDay(run.at) === localDay());
  const planStage = stages.find((stage) => stage.id === state.plan?.stage);
  const goalCount = state.goals.filter((goal) => goal.done).length;
  const all = performance(rows);
  const guide = rows.find((row) => row.mistake || row.notes);
  const nextBooking = ctx.bookings.filter((booking) => booking.status === 'accepted' && new Date(booking.requested_at) >= new Date())
    .sort((a, b) => a.requested_at.localeCompare(b.requested_at))[0];
  const achievements = [state.runs.length && 'First practice logged', state.replays.length && 'First replay saved',
    state.replays.length >= 10 && 'Ten replays saved', state.mastery.some((skill) => skill.level >= 5) && 'First match-ready skill',
    new Set(state.runs.map((run) => localDay(run.at))).size >= 7 && 'Seven practice days'].filter(Boolean);
  const widgets = {
    performance: pane(labels.performance, `<div class="eco-metrics">${metric('Games', daily.games)}${metric('Wins–losses', `${daily.wins}–${daily.losses}`)}
      ${metric('Win rate', daily.rate === null ? '—' : daily.rate + '%')}${metric('Recorded MMR change', signed(daily.delta), daily.unknownChanges ? 'Some changes are unknown' : '')}</div><p class="eco-footnote">All-time record: ${all.wins} wins · ${all.losses} losses</p>`, 'Activity'),
    ratings: pane(labels.ratings, ratingRows(rows, ctx.profile, state.thresholds), 'Trophy'),
    practice: pane(labels.practice, `<div class="eco-metrics">${metric('Today', todayRuns.reduce((sum, run) => sum + run.minutes, 0) + ' min')}${metric('Practice days', new Set(state.runs.map((run) => localDay(run.at))).size)}</div>
      <p>${esc(planStage?.focus || 'Set a training plan for your rank and playlist.')}</p><a href="#coaching" class="text-button">Open The Academy ${icon('ChevronRight')}</a>`, 'Clock3'),
    goals: pane(labels.goals, `<p>${goalCount} of ${state.goals.length} complete</p>${state.goals.map((goal) => `<div class="eco-line"><span>${esc(goal.title)}</span>${action('goal-toggle', goal.done ? 'Reopen' : 'Complete', goal.done ? '' : 'Check', goal.id)}</div>`).join('')}${action('goal', 'New goal', 'Plus')}`, 'Target'),
    activity: pane(labels.activity, `${rows.slice(0, 3).map((row) => `<p class="eco-line"><span>${esc(ledgerModes[row.playlist])}</span><span>${row.kind === 'snapshot' ? row.end === null ? esc(row.rank) : `${row.end} MMR` : `${row.wins}–${row.losses}`} · ${date(row.at)}</span></p>`).join('') || empty('Your first Ledger entry will appear here.')}${achievements.length ? `<ul class="eco-achievements">${achievements.map((name) => `<li>${icon('Award')}${esc(name)}</li>`).join('')}</ul>` : ''}`, 'Award'),
    recommendations: pane(labels.recommendations, `<p>${esc(guide ? 'Review this cue in your next practice: ' + (guide.mistake || guide.notes) : 'Pick one repeatable goal for your next session and review three attempts afterward.')}</p>
      ${nextBooking ? `<p>Coaching with ${esc(nextBooking.coach_view ? nextBooking.student : nextBooking.coach)} · ${esc(new Date(nextBooking.requested_at).toLocaleString())}</p>` : ''}
      <div class="eco-links"><a href="#training">Training Grounds</a><a href="#journal">Read the Journal</a><a href="#consigliere">Ask The Consigliere</a></div>`, 'Compass'),
  };
  return `<section class="hero eco-hero"><img class="hero-art" src="${import.meta.env.BASE_URL}images/academy-hero.webp" alt="" fetchpriority="high"><div class="hero-content">
      <div class="eyebrow">ROCKET LEAGUE PERFORMANCE CLUB</div><h1>The Godfather’s<br><em>Academy</em></h1><p>Master the Game. Build Your Legacy.</p>
      <div class="hero-actions">${action('match', 'Log a match', 'Plus', '', true)}<a class="button soft" href="#coaching">Open The Academy ${icon('ChevronRight')}</a></div></div></section>
    <div class="eco-dashboard-head"><div><h2>${ctx.profile ? esc(ctx.profile.name) : 'Your performance'}</h2><p>${ctx.member ? 'Saved to your account' : 'Saved on this device'}</p></div>
      ${ctx.profileSelect}<div class="eco-controls">${ctx.tracker ? `<a class="button outline" href="${esc(ctx.tracker)}" target="_blank" rel="noopener noreferrer">Tracker ${icon('ExternalLink')}</a>` : ''}
      ${state.players.some((entry) => entry.id === ctx.profileId) ? action('player', 'Edit profile', 'UserRound', ctx.profileId) : ''}${action('player', 'Add profile', 'UserRoundPlus')}${action('widgets', 'Customize', 'Settings')}</div></div>
      <div class="eco-grid">${state.widgets.map((id) => widgets[id]).join('') || empty('Choose widgets to show on your dashboard.')}</div>`;
}

function curve(rows, playlist) {
  if (!playlist) return empty('Select a playlist to see its rating over time.');
  const values = rows.filter((row) => row.end !== null).toSorted((a, b) => byDate(b, a)).slice(-60);
  if (values.length < 2) return empty('Record at least two MMR observations to see a trend.');
  const low = Math.min(...values.map((value) => value.end));
  const high = Math.max(...values.map((value) => value.end));
  const start = Date.parse(values[0].at);
  const span = Date.parse(values.at(-1).at) - start;
  const coords = values.map((row, index) => [32 + 496 * (span ? (Date.parse(row.at) - start) / span : index / (values.length - 1)),
    high === low ? 80 : 132 - 104 * (row.end - low) / (high - low)]);
  return `<figure class="eco-chart"><svg viewBox="0 0 560 158" role="img" aria-label="Recorded ratings from ${values[0].end} to ${values.at(-1).end} MMR">
    <path d="M32 28H528 M32 80H528 M32 132H528" class="chart-grid"/><polyline points="${coords.map((point) => point.join(',')).join(' ')}"/>
    ${coords.map(([x, y], index) => `<circle cx="${x}" cy="${y}" r="3"><title>${values[index].end} MMR · ${date(values[index].at)}</title></circle>`).join('')}</svg>
    <figcaption><span>${date(values[0].at)} · ${values[0].end} MMR</span><span>${date(values.at(-1).at)} · ${values.at(-1).end} MMR</span></figcaption></figure>`;
}

function rowList(rows, emptyText) {
  return rows.length ? `<div class="eco-records">${rows.map((row) => `<details class="eco-record"><summary><span>${date(row.at)}<small>${esc(ledgerModes[row.playlist])}${row.season ? ' · ' + esc(row.season) : ''}</small></span>
    <strong>${row.kind === 'snapshot' ? 'Rating' : `${row.wins} W · ${row.losses} L`}</strong><span>${row.end === null ? '—' : row.end + ' MMR'}<small>${esc(sources[row.source])}</small></span></summary>
    <div class="eco-record-details">${[
      ['Start / End', (row.start ?? '—') + ' / ' + (row.end ?? '—')], ['MMR change', row.start !== null && row.end !== null ? signed(row.end - row.start) : 'Unknown'],
      ['Rank', [row.rank, row.division].filter(Boolean).join(' ')], ['Profile', row.player], ['Car', row.car], ['Session', row.session],
      ['Goals', row.goals], ['Assists', row.assists], ['Saves', row.saves], ['Shots', row.shots], ['Score', row.score], ['Overtime', row.overtime ? 'Yes' : ''],
      ['Teammates', row.teammates], ['Opponents', row.opponents], ['Mistake', row.mistake], ['Mental state', row.mood], ['Notes', row.notes],
    ].filter(([, value]) => value !== '' && value !== null).map(([key, value]) => `<p><strong>${key}</strong> ${esc(value)}</p>`).join('')}
    ${row.replay ? `<a class="text-button" href="${esc(row.replay)}" target="_blank" rel="noopener noreferrer">Open replay</a>` : ''}${action('match', 'Edit entry', 'Settings', row.id)}${action('match-delete', 'Remove entry', 'Trash2', row.id)}</div></details>`).join('')}</div>` : empty(emptyText);
}

function calendar(state, ctx) {
  const chosen = new Date(ctx.day + 'T12:00');
  const first = new Date(chosen.getFullYear(), chosen.getMonth(), 1);
  const cells = Array.from({ length: new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate() }, (_, index) => localDay(new Date(first.getFullYear(), first.getMonth(), index + 1)));
  const bookings = ctx.bookings.filter((row) => row.status === 'accepted').map((row) => ({ ...row, at: row.requested_at }));
  const days = new Set([...state.runs, ...state.reviews, ...bookings, ...filterMatches(state.matches, { profile: ctx.profileId })].map((row) => localDay(row.at)));
  const inDay = (row) => localDay(row.at) === ctx.day;
  const matches = filterMatches(state.matches, { profile: ctx.profileId }).filter(inDay);
  return pane('Performance calendar', `<div class="eco-calendar-top">${action('calendar-month', 'Previous', 'ChevronLeft', '-1')}<strong>${new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(first)}</strong>${action('calendar-month', 'Next', 'ChevronRight', '1')}</div>
    <div class="eco-calendar">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => `<small>${day}</small>`).join('')}${'<span></span>'.repeat(first.getDay())}
    ${cells.map((day) => `<button type="button" data-eco-action="calendar-day" data-id="${day}" aria-label="${day}${days.has(day) ? ', recorded activity' : ''}" aria-pressed="${day === ctx.day}">${Number(day.slice(-2))}${days.has(day) ? '<i></i>' : ''}</button>`).join('')}</div>
    <h3>${date(chosen)}</h3>${rowList(matches, 'No matches on this date.')}
    ${bookings.filter(inDay).map((row) => `<p class="eco-line"><span>Coaching · ${esc(row.coach_view ? row.student : row.coach)}</span><span>${esc(new Date(row.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }))}</span></p>`).join('')}
    ${state.runs.filter(inDay).map((run) => `<p class="eco-line"><span>${esc(run.label || drills[run.drill]?.title || run.drill)}</span><span>${run.minutes} min practice</span></p>`).join('')}
    ${state.reviews.filter(inDay).map((review) => `<p class="eco-line"><span>${esc(review.label || 'Replay review')}</span><span>${esc(review.cue)}</span></p>`).join('')}`, 'CalendarDays');
}

export function ledger(state, ctx) {
  const filters = { ...ctx.filters, profile: ctx.profileId };
  const rows = filterMatches(state.matches, filters);
  const stats = performance(rows);
  const seasons = Object.fromEntries([...new Set(state.matches.map((row) => row.season).filter(Boolean))].map((season) => [season, season]));
  const mistakes = Object.entries(rows.reduce((bag, row) => { if (row.mistake) bag[row.mistake] = (bag[row.mistake] || 0) + 1; return bag; }, Object.create(null))).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const groupStats = (entries) => entries.map(([label, selected]) => ({ label, ...performance(selected) })).filter((group) => group.games);
  const modeStats = groupStats(Object.keys(ledgerModes).map((id) => [ledgerModes[id], rows.filter((row) => row.playlist === id)]));
  const timeStats = groupStats([[0, 6, 'Overnight'], [6, 12, 'Morning'], [12, 18, 'Afternoon'], [18, 24, 'Evening']].map(([from, until, label]) =>
    [label, rows.filter((row) => new Date(row.at).getHours() >= from && new Date(row.at).getHours() < until)]));
  const sessionStats = groupStats([['Single game', rows.filter((row) => row.wins + row.losses === 1)],
    ['2–5 game entries', rows.filter((row) => row.wins + row.losses >= 2 && row.wins + row.losses <= 5)],
    ['6+ game entries', rows.filter((row) => row.wins + row.losses >= 6)]]);
  const practiceByDay = new Map();
  for (const run of state.runs) {
    const dateKey = localDay(run.at);
    const first = practiceByDay.get(dateKey);
    if (!first || run.at < first) practiceByDay.set(dateKey, run.at);
  }
  const before = [], after = [];
  for (const row of rows) {
    const first = practiceByDay.get(localDay(row.at));
    if (first) (row.at < first ? before : after).push(row);
  }
  const practiceStats = groupStats([['Before first recorded practice', before], ['After first recorded practice', after]]);
  const rateRows = (data, message) => data.map((row) => `<p class="eco-line"><span>${esc(row.label)}</span><strong>${row.rate}% · ${count(row.games, 'game')}</strong></p>`).join('') || empty(message);
  return `${title('The Ledger', 'Record matches, review rating history, and find patterns in your play.', action('csv', 'Import CSV', 'Upload') + action('match', 'Record results', 'Plus', '', true))}
    <div class="eco-filter panel">${ctx.profileSelect}${modes(filters.playlist, true)}${select('range', 'Period', { all: 'All time', today: 'Today', week: 'Last 7 days', month: 'Last 30 days' }, filters.range)}
    ${select('season', 'Season', { '': 'All seasons', ...seasons }, filters.season)}<div class="eco-controls">${action('export', 'CSV', 'Download', 'csv')}${action('export', 'JSON', 'Download', 'json')}${action('print', 'Print', '')}</div></div>
    <div class="eco-grid"><div class="eco-stack">${pane('Results summary', `<div class="eco-metrics">${metric('Games', stats.games)}${metric('Wins–losses', `${stats.wins}–${stats.losses}`)}${metric('Win rate', stats.rate === null ? '—' : stats.rate + '%')}
      ${metric('Recorded MMR change', filters.playlist ? signed(stats.delta) : '—', !filters.playlist ? 'Select a playlist' : stats.unknownChanges ? 'Some changes are unknown' : '')}
      ${metric('Known streak', stats.streak ? stats.streak + stats.direction : '—', 'Mixed batches leave order unknown')}
      ${metric('Observed peak MMR', filters.playlist ? stats.peak ?? '—' : '—')}</div>`, 'Activity')}
      ${pane('MMR history', curve(rows, filters.playlist), 'ChartNoAxesCombined')}
      ${pane('Match history', rowList(rows.slice(0, ctx.historyLimit), 'There are no entries in this view.') + (rows.length > ctx.historyLimit ? action('history-more', 'Show more', 'ChevronDown') : ''), 'List')}</div>
      <div class="eco-stack">${calendar(state, ctx)}
      ${pane('Win rate by playlist', rateRows(modeStats, 'Record results to compare playlists.'), 'Trophy')}
      ${pane('Win rate by time of day', rateRows(timeStats, 'Log a result to compare local times.'), 'Clock3')}
      ${pane('Win rate by session size', rateRows(sessionStats, 'Log a session to compare results.'), 'List')}
      ${pane('Matches on practice days', rateRows(practiceStats, 'Record both matches and practice on the same day to compare.'), 'Activity')}
      ${pane('Recurring mistakes', mistakes.map(([word, total]) => `<p class="eco-line"><span>${esc(word)}</span><strong>${total}</strong></p>`).join('') || empty('Add a mistake tag to a match to see themes here.'), 'Target')}</div></div>`;
}

export function skillTree(state, ctx) {
  const branch = skillBranches[ctx.branch] || skillBranches[0];
  const assessed = state.mastery.filter((skill) => skill.level > 1).length;
  const ready = state.mastery.filter((skill) => skill.level >= 5).length;
  return `${title('Skill tree', 'Assess your technique against a drill or a real match. Record evidence as your consistency improves.')}
    <div class="eco-filter panel">${select('branch', 'Branch', Object.fromEntries(skillBranches.map((entry, index) => [index, entry.name])), String(ctx.branch))}
    <p><strong>${assessed}</strong> skills assessed · <strong>${ready}</strong> match-ready or higher</p></div>
    <div class="eco-grid eco-skill-grid">${branch.skills.map((node) => {
      const saved = state.mastery.find((entry) => entry.id === node.id);
      return pane(node.title, `<p>${esc(node.cue)}</p><div class="eco-meter" aria-label="${esc(masteryLevels[(saved?.level || 1) - 1])}">${masteryLevels.map((level, index) => `<span title="${level}" class="${index < (saved?.level || 1) ? 'filled' : ''}"></span>`).join('')}</div>
        <p class="eco-footnote">${masteryLevels[(saved?.level || 1) - 1]}${saved?.level > 1 ? saved.method === 'benchmark' ? ' · Benchmark' : ' · Self-assessed' : ''}</p>
        ${saved?.evidence ? `<p>${esc(saved.evidence)}</p>` : ''}<div class="eco-controls">${action('assess', 'Assess skill', 'Target', node.id)}<button type="button" class="text-button" data-academy-action="drill" data-drill="${node.drill}">Related drill</button></div>`, '', 'eco-skill');
    }).join('')}</div>`;
}

export function replayCenter(state, ctx) {
  return `${title('Replay center', 'Keep your replays and timestamped observations together.', action('replay', 'Add replay', 'Plus', '', true))}
    <div class="eco-grid">${state.replays.toSorted(byDate).map((replay) => pane(replay.title, `<p class="eco-footnote">${date(replay.at)} · ${esc(ledgerModes[replay.playlist])}${replay.filename ? ' · ' + esc(replay.filename) : ''}</p>
      ${replay.notes ? `<p>${esc(replay.notes)}</p>` : ''}${replay.marks.map((mark) => `<p class="eco-line"><strong>${clock(mark.seconds)}</strong><span>${esc(mark.note)}</span></p>`).join('')}
      ${replay.summary ? `<h3>Replay scoreboard · ${replay.summary.blue ?? '—'}–${replay.summary.orange ?? '—'}</h3><div class="eco-scoreboard"><table><thead><tr><th scope="col">Player</th><th scope="col">Goals</th><th scope="col">Assists</th><th scope="col">Saves</th><th scope="col">Shots</th><th scope="col">Score</th></tr></thead>
        <tbody>${replay.summary.players.map((player) => `<tr><th scope="row">${esc(player.name)}${player.team === null ? '' : player.team ? ' · Orange' : ' · Blue'}</th>${['goals', 'assists', 'saves', 'shots', 'score'].map((key) => `<td>${player[key] ?? '—'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
      <div class="eco-controls">${action('replay-mark', 'Add timestamp', 'Clock3', replay.id)}${action('replay', 'Edit', 'Settings', replay.id)}${replay.filename ? action('replay-file', 'Download local file', 'Download', replay.id) + action('replay-analyze', 'Extract scoreboard', 'Activity', replay.id) : ''}
      ${replay.summary?.players.length ? action('replay-log', 'Log result', 'Plus', replay.id) : ''}
      ${ctx.claude ? action('coach-replay', 'Plan with Claude', 'MessageCircle', replay.id) : ''}
      ${replay.url ? `<a class="button outline" href="${esc(replay.url)}" target="_blank" rel="noopener noreferrer">Open link ${icon('ExternalLink')}</a>` : ''}</div>`, 'Film')).join('') ||
      pane('Start a review', empty('Add a local .replay file, an HTTPS link, or notes from a match. Review the replay in Rocket League and record a timestamp for each decision you want to revisit.'), 'Film')}</div>`;
}

const evidenceLabel = ({ matches, replays }) => matches || replays ?
  `Based on ${matches} recent Ledger ${matches === 1 ? 'entry' : 'entries'} and ${count(replays, 'replay record')}.` :
  'A general practice plan for building your baseline.';

function trainingPlan(plan) {
  return `<p class="eco-footnote">${esc(ledgerModes[plan.playlist])} · ${plan.minutes} min · ${esc(evidenceLabel(plan.evidence))}</p>
    <p>${esc(plan.rationale)}</p><ol class="eco-plan-blocks">${plan.blocks.map((block) => `<li><div><strong>${esc(drills[block.drill].title)}</strong> · ${block.minutes} min
    <p>${esc(block.cue)}</p></div><button type="button" class="text-button" data-academy-action="drill" data-drill="${block.drill}">Open drill</button></li>`).join('')}</ol>`;
}

export function savedPrograms(state) {
  return state.programs.length ? pane('Saved training plans', state.programs.toSorted(byDate).map((plan) =>
    `<details class="eco-saved-plan"><summary>${esc(plan.title)} · ${plan.minutes} min</summary>${trainingPlan(plan)}
      ${action('remove-program', 'Remove plan', 'Trash2', plan.id)}</details>`).join(''), 'Target') : '';
}

export function assistant(state, ctx) {
  const proposal = ctx.proposal;
  const replayOptions = Object.fromEntries(state.replays.toSorted(byDate).map((row) => [row.id, row.title]));
  const engineOptions = { local: 'Local assistant', claude: 'Claude' };
  const cloudOptions = select('engine', 'Assistant', engineOptions, ctx.replay ? 'claude' : ctx.engine) +
    select('task', 'What would you like to do?', { auto: 'Ask or log in your own words', match: 'Log a match', training: 'Build a training plan' }, ctx.task) +
    (state.replays.length ? select('replay', 'Replay evidence for Claude', { '': 'Recent replays for this profile', ...replayOptions }, ctx.replay) : '') +
    '<p class="eco-footnote">Choosing Claude sends this message and relevant stats, replay scoreboards, and notes to Anthropic and uses your API balance. Replay files stay on this device.</p>';
  const setup = ctx.member?.founder && !ctx.claude ? pane('Connect Claude', `<p>In ChatGPT Sites, open The Godfather’s Academy’s settings. Under Environment variables, add <code>ANTHROPIC_API_KEY</code> with Secret enabled. Deploy the current version to apply it.</p>
    <a class="button outline" href="https://chatgpt.com/sites" target="_blank" rel="noopener noreferrer">Open ChatGPT Sites ${icon('ExternalLink')}</a>`, 'Shield') : '';
  return `${title('The Consigliere', 'Log a session in your own words and turn what you noticed into a practice cue.', action('preferences', 'Preferences', 'Settings'))}
    <div class="eco-grid"><div class="eco-stack">${pane('Conversation', `<p class="eco-footnote">${ctx.claude ? 'Claude available · ' + esc(ctx.member.claudeModel) : 'Local assistant · Results, training, and recorded stats'}</p>${ctx.profileSelect}
      <div class="eco-messages" aria-live="polite">${state.messages.slice(0, 24).toReversed().map((msg) => `<article class="${msg.role}"><strong>${msg.role === 'user' ? 'You' : msg.provider === 'claude' ? 'Consigliere · Claude' : 'Consigliere'}</strong><p>${esc(msg.text)}</p></article>`).join('') ||
      empty('Try “I went 8–4 in doubles and finished at 1,620 MMR.”')}</div>
      ${proposal?.program ? `<div class="eco-proposal"><h3>${esc(proposal.program.title)}</h3>${trainingPlan(proposal.program)}
      <div class="eco-controls">${action('confirm', 'Save training plan', 'Check', '', true)}${action('dismiss', 'Dismiss', '')}</div></div>` :
      proposal?.practice ? `<div class="eco-proposal"><strong>Confirm practice</strong><p>${esc(proposal.practice.label)} · ${proposal.practice.minutes} min</p>
      <div class="eco-controls">${action('confirm', 'Log practice', 'Check', '', true)}${action('dismiss', 'Dismiss', '')}</div></div>` : proposal ? `<div class="eco-proposal"><strong>Confirm ${esc(ledgerModes[proposal.record.playlist])} entry · ${esc(proposal.record.player || 'Personal Ledger')}</strong><p>${proposal.record.kind === 'snapshot' ? 'Rating snapshot' : proposal.record.wins + ' wins · ' + proposal.record.losses + ' losses'}${proposal.record.end === null ? '' : ' · ' + proposal.record.end + ' ending MMR'}</p>
      ${proposal.previous !== null && proposal.record.end !== null ? `<p>Previous observation: ${proposal.previous} MMR. Change since that observation: ${signed(proposal.record.end - proposal.previous)}.</p>` : ''}
      ${proposal.previous !== null && proposal.record.end !== null && proposal.record.kind !== 'snapshot' && proposal.canUsePrevious !== false ? `<label class="eco-checkbox"><input id="eco-use-baseline" type="checkbox"> This observation was my exact session start</label>` : ''}
      <div class="eco-controls">${action('confirm', 'Record entry', 'Check', '', true)}${action('dismiss', 'Dismiss', '')}</div></div>` : ''}
      ${form('chat', (ctx.claude ? cloudOptions : '') + area('message', 'Message', 1200, ctx.replay ? 'Build me a training plan from my recent stats and the selected replay.' : '') +
      '<div id="eco-voice-status" aria-live="polite"></div>' + action('voice', 'Voice input', 'Mic'), 'Send')}`, 'MessageCircle')}</div>
      <div class="eco-stack">${setup}${savedPrograms(state)}
      ${pane('Recorded actions', state.audits.slice(0, 15).map((entry) => `<div class="eco-line"><span>${esc(entry.summary)}${entry.undone ? ' · Undone' : ''}</span>${entry.undone ? '' : action('undo', 'Undo', 'Undo2', entry.id)}</div>`).join('') || empty('Confirmed actions appear here and can be undone.'), 'ClipboardList')}</div></div>`;
}

export function widgetsForm(state) {
  return form('widgets', `<div class="eco-stack">${dashboardWidgets.map((id) => `<label class="eco-checkbox"><input type="checkbox" name="widget" value="${id}" ${state.widgets.includes(id) ? 'checked' : ''}> ${labels[id]}</label>`).join('')}</div>`, 'Save dashboard');
}
