import { action, area, form, input, modes, pane, select, title } from './ecosystem-views.js';
import { date, esc } from './views.js';
import { signInLink } from './academy-views.js';
import { ledgerModes } from '../service/index.js';

const editorial = [
  { id: 'editorial-first-touch', category: 'Possession', title: 'Keep the next touch', body: 'In a replay, pause just before your first touch and locate the nearest two players. If neither can challenge, pick a space where you can make a second touch. In Free Play, reset ten times and alternate a soft touch into a side lane with a harder clear. Count how many of the soft touches leave a controlled second contact.\n\nIn your next five games, save three clips where you had time. Compare the touch you chose with the available space.', related: '#training' },
  { id: 'editorial-review', category: 'Replay review', title: 'Start the review five seconds earlier', body: 'A missed save is easy to spot. Rewind until your route still had more than one possible outcome. Look for the turn, boost detour, or challenge that narrowed your options. Write the cue in a form you can use during play: “When my teammate is in their corner, stay one lane inside and cover the outlet.”\n\nLog one timestamp and test the cue in a short set before drawing a conclusion.', related: '#replays' },
  { id: 'editorial-practice', category: 'Training', title: 'Measure the same thing twice', body: 'Pick a skill and define a clean rep that you can count. For a backboard clear, count a rep only when the next bounce stays outside the middle lane. Run ten attempts on two separate days under the same settings. Once the score is stable, move your starting spot or vary the speed.\n\nRecord both the score and the starting condition in the Skill Tree. A score of seven clean attempts tells you more when you can repeat the test.', related: '#skills' },
];
const signIn = (hash) => `<a href="${esc(signInLink.replace(encodeURIComponent('/#dashboard'), encodeURIComponent('/#' + hash)))}" class="button primary" target="_top">Sign in</a>`;
const stamp = (time) => new Date(time).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
const notice = (status) => status?.error ? `<p role="status" class="eco-empty">${esc(status.error)}</p>` : status?.loading ? '<p role="status" class="eco-empty">Loading…</p>' : '';

export function journal(state, { platform, member, search, savedOnly }) {
  const now = new Date().toISOString();
  const posts = [...(platform?.posts || []), ...editorial].filter((post) => (!savedOnly || state.bookmarks.includes(post.id)) &&
    (!search || [post.title, post.category, post.body].join(' ').toLowerCase().includes(search.toLowerCase())));
  return `${title('The Godfather’s Journal', 'Field notes on deliberate practice, replay review, and competitive decisions.',
    member?.founder ? action('article', 'Write article', 'Plus', '', true) : '')}
    <div class="eco-filter panel">${form('journal-search', input('search', 'Search journal', 'type="search" maxlength="80"', search) +
      `<label class="eco-checkbox"><input type="checkbox" name="saved" ${savedOnly ? 'checked' : ''}> Bookmarked only</label>`, 'Search')}</div>
    ${notice(platform)}<div class="eco-grid">${posts.map((post) => pane(post.title, `<p class="eco-footnote">${esc(post.category)}
      · ${post.published_at ? post.published_at > now ? 'Scheduled ' + stamp(post.published_at) : date(post.published_at) : post.id.startsWith('editorial-') ? 'Academy editorial' : 'Draft'}</p>
      <div class="eco-article">${post.body.split(/\n\n+/).map((part) => `<p>${esc(part)}</p>`).join('')}</div><div class="eco-controls">
      ${action('bookmark', state.bookmarks.includes(post.id) ? 'Remove bookmark' : 'Bookmark', 'Star', post.id)}
      ${post.url ? `<a class="text-button" href="${esc(post.url)}" target="_blank" rel="noopener noreferrer">Open related resource</a>` : ''}
      ${post.related ? `<a class="text-button" href="${post.related}">Practice this</a>` : ''}
      ${member?.founder && !post.id.startsWith('editorial-') ? action('article', 'Edit', 'Settings', post.id) : ''}</div>`, '', 'eco-journal')).join('') ||
      '<p class="eco-empty">No articles match this search.</p>'}</div>`;
}

const topics = { discussion: 'Discussion', teammate: 'Looking for teammates', challenge: 'Training challenge' };
export function syndicate({ platform, member, search }) {
  const coaches = (platform?.coaches || []).filter((coach) => !search || [coach.name, coach.bio, coach.rank, coach.language, coach.region, coach.specialty].join(' ').toLowerCase().includes(search.toLowerCase()));
  return `${title('The Syndicate', 'Find coaching, request a 30-minute session, and join Academy discussions.',
    member ? action('apply', platform?.application ? 'Update coach application' : 'Apply to coach', 'UserRoundPlus') : signIn('syndicate'))}
    ${notice(platform)}<div class="eco-grid"><div class="eco-stack">${pane('Coach directory', form('coach-search', input('search', 'Find by name, rank, language, region or specialty', 'type="search" maxlength="80"', search), 'Search') +
    (coaches.map((coach) => `<article class="eco-entry"><h3>${esc(coach.name)}</h3><p>${esc(coach.bio)}</p>
    <p class="eco-footnote">${[coach.rank, coach.language, coach.region, coach.specialty].map(esc).join(' · ')}</p>${member ? action('booking-request', 'Request session', 'CalendarDays', coach.slug) : ''}</article>`).join('') ||
    '<p class="eco-empty">No approved coaches match this search.</p>'), 'UserRound')}
    ${member ? pane('Your coaching sessions', (platform?.requests || []).map((request) => `<article class="eco-entry"><h3>${esc(request.coach_view ? request.student : request.coach)}</h3>
      <p>${stamp(request.requested_at)} (local time) · ${esc(request.status)}</p><p>${esc(request.note)}</p>
      <div class="eco-controls">${request.coach_view && request.status === 'requested' ? action('booking-accepted', 'Accept', 'Check', request.id) + action('booking-declined', 'Decline', 'X', request.id) : ''}
      ${member.stripe && !request.coach_view && request.status === 'accepted' && !['paid', 'refunded', 'expired'].includes(request.payment) ? action('stripe-checkout', 'Open test checkout', 'ExternalLink', request.id) : ''}
      ${['requested', 'accepted'].includes(request.status) && !['starting', 'open', 'paid'].includes(request.payment) ? action('booking-cancelled', 'Cancel', '', request.id) : ''}</div>
      ${request.payment ? `<p class="eco-footnote">Sandbox payment · ${esc(request.payment)} · ${new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(request.cents / 100)}</p>` : ''}</article>`).join('') ||
      '<p class="eco-empty">Upcoming and past requests will appear here.</p>', 'CalendarDays') : ''}
    ${member?.stripe && platform?.application?.status === 'approved' ? pane('Stripe sandbox onboarding', action('stripe-onboard', 'Open Stripe onboarding', 'ExternalLink'), 'Shield') : ''}
    ${member?.founder && member.stripe ? pane('Sandbox transactions', (platform?.payments || []).map((payment) => `<div class="eco-line"><span>${esc(payment.booking_id.slice(0, 8))} · ${esc(payment.state)} · ${new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(payment.cents / 100)}</span>${payment.state === 'paid' ? action('stripe-refund', 'Refund test charge', 'Undo2', payment.booking_id) : ''}</div>`).join('') ||
      '<p class="eco-empty">Test transactions will be listed here.</p>', 'ClipboardList') : ''}
    ${member?.founder ? pane('Coach approval queue', (platform?.applicants || []).map((coach) => `<article class="eco-entry"><h3>${esc(coach.name)} · ${esc(coach.status)}</h3><p>${esc(coach.bio)}</p>
      <p class="eco-footnote">${[coach.rank, coach.language, coach.region, coach.specialty].map(esc).join(' · ')}</p><div class="eco-controls">${action('coach-approved', 'Approve', 'Check', coach.slug)}${action('coach-declined', 'Decline', 'X', coach.slug)}</div></article>`).join('') ||
      '<p class="eco-empty">No applications yet.</p>', 'ClipboardList') : ''}</div>
    <div class="eco-stack">${pane('Community board', member ? action('community-post', 'New post', 'Plus') + ((platform?.community || []).map((post) => `<article class="eco-entry"><h3>${esc(post.author)}</h3>
      <p class="eco-footnote">${esc(topics[post.kind])} · ${date(post.created_at)}</p><p class="eco-article">${esc(post.body)}</p><div class="eco-controls">
      ${post.mine || member.founder ? action('community-hide', 'Remove post', 'Trash2', post.id) : action('community-report', 'Report', 'Flag', post.id) + action('community-block', 'Block author', 'Shield', post.id)}</div></article>`).join('') ||
      '<p class="eco-empty">No posts to display.</p>') : '<p class="eco-empty">Sign in to read or post in the member community.</p>', 'MessageCircle')}
      ${member?.founder ? pane('Moderation reports', (platform?.reports || []).map((post) => `<article class="eco-entry"><h3>${esc(post.author)} · ${post.total} reports</h3><p>${esc(post.body)}</p>${action('community-hide', 'Remove post', 'Trash2', post.id)}</article>`).join('') ||
      '<p class="eco-empty">No open reports.</p>', 'Shield') : ''}</div></div>`;
}

export function playerSettings(state) {
  return `${title('Player settings', 'Save your camera and controller setups, and configure rating thresholds for a specific playlist and season.')}
    <div class="eco-grid">${pane('Settings library', action('setting', 'Save settings', 'Plus') +
      (state.settings.map((entry) => `<article class="eco-entry"><h3>${esc(entry.title)}</h3><p class="eco-footnote">Recorded ${date(entry.at)}</p>
      <p>Camera · ${esc(entry.camera || '—')}</p><p>Controller · ${esc(entry.controller || '—')}</p>${entry.source ? `<a class="text-button" href="${esc(entry.source)}" target="_blank" rel="noopener noreferrer">Source</a>` : ''}${action('setting', 'Edit', 'Settings', entry.id)}</article>`).join('') ||
      '<p class="eco-empty">Save your own settings or a reference profile with a source.</p>'), 'Settings')}
    ${pane('Playlist thresholds', action('threshold', 'Add threshold', 'Plus') +
      (state.thresholds.map((row) => `<div class="eco-line"><span>${esc(ledgerModes[row.playlist])} · ${esc(row.season || 'All seasons')} · ${esc(row.title)} · ${row.mmr} MMR</span>${action('threshold', 'Edit', 'Settings', row.id)}</div>`).join('') ||
      '<p class="eco-empty">Add a known threshold to measure distance to the next division or rank.</p>'), 'Trophy')}
    ${pane('What the settings do', '<p>Field of view changes how much of the pitch you can see. Camera distance, height and angle change the view of your car and nearby ball. Camera stiffness controls how much the view shifts as you accelerate.</p><p>Steering and aerial sensitivity change response as you move the stick. Controller deadzone affects when the game recognizes movement. Dodge deadzone affects whether a second jump becomes a dodge. Change one value at a time and repeat the same drill.</p>', 'CircleHelp')}
    ${pane('Private training and performance data', `<div class="eco-controls">${action('export-account', 'Export private data', 'Download')}${action('erase-account', 'Delete private progress', 'Trash2')}</div>`, 'Shield')}</div>`;
}

export function platformForm(type, record = {}) {
  if (type === 'article') return form('article', input('title', 'Title', 'required maxlength="100"', record.title) +
    input('category', 'Category', 'required maxlength="36"', record.category) + area('body', 'Article', 12000, record.body) +
    input('url', 'Related HTTPS link', 'type="url" maxlength="500"', record.url) +
    select('status', 'Publication', { draft: 'Save as draft', publish: 'Publish now', schedule: 'Schedule' }, record.published_at ? record.published_at > new Date().toISOString() ? 'schedule' : 'publish' : 'draft') +
    input('at', 'Scheduled for (local time)', 'type="datetime-local"'), 'Save article', record.id);
  if (type === 'apply') return form('apply', input('name', 'Coach display name', 'required maxlength="70"') +
    area('bio', 'Public biography and coaching experience', 1200) + input('rank', 'Current and peak rank', 'required maxlength="60"') +
    input('language', 'Languages', 'required maxlength="60"') + input('region', 'Region or time zone', 'required maxlength="60"') +
    input('specialty', 'Coaching specialties', 'required maxlength="70"') + '<p class="eco-footnote">Approved listings become public. Coaching is listed by the coach and reviewed by Academy staff.</p>', 'Submit application');
  if (type === 'booking-request') return form('booking-request', input('student', 'Display name for the coach', 'required maxlength="70"') +
    input('at', 'Requested start (local time)', 'type="datetime-local" required') + area('note', 'What should the session cover?', 500) +
    '<p class="eco-footnote">The coach will review your proposed time and reply in The Syndicate.</p>', 'Send request', record.id);
  if (type === 'community-post') return form('community-post', input('author', 'Community display name', 'required maxlength="45"') +
    select('kind', 'Topic', topics) + area('body', 'Message', 700) + '<p class="eco-footnote">Other members can read this post. Keep personal contact and account details private.</p>', 'Post');
  if (type === 'community-report') return form('community-report', area('reason', 'Reason', 300), 'Send report', record.id);
  if (type === 'setting') return form('setting', input('title', 'Profile name', 'required maxlength="90"', record.title) +
    area('camera', 'Camera (FOV, distance, height, angle, stiffness)', 300, record.camera) +
    area('controller', 'Controller, bindings, sensitivity, and deadzones', 350, record.controller) +
    input('source', 'HTTPS source', 'type="url" maxlength="500"', record.source), 'Save settings', record.id);
  return form('threshold', modes(record.playlist || 'doubles') + input('season', 'Season', 'maxlength="40"', record.season) +
    input('title', 'Rank or division', 'required maxlength="60"', record.title) +
    input('mmr', 'Minimum MMR', 'type="number" min="0" max="5000" required', record.mmr), 'Save threshold', record.id);
}
