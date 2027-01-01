// What the server needs for search engines and link previews (worker/seo.ts),
// made from the data at build time, not committed:
//   data/art/og/<n>.jpg   each engraving as a preview card, 1200 x 630
//   data/seo/art.json     which engraving belongs to which chapter: {book: [[chapter, n], ...]}
//   data/seo/dictionary.json  the dictionary entries long enough to be worth finding
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const pub = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const data = join(pub, 'data');
const json = (p) => JSON.parse(readFileSync(join(data, p), 'utf8'));
mkdirSync(join(data, 'art/og'), { recursive: true });
mkdirSync(join(data, 'seo'), { recursive: true });

const shade = Buffer.from(
  '<svg width="1200" height="630"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0.55" stop-color="#0a0604" stop-opacity="0"/><stop offset="1" stop-color="#0a0604" stop-opacity="0.85"/></linearGradient></defs><rect width="1200" height="630" fill="url(#g)"/></svg>',
);
const mark = await sharp(join(pub, 'brand/mark.webp')).resize(110, 110, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
const places = {};
let made = 0;
for (const a of json('art.json')) {
  const n = String(a.n).padStart(3, '0');
  // The full pictures come from a download that may fail, and only some are in
  // the app itself; a chapter without either keeps the site's own card.
  const from = [join(data, 'pictures/art', `${a.n}.webp`), join(data, 'pictures/art', `${n}.webp`), join(data, 'art/hero', `${n}.webp`)].find(existsSync);
  if (!from) continue;
  const to = join(data, 'art/og', `${n}.jpg`);
  if (!existsSync(to)) {
    await sharp(from)
      .resize(1200, 630, { fit: 'cover', position: 'attention' })
      .composite([{ input: shade }, { input: mark, left: 1050, top: 484 }])
      .jpeg({ quality: 68, mozjpeg: true })
      .toFile(to);
  }
  (places[a.book] ??= []).push([a.chapter, n]);
  made++;
}
writeFileSync(join(data, 'seo/art.json'), JSON.stringify(places));

const { slug } = await import('../src/lib/slug.ts');
const shards = {};
const size = {};
const names = {};
for (const [term, source, shard] of json('dict/terms.json')) {
  shards[shard] ??= json(`dict/${shard}.json`);
  const s = slug(term);
  size[s] = (size[s] ?? 0) + (shards[shard][`${source}|${term}`] ?? '').length;
  names[s] ??= term;
}
const long = Object.keys(size).filter((s) => size[s] >= 600).map((s) => [s, names[s]]);
writeFileSync(join(data, 'seo/dictionary.json'), JSON.stringify(long));
console.log(`search engines: ${made} preview cards, ${long.length} dictionary entries listed`);
