import test from 'node:test';
import assert from 'node:assert/strict';
import { feedUrl, parseInventory, parseRanks, summary, trackerUrl } from '../src/inventory.js';

test('imports legacy columns and keeps IDs, variant details, and quantities', () => {
  const { items } = parseInventory(
    'product id,name,slot,paint,certification,quality,amount,instanceid,blueprint item id\r\n' +
    '1,Octane,Body,Crimson,Striker,Import,3,18446744073709551615,0\r\n' +
    '2,"Decal, Special",Decal,None,,Rare,1,0,12\r\n', 'inventory.csv');
  assert.equal(items[0].category, 'Cars');
  assert.equal(items[0].details.find(([name]) => name === 'Instance ID')[1], '18446744073709551615');
  assert.equal(items[1].name, 'Decal, Special');
  assert.equal(items[1].category, 'Blueprints');
  assert.deepEqual(summary(items), { total: 4, cars: 1, titles: 0, painted: 3 });
});

test('handles the legacy exporter’s unquoted item names', () => {
  const { items } = parseInventory('product id,name,slot,paint,amount\n1,Paint, Splatter,Decal,Lime,2', 'inventory.csv');
  assert.equal(items[0].name, 'Paint, Splatter');
  assert.equal(items[0].category, 'Decals');
  assert.equal(items[0].quantity, 2);
});

test('imports top-level titles and ranks from a BOM-prefixed JSON export', () => {
  const data = parseInventory('\uFEFF{"inventory":[{"name":"Carbon","slot":"Wheels"},{"name":"Rocketeer","slot":"Player Title"}],"titles":["Est. 2016"],"ranks":[{"playlist":"Doubles","rank":"Champion II","mmr":1284}]}', 'inventory.json');
  assert.deepEqual(data.items.map((item) => item.category), ['Wheels', 'Titles', 'Titles']);
  assert.equal(data.ranks[0].mmr, 1284);
  assert.equal(summary(data.items).titles, 2);
});

test('rejects unrelated files and malformed rank snapshots', () => {
  assert.throws(() => parseInventory('Player,Goals\nJordan,12', 'inventory.csv'), /needs/);
  assert.throws(() => parseRanks([{ playlist: 'Doubles', rank: 'Gold I', mmr: -1 }]), /MMR/);
  assert.throws(() => parseRanks([{ playlist: 'Doubles', rank: 'Gold I' }, { playlist: 'doubles', rank: 'Gold II' }]), /unique/);
  assert.throws(() => feedUrl('http://example.com/ranks.json'));
  assert.throws(() => feedUrl('https://user:secret@example.com/ranks.json'));
  assert.equal(trackerUrl({ platform: 'epic', name: 'a/b c' }),
    'https://rocketleague.tracker.network/rocket-league/profile/epic/a%2Fb%20c/overview');
});
