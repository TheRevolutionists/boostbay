import Papa from 'papaparse';
import { ledgerModes, normalizeMatch } from '../service/index.js';

export const byDate = (a, b) => b.at.localeCompare(a.at);
const pad = (number) => String(number).padStart(2, '0');
export function localDay(value = new Date()) {
  const day = new Date(value);
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}

export function performance(rows) {
  const ordered = rows.toSorted(byDate);
  let wins = 0, losses = 0, streak = 0, direction = '', streakEnded = false;
  let delta = 0, knownChanges = 0, unknownChanges = 0;
  for (const row of ordered) {
    wins += row.wins;
    losses += row.losses;
    if (row.kind === 'snapshot') continue;
    if (row.start !== null && row.end !== null) {
      delta += row.end - row.start;
      knownChanges++;
    } else unknownChanges++;
    if (streakEnded) continue;
    if (row.wins && row.losses) {
      streakEnded = true;
    } else {
      const outcome = row.wins ? 'W' : 'L';
      direction ||= outcome;
      if (direction === outcome) streak += row.wins || row.losses;
      else streakEnded = true;
    }
  }
  const rated = ordered.filter((row) => row.end !== null);
  const observations = [...new Set(rows.flatMap((row) => [row.start, row.end]).filter((value) => value !== null))];
  return { wins, losses, games: wins + losses, rate: wins + losses ? Math.round(100 * wins / (wins + losses)) : null,
    current: rated[0]?.end ?? null, rank: ordered.find((row) => row.rank)?.rank || '', peak: observations.length ? Math.max(...observations) : null,
    rated, streak, direction, delta: knownChanges ? delta : null, unknownChanges };
}

export function filterMatches(rows, { profile, playlist, season, range } = {}, now = new Date()) {
  const days = { today: 1, week: 7, month: 30 }[range];
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days || 1) + 1);
  return rows.filter((row) => (!profile || row.profile === profile) && (!playlist || row.playlist === playlist) &&
    (!season || row.season === season) && (!days || new Date(row.at) >= start && new Date(row.at) <= now)).toSorted(byDate);
}

export const columns = ['at', 'player', 'playlist', 'season', 'kind', 'wins', 'losses', 'start', 'end', 'rank', 'division',
  'goals', 'assists', 'saves', 'shots', 'score', 'overtime', 'teammates', 'opponents', 'car', 'notes', 'mistake', 'mood', 'session', 'replay'];
export const csvExport = (rows) => Papa.unparse(rows, { columns, escapeFormulae: true });

export function csvImport(raw, profile, player, makeId = () => crypto.randomUUID()) {
  const parsed = Papa.parse(raw, { header: true, skipEmptyLines: 'greedy', transformHeader: (key) => key.trim().toLowerCase() });
  if (parsed.errors.length) throw new Error('Check the CSV headings and column counts.');
  if (!parsed.meta.fields.includes('at') || !parsed.meta.fields.includes('playlist')) throw new Error('CSV needs at and playlist columns. Download the template from The Ledger.');
  return parsed.data.map((row, index) => {
    const record = normalizeMatch({ ...row, id: makeId(), profile, player, source: 'csv', overtime: row.overtime?.toLowerCase() === 'true' });
    if (!record) throw new Error(`CSV row ${index + 2} needs a date, supported playlist, and results or rating snapshot.`);
    return record;
  });
}

export const clock = (seconds) => `${Math.floor(seconds / 60)}:${pad(seconds % 60)}`;
export function playlistFromText(text) {
  const patterns = {
    duel: /\b(ones|duel|1v1)\b/i, doubles: /\b(doubles|twos|2v2)\b/i, standard: /\b(standard|threes|3v3)\b/i,
    quads: /\b(quads|4v4)\b/i, hoops: /\bhoops\b/i, rumble: /\brumble\b/i, dropshot: /\bdropshot\b/i,
    snowday: /\bsnow\s*day\b/i, tournament: /\btournaments?\b/i, rotating: /\brotating\b/i,
  };
  const modes = Object.keys(ledgerModes).filter((id) => patterns[id].test(text));
  return modes.length === 1 ? modes[0] : '';
}

const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const count = (value) => /^\d+$/.test(value) ? Number(value) : Math.max(0, words.indexOf(value));
const countPhrase = '[0-9]{1,3}|a|an|game|match|' + words.join('|');
const outcomeCount = (text, pattern) => {
  const word = text.match(new RegExp('\\b(?:' + pattern + ')\\s+(' + countPhrase + ')\\b', 'i'))?.[1];
  return !word ? 0 : /^(a|an|game|match)$/i.test(word) ? 1 : count(word.toLowerCase());
};

export function parseAssistantMatch(text, rows, profile, player, now = new Date()) {
  if (/\b(how many|what if|what is|why am i|can you explain|how (?:do|can) (?:i|we))\b/i.test(text)) return null;
  const playlist = playlistFromText(text);
  const ratio = text.match(/(?:^|\b(?:went|record|log|finished)\s+)(\d{1,3})\s*[-–—]\s*(\d{1,3})\b/i);
  const wins = ratio ? Number(ratio[1]) : outcomeCount(text, 'won|win');
  const losses = ratio ? Number(ratio[2]) : outcomeCount(text, 'lost|lose|loss');
  const ratings = [...text.matchAll(/\b(\d{1,2},\d{3}|\d{1,4})\s*mmr\b/gi)];
  const mmr = ratings[0]?.[1];
  if (ratings.length > 1) return { error: 'Include only the ending MMR, or enter both ratings directly in The Ledger.' };
  if (!wins && !losses && !mmr) return null;
  if (!wins && !losses && !/\b(log|record|finished|ended|at|snapshot)\b/i.test(text)) return null;
  if (!playlist) return { error: 'Which playlist should I use? Include it along with the result or rating.' };
  const at = new Date(now);
  if (/\byesterday\b/i.test(text)) at.setDate(at.getDate() - 1);
  const previous = rows.filter((row) => row.profile === profile && row.playlist === playlist && row.end !== null && new Date(row.at) <= at).toSorted(byDate)[0];
  const note = text.match(/\b(?:noticed|mistake was|struggled with)\s+(.+)$/i)?.[1];
  const record = normalizeMatch({ id: crypto.randomUUID(), at: at.toISOString(), profile, player, playlist,
    kind: !wins && !losses ? 'snapshot' : 'results', wins, losses, start: null,
    ratingHint: previous && mmr ? 'Previous observation: ' + previous.end : '', end: mmr?.replace(',', ''), assistant: true, notes: note || '' });
  return record ? { record, previous: previous?.end ?? null } : { error: 'Enter up to 100 wins or losses and an MMR between 0 and 5000.' };
}

export function parsePractice(text) {
  const log = text.match(/\b(?:practiced|practised|trained)\s+(.{1,100}?)\s+for\s+(\d{1,3})\s*min(?:ute)?s?\b/i);
  if (!log) return null;
  const minutes = Number(log[2]);
  return minutes > 0 && minutes <= 120 ? { label: log[1].trim(), minutes } : null;
}
