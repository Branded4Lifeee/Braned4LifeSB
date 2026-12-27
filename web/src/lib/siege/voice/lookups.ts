// The words Siege's voice needs that are not in the answer itself: the text
// of the verses it quotes and the sound of the original words it names.
import { chapter, lexicon, translated, type Book } from '../../data';
import { lang } from '../../i18n/index.svelte';
import { LIBROS } from '../../i18n/libros';
import { parseToken } from '../answer';
import type { Lookups } from './spoken';
import { voiceNow } from './voice.svelte';

/** The most verses read out for one quotation. */
const MOST = 6;

export function lookups(byCode: Map<string, Book>, name: (ref: string) => string): Lookups {
  const es = lang.code === 'es';
  return {
    es,
    gravel: voiceNow() === 'gravel',
    name(ref) {
      const b = es && byCode.get(parseToken(ref)?.code ?? '');
      return b && LIBROS[b.code] ? name(ref).replace(b.name.replace(/^Psalms$/, 'Psalm'), LIBROS[b.code].replace(/^Salmos$/, 'Salmo')).replace(b.name, LIBROS[b.code]) : name(ref);
    },
    async verse(ref) {
      const p = parseToken(ref);
      const b = p && byCode.get(p.code);
      if (!p || !b) return '';
      const out: string[] = [];
      for (let c = p.c1; c <= p.c2 && out.length < MOST; c++) {
        const theirs = es ? await translated('spanish', b.id, c).catch(() => new Map<number, string>()) : null;
        for (const v of await chapter(b.id, c)) {
          const n = parseInt(v.label, 10);
          if (Number.isNaN(n) || (c === p.c1 && p.v1 !== null && n < p.v1)) continue;
          const last = p.v2 ?? p.v1;
          if (c === p.c2 && last !== null && n > last) continue;
          out.push(theirs?.get(n) ?? v.english);
          if (out.length >= MOST) break;
        }
      }
      return out.join(' ');
    },
    async word(strong) {
      const m = /^([HG])0*(\d+)([a-z]?)$/i.exec(strong.trim());
      if (!m) return '';
      const l = m[1].toUpperCase();
      for (const k of [`${l}${m[2].padStart(4, '0')}${m[3]}`, `${l}${m[2]}${m[3]}`, `${l}${m[2].padStart(4, '0')}`]) {
        const e = await lexicon(k);
        if (e) return e.translit.normalize('NFD').replace(/[^\p{L}\s-]/gu, '');
      }
      return '';
    },
  };
}
