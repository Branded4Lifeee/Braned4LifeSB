// The last step before an answer goes out: every verse token must name a
// passage that exists, verse words the model typed itself are swapped for the
// real verse, and sentences that claim to speak for God are taken out.
import { parseRef, refName, token, strongNumber, type Book, type Db, type Ref } from './tools';

/** [[ROM.8.28]], [[q:JHN.3.16]], [[w:G26]]; also ⟦…⟧, which some models prefer. */
const TOKEN = /(?:\[\[|⟦)\s*(q:|w:)?\s*([^\]⟧\n]{1,40}?)\s*(?:\]\]|⟧)/g;

export interface Checked {
  text: string;
  /** Every passage cited, as tokens, in order, once each. */
  refs: string[];
  /** Tokens that named nothing and were turned into plain words. */
  dropped: number;
  /** Quotations the model typed that were swapped for the real verse. */
  swapped: number;
  /** Sentences taken out for speaking for God. */
  removed: number;
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const PROPHECY =
  /[^.!?\n]*\b(God (has )?(told|tells|is telling|is saying to|showed|revealed to) (me|you)|the Lord (has )?(told|showed|revealed (it )?to) me|thus says the Lord to you|I prophesy|I have a word from the Lord|God wants me to tell you)\b[^.!?\n]*[.!?]?/gi;

/**
 * @param verses the verses the lookups returned in this answer, token to text,
 *   to recognise a quotation the model typed.
 */
/**
 * words: the Strong's numbers the tools returned. A word token for any other
 * number is taken out, so Siege cannot point to a word it never looked up.
 */
export function check(text: string, books: Book[], verses: Map<string, string>, lastVerse?: Map<string, number>, words?: Set<string>): Checked {
  const refs: string[] = [];
  let dropped = 0;
  let swapped = 0;
  let removed = 0;

  // Typed quotations of eight words or more that match a verse looked up.
  const known = [...verses].map(([ref, t]) => [ref, norm(t)] as const).filter(([, t]) => t.length > 20);
  let out = text.replace(/[“"]([^“”"\n]{40,600})[”"]/g, (all, inner: string) => {
    const q = norm(inner);
    if (q.split(' ').length < 8) return all;
    const hit = known.find(([, t]) => t.includes(q) || (q.includes(t) && t.length > 40));
    if (!hit) return all;
    swapped++;
    return `\n[[q:${hit[0]}]]\n`;
  });

  out = out.replace(TOKEN, (_all, kind: string | undefined, body: string) => {
    if (kind === 'w:') {
      const s = strongNumber(body);
      if (s && (!words || words.has(s.plain))) return `[[w:${s.plain}]]`;
      dropped++;
      return '';
    }
    const r = parseRef(body, books);
    if (!r || (lastVerse && !fits(r, lastVerse))) {
      dropped++;
      return body.replace(/\./g, ' ');
    }
    const t = token(r);
    if (!refs.includes(t)) refs.push(t);
    // Quote a single passage of a few verses at most.
    if (kind === 'q:') {
      const span = r.c1 === r.c2 && r.v1 !== null ? (r.v2 ?? r.v1) - r.v1 : 99;
      return span <= 5 ? `[[q:${t}]]` : `[[${t}]]`;
    }
    return `[[${t}]]`;
  });

  // Plain references a model wrote without brackets stay plain words; that is fine.
  out = out.replace(PROPHECY, () => {
    removed++;
    return '';
  });

  out = out.replace(/\n{3,}/g, '\n\n').trim();
  return { text: out, refs, dropped, swapped, removed };
}

/** "Romans 8:28-30" for a token, for the plain-text copy of an answer. */
export function nameOf(tok: string, books: Book[]): string {
  const r = parseRef(tok, books);
  return r ? refName(r) : tok;
}

const fits = (r: Ref, last: Map<string, number>) => {
  const end = last.get(`${r.book.id}.${r.c2}`);
  const start = last.get(`${r.book.id}.${r.c1}`);
  if (start === undefined || end === undefined) return false;
  return (r.v1 ?? 1) <= start && (r.v2 ?? 1) <= end;
};

/** The last verse of every chapter the answer cites, to catch "Romans 8:99". */
export async function lastVerses(text: string, books: Book[], db: Db): Promise<Map<string, number>> {
  const wanted = new Set<string>();
  for (const m of text.matchAll(TOKEN)) {
    if (m[1] === 'w:') continue;
    const r = parseRef(m[2], books);
    if (r) for (const c of new Set([r.c1, r.c2])) wanted.add(`${r.book.id}.${c}`);
  }
  const out = new Map<string, number>();
  const keys = [...wanted].slice(0, 60);
  if (!keys.length) return out;
  const rows = (
    await db
      .prepare(`SELECT book, chapter, MAX(CAST(label AS INTEGER)) AS last FROM verse WHERE ${keys.map(() => '(book = ? AND chapter = ?)').join(' OR ')} GROUP BY book, chapter`)
      .bind(...keys.flatMap((k) => k.split('.').map(Number)))
      .all<{ book: number; chapter: number; last: number }>()
  ).results;
  for (const r of rows) out.set(`${r.book}.${r.chapter}`, r.last);
  return out;
}
