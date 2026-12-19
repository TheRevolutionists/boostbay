import { photoData } from '../service/index.js';
import { catalogPicture } from './catalog.js';

const maxUpload = 12 * 1024 * 1024;
const illustrations = {
  Cars: 'car-buggy', Wheels: 'wheel', Boosts: 'booster', Decals: 'decal',
  'Goal Explosions': 'explosion', Titles: 'title-award', Toppers: 'topper', Antennas: 'antenna',
  Trails: 'trail', 'Paint Finishes': 'paint', Banners: 'banner', 'Avatar Borders': 'frame',
  Anthems: 'anthem', Blueprints: 'blueprint',
};
const frostyArticle = 'https://www.rocketleague.com/news/frosty-fest-2024-brings-chills-and-thrills-to-rocket-league';
const frostyCDN = 'https://cms-assets.unrealengine.com/cmkr1i7c9047e07n0es5291ez/';
const officialImages = [
  ['Fennec', 'Cars', 'Titanium White', 'https://bucket.psyonix.com/web/news/rl/22.jpg',
    'https://www.rocketleague.com/news/celebrate-7-years-of-rocket-league-with-birthday-ball'],
  ...[
    ['Snowglobe', 'Avatar Borders', 'cmnnuigklqxqp08odgslwywxi'],
    ['Frostycat - Duality [LoFi]', 'Anthems', 'cmnnuii107kob07nak6g11bmy'],
    ['Frosted Flannel', 'Decals', 'cmnnuijeuqxty08odzr4umcl4'],
    ['Decennium (Frosted)', 'Wheels', 'cmnnuikt9r41w07oeoqt5oipg'],
    ['Frostycat - Glide [LoFi]', 'Anthems', 'cmnnuim8k7kq707na1uh9ydq6'],
    ['Ice Cold', 'Titles', 'cmnnuinndr43b07oepqqwliaa'],
    ['Playock (Frosted)', 'Wheels', 'cmnnuip2ir43z07oeaqibsgbf'],
    ['Frostycat - Gold [LoFi]', 'Anthems', 'cmnnuiqoi7ku407naquet0x8x'],
    ['Snowball', 'Trails', 'cmnnuis3rqy1y08odget0ojxe'],
  ].map(([name, category, id]) => [name, category, '', frostyCDN + id, frostyArticle]),
];

const normalized = (value) => String(value || '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '');

export function itemIdentity(item) {
  return [item.name, item.category, item.paint, item.certification, item.rarity].map(normalized).join('|');
}

export function carryPhotos(previous, incoming) {
  const photos = new Map(previous.filter((item) => item.photo).map((item) => [itemIdentity(item), item.photo]));
  return incoming.map((item) => {
    const photo = photos.get(itemIdentity(item));
    return photo ? { ...item, photo } : item;
  });
}

export function itemPicture(item) {
  const fallback = illustrationUrl(item);
  if (photoData(item.photo)) return { url: item.photo, fallback, kind: 'Player photo' };
  if (item.providedImage) return { url: item.providedImage, fallback, kind: 'Image from inventory file' };
  const paint = /^(none|unpainted|default|0|no\s*paint)$/i.test(item.paint) ? '' : item.paint;
  const official = officialImages.find(([name, category, shade]) =>
    normalized(name) === normalized(item.name) && category === item.category && normalized(shade) === normalized(paint));
  if (official) return { url: official[3], source: official[4], fallback, kind: 'Official Rocket League preview' };
  const actual = catalogPicture(item);
  if (actual) return { ...actual, fallback };
  if (item.art) return { url: `${import.meta.env.BASE_URL}images/${item.art}.webp`, fallback, kind: 'Original illustration' };
  return { url: fallback, kind: 'Category illustration' };
}

function illustrationUrl(item) {
  let name = illustrations[item.category] || 'crate';
  if (item.category === 'Cars' && [...normalized(item.name)].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 2) name = 'car-coupe';
  return `${import.meta.env.BASE_URL}images/items/${name}.webp`;
}

export async function preparePhoto(file, edge = 440) {
  if (!file || !['image/png', 'image/jpeg', 'image/webp', 'image/avif'].includes(file.type)) {
    throw new Error('Choose a PNG, JPEG, WebP, or AVIF image.');
  }
  if (file.size > maxUpload) throw new Error('Choose an image under 12 MB.');
  let image;
  try {
    image = await createImageBitmap(file);
  } catch {
    throw new Error('This image could not be opened.');
  }
  try {
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, edge / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const photo = canvas.toDataURL('image/webp', .82);
    if (!photoData(photo)) throw new Error('This photo is too detailed. Try a smaller image.');
    return photo;
  } finally {
    image.close();
  }
}
