import test from 'node:test';
import assert from 'node:assert/strict';
import { photoData, publishedPayload } from '../service/index.js';
import { carryPhotos } from '../src/photos.js';

test('public snapshots drop local editing and raw inventory fields', () => {
  const profile = {
    name: 'Driver', platform: 'epic', handle: 'DriverRL', bio: 'Weekend player',
    shareKey: 'local-editing-key', feed: 'https://example.invalid/private-feed',
    items: [{ name: 'Fennec', category: 'Cars', paint: 'Titanium White', quantity: 2, raw: [['Instance ID', 'private']], details: [['Product ID', '1']] }],
    ranks: [{ playlist: 'Doubles', rank: 'Champion I', mmr: 1234 }],
  };
  const output = publishedPayload(profile);
  assert.equal(output.items[0].quantity, 2);
  assert.equal(output.ranks[0].mmr, 1234);
  assert.equal(output.handle, 'DriverRL');
  assert.equal(output.shareKey, undefined);
  assert.equal(output.feed, undefined);
  assert.equal(output.items[0].raw, undefined);
  assert.equal(output.items[0].details, undefined);
});

test('only static raster data and matching inventory variants retain uploaded photos', () => {
  const photo = 'data:image/webp;base64,V0VCUA==';
  assert.equal(photoData(photo), photo);
  assert.equal(photoData('https://example.invalid/user-image'), '');
  assert.equal(photoData('data:image/svg+xml;base64,PHN2Zz4='), '');
  const old = [{ category: 'Cars', name: 'Fennec', paint: 'Titanium White', photo }];
  const imported = carryPhotos(old, [
    { category: 'Cars', name: 'FENNEC', paint: 'Titanium White' },
    { category: 'Cars', name: 'Fennec', paint: 'Crimson' },
  ]);
  assert.equal(imported[0].photo, photo);
  assert.equal(imported[1].photo, undefined);
});
