import { accountHost, publicSite } from '../service/index.js';
import { drills, focusDrill, playlists, practiceBlocks, skills, stages, stageIndex, workshopMaps } from '../service/curriculum.js';
import { icon } from './icons.js';
import { date, esc } from './views.js';
import { ecosystemLabels, savedPrograms } from './ecosystem-views.js';

export const academyLabels = { coaching: 'The Academy', training: 'Training Grounds', progress: 'My progress', ...ecosystemLabels };
export const accountOrigin = new URL(import.meta.env.VITE_ACCOUNT_ORIGIN || accountHost).origin;
export const accountPage = location.origin === accountOrigin;
export const signInLink = accountOrigin + '/signin-with-chatgpt?return_to=' + encodeURIComponent('/#dashboard');
export const signOutLink = accountOrigin + '/signout-with-chatgpt?return_to=' + encodeURIComponent('/#dashboard');

const option = (value, label, selected) => `<option value="${esc(value)}" ${value === selected ? 'selected' : ''}>${esc(label)}</option>`;
const compactTime = (minutes) => `${minutes || 0} min`;
const art = `${import.meta.env.BASE_URL}images/garage.webp`;

export function academyHeader(view, member) {
  const section = ['inventory', 'titles', 'presets'].includes(view) ? 'overview' : view;
  const nav = { dashboard: 'Dashboard', ledger: 'Ledger', coaching: 'Academy', training: 'Training', overview: 'Garage' };
  const more = { skills: 'Skill tree', replays: 'Replay center', competitive: 'Ranks', consigliere: 'The Consigliere',
    syndicate: 'The Syndicate', journal: 'The Journal', progress: 'My progress', settings: 'Player settings' };
  const link = ([id, label]) => `<a href="#${id}" ${section === id ? 'aria-current="page"' : ''}>${label}</a>`;
  const login = accountOrigin + '/signin-with-chatgpt?return_to=' + encodeURIComponent('/#' + (view === 'overview' ? 'dashboard' : view));
  return `<a href="#main" class="skip-link">Skip to content</a><header class="topbar eco-topbar"><div class="top-inner platform-header">
    <a href="#dashboard" class="logo eco-logo" aria-label="The Godfather’s Academy home"><span class="logo-mark">${icon('Crown')}</span><span>The Godfather’s <span>Academy</span></span></a>
    <nav class="navigation eco-nav" aria-label="Main navigation">${Object.entries(nav).map(link).join('')}
    <details class="eco-nav-more"><summary>More ${icon('ChevronDown')}</summary><div class="dropdown">${Object.entries(more).map(link).join('')}</div></details></nav>
    <div class="top-actions"><a class="button ${member ? 'outline' : 'primary'}" href="${esc(member ? '#progress' : login)}" ${member ? '' : 'target="_top"'}>${icon('UserRound')}<span class="member-name">${member ? esc(member.name) : 'Sign in'}</span></a></div>
  </div></header>`;
}

export function garageNav(view) {
  return `<div class="garage-nav"><nav class="tabs" aria-label="Garage navigation">${[['overview', 'Legacy'], ['inventory', 'Inventory'], ['titles', 'Titles'], ['presets', 'Presets'], ['competitive', 'Ranks']].map(([id, name]) =>
    `<a href="#${id}" ${id === view ? 'aria-current="page"' : ''}>${name}</a>`).join('')}</nav>${accountPage ? `<a href="${publicSite}#overview" class="text-button">${icon('ExternalLink')}Open my original garage</a>` : ''}</div>`;
}

function planForm(plan) {
  return `<section class="panel academy-panel" id="plan-builder"><div class="panel-title"><span class="heading-icon">${icon('Settings')}</span><h2>${plan ? 'Edit your plan' : 'Build your plan'}</h2></div>
    <form class="academy-form" data-academy-form="plan">
      <label>Current rank<select name="stage">${stages.map((stage) => option(stage.id, stage.rank, plan?.stage || 'unranked')).join('')}</select></label>
      <label>Target rank<select name="target">${stages.slice(1).map((stage) => option(stage.id, stage.rank, plan?.target || 'ssl')).join('')}</select></label>
      <label>Main playlist<select name="playlist">${Object.entries(playlists).map(([id, data]) => option(id, data.label, plan?.playlist || 'doubles')).join('')}</select></label>
      <label>Daily practice time<select name="minutes">${[15, 25, 30, 40, 45, 60, 120].map((minutes) => option(minutes, compactTime(minutes), plan?.minutes || 30)).join('')}</select></label>
      <label>Extra focus<select name="focus">${option('', 'Balanced', plan?.focus || '')}${skills.map((skill) => option(skill, skill, plan?.focus)).join('')}</select></label>
      <fieldset class="eco-plan-days"><legend>Practice days</legend>${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((name, id) => `<label class="eco-checkbox"><input name="days" type="checkbox" value="${id}" ${plan?.days?.includes(id) ? 'checked' : ''}>${name}</label>`).join('')}</fieldset>
      <button class="button primary" type="submit">${icon('Check')}${plan ? 'Save plan' : 'Create my plan'}</button>
    </form>
  </section>`;
}

function academyHero(plan) {
  return `<section class="hero coaching-hero" aria-labelledby="coaching-title">
    <img class="hero-art" src="${art}" alt="">
    <div class="hero-content"><div class="eyebrow">${icon('Trophy')} ROCKET LEAGUE COACHING</div>
      <h1 id="coaching-title">YOUR ROAD<br><em>TO SSL</em></h1>
      <p>Start at your rank. Practice the skills that matter for your playlist and know what to work on after every match.</p>
      <div class="hero-actions"><button class="button primary" type="button" data-academy-action="${plan ? 'jump-active' : 'jump-builder'}">${icon('Zap')}${plan ? 'Open my plan' : 'Build my plan'}</button><a class="button soft" href="#training">${icon('Grid2X2')}Browse drills</a></div>
    </div><span class="hero-detail" aria-hidden="true"></span>
  </section>`;
}

const completion = (state, stage) => new Set(state.runs.filter((run) => run.stage === stage.id).map((run) => run.drill));

function pathway(state) {
  const active = stageIndex(state.plan?.stage);
  return `<section class="panel academy-panel"><div class="panel-title"><span class="heading-icon">${icon('Trophy')}</span><h2>Rank roadmap</h2></div><p class="academy-muted">Each stage has a skill goal and a repeatable readiness check.</p>
    <ol class="roadmap">${stages.map((stage, index) => {
      const total = stage.drills.filter((id) => completion(state, stage).has(id)).length;
      return `<li class="${index === active ? 'current' : ''}"><span class="roadmap-mark">${icon(index === active ? 'Zap' : index === stages.length - 1 ? 'Trophy' : 'Shield')}</span><span><strong>${esc(stage.rank)}</strong><small>${esc(stage.title)}</small></span>
        <button type="button" class="text-button" data-academy-action="preview-stage" data-stage="${stage.id}" aria-label="View ${esc(stage.rank)} stage">${index === active ? `${total}/${stage.drills.length} complete` : 'View'}</button></li>`;
    }).join('')}</ol></section>`;
}

function practicePlan(state) {
  const plan = state.plan;
  if (!plan) return `<section class="panel academy-panel active-plan intro-plan"><h2>Train, play, review</h2>
    <ol class="practice-blocks"><li><span>${icon('Zap')}</span><div><strong>Warm up with control</strong><small>Start with comfortable touches and clean recoveries.</small></div></li>
    <li><span>${icon('Grid2X2')}</span><div><strong>Work on one skill</strong><small>Use the drill’s target to measure a useful rep.</small></div></li>
    <li><span>${icon('Trophy')}</span><div><strong>Take one cue into ranked</strong><small>Judge how often you use it, then review a replay.</small></div></li></ol></section>`;
  const stage = stages[stageIndex(plan.stage)];
  const completed = completion(state, stage);
  const chosen = focusDrill(stage, plan.focus);
  const [warmup, skill, ranked, review] = practiceBlocks(plan.minutes);
  const target = stage.drills.filter((id) => completed.has(id)).length;
  const next = stageIndex(stage.id) < stageIndex(plan.target) ? stages[stageIndex(stage.id) + 1] : null;
  return `<section class="panel academy-panel active-plan" id="active-plan">
    <div class="active-plan-head"><div><span class="academy-kicker">${esc(stage.rank)} · ${esc(stages[stageIndex(plan.target)]?.rank || 'Supersonic Legend')} goal</span><h2>${esc(stage.title)}</h2></div><span class="source-pill">${esc(playlists[plan.playlist].label)}</span></div>
    <div class="eco-controls"><button class="text-button" type="button" data-academy-action="pause-plan">${plan.paused ? 'Resume plan' : 'Pause plan'}</button>${plan.days.length ? `<small class="eco-footnote">${plan.days.toSorted().map((day) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day]).join(' · ')}</small>` : ''}</div>
    ${plan.paused ? '<p class="academy-muted">Your plan is paused. Resume when you are ready to train.</p></section>' : `
    <p class="academy-muted">${esc(stage.focus)}</p>
    <ul class="time-blocks" aria-label="Daily practice breakdown">${[['Warmup', warmup], ['Skill work', skill], ['Ranked focus', ranked], ['Replay review', review]].map(([name, time]) => `<li><strong>${time} min</strong><span>${name}</span></li>`).join('')}</ul>
    <div class="playlist-cue">${icon('Trophy')}<p>${esc(playlists[plan.playlist].cue)}</p></div>
    <div class="practice-title"><h3>Stage drills</h3><span>${target} of ${stage.drills.length} complete</span></div>
    <div class="stage-drills">${stage.drills.map((id) => card(drills[id], stage.id, completed.has(id), true)).join('')}${chosen ? card(chosen, stage.id, completed.has(chosen.id), true, true) : ''}</div>
    <div class="readiness"><div><h3>Readiness check</h3><p>${esc(stage.ready)}</p></div>${next ? `<button type="button" class="button outline" data-academy-action="advance" ${target < stage.drills.length ? 'disabled' : ''}>Train at ${esc(next.rank)}</button>` : ''}</div>`}
  </section>`;
}

function card(drill, stage, done, list = false, optional = false, favorite = false) {
  return `<article class="drill-card ${list ? 'drill-list-card' : ''}"><span class="drill-category">${icon(done ? 'Check' : drill.mode === 'Replay' ? 'History' : 'Grid2X2')}${optional ? 'Extra focus' : esc(drill.skill)}</span>
    <h3>${esc(drill.title)}</h3><p>${esc(drill.mode)} · ${compactTime(drill.minutes)}</p>
    ${list ? '' : `<p>${esc(drill.target)}</p>`}
    <button type="button" class="button outline" data-academy-action="drill" data-drill="${drill.id}" data-stage="${esc(stage || '')}">${done ? 'Practice again' : 'Open drill'}</button>
    ${list ? '' : `<button type="button" class="text-button" data-academy-action="favorite-drill" data-drill="${drill.id}" aria-pressed="${favorite}">${icon('Star')}${favorite ? 'Saved' : 'Save drill'}</button>`}</article>`;
}

export function renderAcademy(view, state, context) {
  if (view === 'coaching') return `${academyHero(state.plan)}<div class="academy-layout">
    <div class="academy-column">${savedPrograms(state)}${practicePlan(state)}${planForm(state.plan)}</div>
    <div class="academy-column">${pathway(state)}</div></div>`;
  if (view === 'training') return training(state, context.skill);
  return progress(state, context);
}

function training(state, skill) {
  const visible = Object.values(drills).filter((drill) => !skill || (skill === 'Favorites' ? state.favorites.includes(drill.id) : skill === drill.skill));
  const maps = workshopMaps.filter((map) => !skill || (skill === 'Favorites' ? state.favorites.includes(map.id) : skill === map.skill));
  return `<div class="page-heading"><h1>The Training Grounds</h1><p>Open a drill, copy a pack code, or record a set you completed in-game.</p></div>
    <div class="tabs training-tabs" role="group" aria-label="Filter drills by skill">${['', ...skills, 'Favorites'].map((name) => `<button type="button" data-academy-action="filter" data-skill="${esc(name)}" aria-pressed="${name === skill}">${esc(name || 'All skills')}</button>`).join('')}</div>
    <div class="training-grid">${visible.map((drill) => card(drill, state.plan?.stage, state.runs.some((run) => run.drill === drill.id), false, false, state.favorites.includes(drill.id))).join('') || (maps.length ? '' : '<p class="eco-empty">Save a drill to see it here.</p>')}</div>
    ${maps.length ? `<div class="section-heading"><div><h2>Workshop maps</h2><p>Use the creator’s PC installation instructions. Each map lists an in-game alternative for console players.</p></div></div>
      <div class="training-grid">${maps.map((map) => `<article class="drill-card"><span class="drill-category">${esc(map.skill)} · ${esc(map.difficulty)}</span><h3>${esc(map.title)}</h3><p>By ${esc(map.author)} · PC · ${map.minutes} min</p><p>${esc(map.benchmark)}</p>
        <a class="button outline" href="${map.url}" target="_blank" rel="noopener noreferrer">Creator’s map ${icon('ExternalLink')}</a>
        <button type="button" class="text-button" data-academy-action="drill" data-drill="${map.alternative}">Open console alternative</button>
        <button type="button" class="text-button" data-academy-action="favorite-drill" data-drill="${map.id}" aria-pressed="${state.favorites.includes(map.id)}">${icon('Star')}${state.favorites.includes(map.id) ? 'Saved' : 'Save map'}</button></article>`).join('')}</div>` : ''}`;
}

function progress(state, { member, error, pending }) {
  const reviews = state.reviews;
  const runs = state.runs;
  return `<div class="page-heading"><h1>My progress</h1><p>Track practice and carry one replay cue into your next match.</p></div>
  <section class="panel account-strip"><div><strong>${pending ? 'Checking your account…' : member ? `Signed in as ${esc(member.name)}` : 'Practice as a guest'}</strong><p>${member ? 'Your coaching plan and logs sync to this account.' : 'Guest progress is saved in this browser. Sign in to sync across devices.'}</p></div>${pending ? '' : `<a class="button ${member ? 'outline' : 'primary'}" href="${esc(member ? signOutLink : signInLink)}" target="_top">${icon('UserRound')}${member ? 'Sign out' : 'Sign in with ChatGPT'}</a>`}</section>
  ${error ? `<p class="storage-warning" role="status">${esc(error)}</p>` : ''}
  <div class="progress-stats">
    ${[['Drill sets', runs.length], ['Practice time', compactTime(runs.reduce((total, entry) => total + entry.minutes, 0))], ['Replay reviews', reviews.length]].map(([label, value]) => `<div class="stat"><span class="stat-icon violet">${icon('Activity')}</span><span class="stat-info"><span>${label}</span><strong>${value}</strong></span></div>`).join('')}
  </div>
  <div class="academy-layout"><div class="academy-column">
    <section class="panel academy-panel"><h2>Recent training</h2>${runs.length ? `<ul class="progress-list">${runs.slice(0, 12).map((run) => `<li><span><strong>${esc(drills[run.drill]?.title || 'Practice drill')}</strong><small>${date(run.at)}</small></span><span>${compactTime(run.minutes)}</span></li>`).join('')}</ul>` : '<p class="academy-muted">Completed drills appear here.</p>'}</section>
    <section class="panel academy-panel"><h2>Replay notes</h2>${reviews.length ? `<ul class="progress-list">${reviews.slice(0, 12).map((review) => `<li><span><strong>${esc(review.label || playlists[review.playlist].label)}</strong><small>${esc(review.issue)}${review.issue ? ' · ' : ''}${date(review.at)}</small><p>${esc(review.cue)}</p></span></li>`).join('')}</ul>` : '<p class="academy-muted">Give yourself one specific cue to practice after each review.</p>'}</section>
  </div><div class="academy-column"><section class="panel academy-panel"><h2>Log a replay review</h2><form class="academy-form review-form" data-academy-form="review">
    <label>Match or timestamp<input name="label" maxlength="90" placeholder="Match 4, 02:18"></label>
    <label>Playlist<select name="playlist">${Object.entries(playlists).map(([id, value]) => option(id, value.label, state.plan?.playlist || 'doubles')).join('')}</select></label>
    <label>What happened?<input name="issue" maxlength="160" placeholder="Challenged as last back"></label>
    <label>Next-match cue<textarea name="cue" rows="3" maxlength="420" placeholder="Stay goal side until my teammate can cover" required></textarea></label>
    <button type="submit" class="button primary">${icon('Check')}Save review</button></form></section></div></div>`;
}

export function drillDetail(drill, stage) {
  return `<div class="dialog-body academy-drill-detail">
    <p>${esc(drill.mode)} · ${esc(drill.skill)} · ${compactTime(drill.minutes)}</p>
    <div><h3>How to practice</h3><p>${esc(drill.instructions)}</p></div>
    <div><h3>Target</h3><p>${esc(drill.target)}</p></div>
    ${drill.code ? `<div class="training-code"><code>${drill.code}</code><button type="button" class="button outline" data-academy-action="copy-code" data-code="${drill.code}">${icon('Copy')}Copy pack code</button></div><p>Pack by ${esc(drill.author)}. Open Play, Training, then Custom Training to use the code.</p>` : ''}
    <div class="drill-timer"><output id="practice-clock" role="timer" aria-label="Practice time remaining">${drill.minutes}:00</output><button type="button" class="button outline" data-academy-action="timer" data-minutes="${drill.minutes}">Start timer</button></div>
    <button type="button" class="button primary" data-academy-action="record" data-drill="${drill.id}" data-stage="${esc(stage)}">${icon('Check')}Mark set complete</button>
    ${drill.source ? `<a class="text-button" href="${esc(drill.source)}" target="_blank" rel="noopener noreferrer">${icon('ExternalLink')}Rocket League training source</a>` : ''}
  </div>`;
}
