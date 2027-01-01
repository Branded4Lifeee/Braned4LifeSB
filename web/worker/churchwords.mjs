// How the names of churches are cut into words for the search by name: used
// when the lists are made (scripts/churches.mjs) and when they are asked
// (churches.ts), so that both cut alike.
export const SHARDS = 1200;
/** In so many names that they find nothing by themselves. */
export const COMMON = new Set('church churches baptist methodist united christ christian christs first the of saint god new community chapel lutheran catholic iglesia center presbyterian fellowship ministries ministry missionary de la el in and at a'.split(' '));
/** @param {string} s @returns {string[]} */
export const wordsOf = (s) => s.toLowerCase().normalize('NFD').replace(/[\p{M}'’`.]/gu, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean).map((w) => (w === 'st' || w === 'ste' ? 'saint' : w === 'mt' ? 'mount' : w === '1st' ? 'first' : w));
/** Which file a word is in, by its first three letters. @param {string} word @returns {number} */
export function shard(word) {
  let h = 7;
  for (const c of word.slice(0, 3)) h = (h * 131 + c.charCodeAt(0)) % 1000003;
  return h % SHARDS;
}
