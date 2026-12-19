import test from 'node:test';
import assert from 'node:assert/strict';
import { matchingShop, shopEntries, wikiPicture } from '../src/catalog.js';
import { ranksFromImageText, ranksFromText } from '../src/rank-import.js';

test('shop photos resolve by product, category and paint without substituting a different painted variant', () => {
  const image = 'https://cdn.source.gs/rocket-league/img/sample.webp';
  const records = shopEntries({ data: { sections: [{ items: [
    { itemKey: 'rl:123', name: 'Test Wheel', type: 'Wheel', images: { render: image }, paint: { name: 'Purple' } },
    { itemKey: 'rl:124', name: 'Test Body', type: 'Body', images: { render: image } },
    { itemKey: 'rl:125', name: 'Unknown', type: 'Wheel', images: { render: 'https://example.com/image.webp' } },
  ] }] } });
  assert.equal(records.length, 2);
  assert.equal(matchingShop({ productId: '123', name: 'Product 123', category: 'Uncategorized', paint: 'Purple' }, records).url, image);
  assert.equal(matchingShop({ name: 'Test Wheel', category: 'Wheels', paint: 'Crimson' }, records), undefined);
  assert.equal(matchingShop({ name: 'Test Body', category: 'Cars', paint: 'Crimson' }, records).kind, 'Base item preview');
});

test('wiki article photos need the correct category and a game asset for the requested item', () => {
  const image = 'https://static.wikia.nocookie.net/rocketleague/images/1/11/Reaper_wheel_icon.png';
  const page = { ns: 0, title: 'Reaper', thumbnail: { source: image }, pageimage: 'Reaper_wheel_icon.png', categories: [{ title: 'Category:Wheels' }] };
  assert.equal(wikiPicture({ name: 'Reaper', category: 'Wheels' }, page).url, image);
  assert.equal(wikiPicture({ name: 'Reaper', category: 'Goal Explosions' }, page), undefined);
});

test('pasted profile data distinguishes playlist rating, division and match counts', () => {
  const rows = ranksFromText('Current Season\nDOUBLES\nChampion II\nDivision 2\nSkill Rating 1,107\nMatches Played 14\nWin Streak 1\nRanked Duel, Diamond III, Division 1, 1,018 MMR');
  assert.deepEqual(rows, [
    { playlist: 'Ranked Doubles', rank: 'Champion II', division: '2', mmr: 1107, matches: 14, winStreak: 1 },
    { playlist: 'Ranked Duel', rank: 'Diamond III', division: '1', mmr: 1018 },
  ]);
});

test('screenshot text keeps rank columns aligned by their geometry', () => {
  const line = (text, left, top) => ({ text, left, top, right: left + 80, bottom: top + 13 });
  const rows = ranksFromImageText([
    line('DUEL', 20, 40), line('DOUBLES', 220, 40), line('Champion I', 20, 100),
    line('Gold II', 220, 100), line('Skill Rating', 3, 150), line('1101', 88, 152),
    line('Skill Rating', 203, 150), line('700', 288, 152), line('Matches Played', 203, 175), line('20', 288, 175),
  ]);
  assert.deepEqual(rows, [
    { playlist: 'Ranked Duel', rank: 'Champion I', division: '', mmr: 1101 },
    { playlist: 'Ranked Doubles', rank: 'Gold II', division: '', mmr: 700, matches: 20 },
  ]);
});
