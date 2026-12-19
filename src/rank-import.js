const playlistNames = [
  ['Ranked Duel', /^(?:(?:ranked|competitive)\s+)?(?:duels?|solo duel|1\s*v\s*1)\b/i],
  ['Ranked Doubles', /^(?:(?:ranked|competitive)\s+)?(?:doubles|2\s*v\s*2)\b/i],
  ['Ranked Standard', /^(?:(?:ranked|competitive)\s+)?(?:standard|3\s*v\s*3)\b/i],
  ['Ranked Quads', /^(?:(?:ranked|competitive)\s+)?(?:quads|4\s*v\s*4)\b/i],
  ['Hoops', /^(?:(?:ranked|competitive)\s+)?hoops\b/i],
  ['Rumble', /^(?:(?:ranked|competitive)\s+)?rumble\b/i],
  ['Dropshot', /^(?:(?:ranked|competitive)\s+)?drop\s*shot\b/i],
  ['Snow Day', /^(?:(?:ranked|competitive)\s+)?snow\s*day\b/i],
  ['Heatseeker', /^(?:(?:ranked|competitive)\s+)?heat\s*seeker\b/i],
];
const tiers = /\b(supersonic legend|grand champion|champion|diamond|platinum|gold|silver|bronze|unranked|placement matches)\b(?:\s+([IiLl]{1,3}|[123])(?=\W|$))?/i;
const roman = { 1: 'I', 2: 'II', 3: 'III' };

function playlistInfo(line) {
  return playlistNames.find(([, pattern]) => pattern.test(line));
}

export const rankPlaylist = (name) => playlistInfo(name.trim())?.[0] || name.trim();

function integer(value) {
  return value ? Number(value.replace(/[,.]/g, '')) : null;
}

function capturedRank(playlist, input) {
  const text = input.join('\n').replaceAll('\u00a0', ' ')
    .replace(/\bdiamand\b/gi, 'Diamond').replace(/\bcivision\b/gi, 'Division')
    .replace(/\b(grand champion|champion|diamond|platinum|gold|silver|bronze)\s*[\]|]\s*$/gim, '$1 I');
  const match = text.match(tiers);
  if (!match) return null;
  const label = match[1].toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
  const subdivision = match[2]?.toUpperCase().replace(/[L]/g, 'I');
  const rank = (subdivision ? `${label} ${roman[subdivision] || subdivision}` : label).replace('Placement Matches', 'Unranked');
  if (!subdivision && !['Supersonic Legend', 'Unranked'].includes(rank)) return null;
  const division = text.match(/\b(?:division|div\.?)[ \t]+(IV|III|II|I|[1-4])(?=\W|$)/i)?.[1]?.toUpperCase() || '';
  const mmr = integer(text.match(/\b(?:skill rating|mmr)\b[\s:]*([\d,.]{1,7})/i)?.[1] ||
    text.match(/\b(\d[\d,.]{0,6})\s*MMR\b/i)?.[1]);
  const matches = integer(text.match(/\bmatches played\b[\s:]*([\d,.]{1,7})/i)?.[1]);
  const winStreak = integer(text.match(/\bwin streak\b[\s:]*([\d,.]{1,7})/i)?.[1]);

  return { playlist, rank, division, mmr, ...(matches !== null ? { matches } : {}), ...(winStreak !== null ? { winStreak } : {}) };
}

export function ranksFromText(input) {
  const groups = [];
  for (const line of input.split(/\r?\n/)) {
    const text = line.trim();
    if (!text) continue;
    const playlist = playlistInfo(text);
    if (playlist) groups.push({ playlist: playlist[0], lines: [text.replace(playlist[1], '')] });
    else groups.at(-1)?.lines.push(text);
  }
  return unique(groups.map(({ playlist, lines }) => capturedRank(playlist, lines)));
}

function unique(rows) {
  return [...new Map(rows.filter(Boolean).map((row) => [row.playlist, row])).values()];
}

const metricLabels = {
  mmr: /^(?:ski[il]{2} rating|mmr)\b/i,
  matches: /^(?:matches played)\b/i,
  winStreak: /^win streak\b/i,
};

export function rankImageColumns(lines, headingLines = lines) {
  const headings = headingLines.flatMap((line) => {
    const match = playlistInfo(line.text);
    const exact = match && line.text.replace(match[1], '').trim() === '';
    return exact ? [{ ...line, playlist: match[0] }] : [];
  });
  return headings.flatMap((head) => {
    const height = Math.max(10, head.bottom - head.top);
    const center = (head.left + head.right) / 2;
    const neighbors = headings.filter((line) => line !== head && Math.abs(line.top - head.top) < height * 2);
    const offset = (line) => (line.left + line.right) / 2 - center;
    const left = Math.max(-height * 17, ...neighbors.map(offset).filter((value) => value < 0).map((value) => value / 2));
    const right = Math.min(height * 17, ...neighbors.map(offset).filter((value) => value > 0).map((value) => value / 2));
    const bottom = Math.min(head.bottom + height * 27, ...headings.filter((line) => line.top > head.bottom + height * 3 &&
      offset(line) > left && offset(line) < right).map((line) => line.top));
    const column = lines.filter((line) => line.top >= head.bottom - height / 3 && line.top < bottom &&
      offset(line) >= left && offset(line) <= right).sort((a, b) => Math.round(a.top / (height / 2)) - Math.round(b.top / (height / 2)) || a.left - b.left);
    const rank = capturedRank(head.playlist, column.map((line) => line.text));
    if (!rank) return [];
    for (const key of Object.keys(metricLabels)) delete rank[key];
    rank.mmr = null;
    const metrics = Object.entries(metricLabels).flatMap(([field, pattern]) => {
      const label = column.find((line) => pattern.test(line.text));
      if (!label) return [];
      const inline = integer(label.text.replace(pattern, '').match(/^\s*:?\s*(\d[\d,.]{0,6})\s*$/)?.[1]);
      const number = column.find((line) => /^\d[\d,.]{0,6}$/.test(line.text) && line.left >= label.right &&
        Math.abs((line.top + line.bottom - label.top - label.bottom) / 2) < height * .72);
      const value = inline ?? integer(number?.text);
      if (value !== null) rank[field] = value;
      return [{ field, left: label.right + 2, right: Math.round(center + right), top: label.top - Math.ceil(height * .58), bottom: label.bottom + Math.ceil(height * .4), value }];
    });
    return [{ rank, metrics }];
  });
}

export function ranksFromImageText(lines) {
  return unique(rankImageColumns(lines).map(({ rank }) => rank));
}
