// Siege's lookups: read-only questions to the Bible database (BIBLE, built by
// tool/build_siege_db.py from the app's own data). Each tool takes the JSON the
// model sends and gives back small JSON for it to read. Verses are named with
// reference tokens (book code, chapter, verse, as "ROM.8.28-30") so the answer
// can cite them and the app can show the real text.
import { ALIASES } from '../verses';
import { UK_COUNTRIES } from '../region';
import { kindOf, type Library } from './library';
import { describeGrammar } from '../../src/lib/grammar';

/** The little of D1 used here; tests pass SQLite from Node in the same shape. */
export interface Db {
  prepare(sql: string): {
    bind(...values: unknown[]): {
      all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
      first<T = Record<string, unknown>>(): Promise<T | null>;
    };
  };
}

export interface ToolContext {
  db: Db;
  /** Two-letter country of the visit: the King James is held back in the UK (worker/region.ts). */
  country?: string | null;
  /** How much of the library a search looks in when it names no scope. */
  library?: Library;
  /** More tools for this request only, such as remember for signed-in people. */
  extra?: { specs: ToolSpec[]; handlers: Record<string, (input: Record<string, unknown>) => Promise<unknown>> };
}

/** Every tool this request may use. */
export const specsFor = (ctx: ToolContext): ToolSpec[] => [...TOOL_SPECS, ...(ctx.extra?.specs ?? [])];

export interface Book {
  id: number;
  code: string;
  name: string;
  section: string;
  chapters: number;
  canon: 'protestant' | 'deutero' | 'other';
}

// Books -------------------------------------------------------------------------

const bookLists = new WeakMap<Db, Promise<Book[]>>();

export function books(db: Db): Promise<Book[]> {
  let p = bookLists.get(db);
  if (!p) {
    p = db
      .prepare('SELECT id, code, name, section, chapters, canon FROM book ORDER BY id')
      .bind()
      .all<Book>()
      .then((r) => r.results);
    bookLists.set(db, p);
    p.catch(() => bookLists.delete(db));
  }
  return p;
}

const squash = (s: string) => s.toLowerCase().replace(/[\s.]/g, '');

export function findBook(text: string, list: Book[]): Book | undefined {
  const t = text.trim();
  const code = list.find((b) => b.code === t.toUpperCase());
  if (code) return code;
  const typed = squash(t);
  const name = ALIASES.get(typed);
  return (
    list.find((b) => b.name === name) ??
    list.find((b) => squash(b.name) === typed) ??
    (typed.length >= 3 ? list.find((b) => squash(b.name).startsWith(typed)) : undefined)
  );
}

// References ----------------------------------------------------------------------

/** A passage: a whole chapter when v1 is null. */
export interface Ref {
  book: Book;
  c1: number;
  v1: number | null;
  c2: number;
  v2: number | null;
}

/**
 * "ROM.8.28-30", "ROM.8.38-9.2", "Romans 8:28-30", "1 Cor 13", "Jude 3".
 * Null when it names no book or chapter that exists.
 */
export function parseRef(text: string, list: Book[]): Ref | null {
  const s = text.trim().replace(/[–—]/g, '-');
  let m = /^([1-4]?[A-Z][A-Z0-9]{1,6})\.(\d+)(?:\.(\d+))?(?:-(\d+)(?:\.(\d+))?)?$/.exec(s);
  let bookText: string, c1: number, v1: number | null, a: number | null, b: number | null;
  if (m) {
    [bookText, c1, v1, a, b] = [m[1], Number(m[2]), m[3] ? Number(m[3]) : null, m[4] ? Number(m[4]) : null, m[5] ? Number(m[5]) : null];
  } else {
    m = /^(.*?[A-Za-z])\.?\s*(\d+)(?:\s*[:.]\s*(\d+))?(?:\s*-\s*(\d+)(?:\s*[:.]\s*(\d+))?)?$/.exec(s);
    if (!m) return null;
    [bookText, c1, v1, a, b] = [m[1], Number(m[2]), m[3] ? Number(m[3]) : null, m[4] ? Number(m[4]) : null, m[5] ? Number(m[5]) : null];
  }
  const book = findBook(bookText, list);
  if (!book) return null;
  // A book of one chapter is cited by verse alone: "Jude 3".
  if (book.chapters === 1 && v1 === null && c1 > 1) [c1, v1] = [1, c1];
  let c2 = c1;
  let v2 = v1;
  if (a !== null && b !== null) [c2, v2] = [a, b];
  else if (a !== null) {
    if (v1 === null) c2 = a;
    else v2 = a;
  }
  if (c1 < 1 || c1 > book.chapters || c2 < c1 || c2 > book.chapters) return null;
  if (v1 !== null && v2 !== null && c2 === c1 && v2 < v1) v2 = v1;
  return { book, c1, v1, c2, v2 };
}

/** The token for a passage: "ROM.8.28-30", "ROM.8.38-9.2", "PSA.23". */
export function token(r: Ref): string {
  const start = `${r.book.code}.${r.c1}${r.v1 !== null ? `.${r.v1}` : ''}`;
  if (r.c2 === r.c1 && (r.v2 === r.v1 || r.v2 === null)) return start;
  if (r.c2 === r.c1) return `${start}-${r.v2}`;
  return `${start}-${r.c2}${r.v2 !== null ? `.${r.v2}` : ''}`;
}

/** As people write it: "Romans 8:28-30", "Jude 3", "Psalm 23". */
export function refName(r: Ref): string {
  const name = r.book.code === 'PSA' && r.c1 === r.c2 ? 'Psalm' : r.book.name;
  const one = r.book.chapters === 1;
  const place = (c: number, v: number | null) => (v === null ? `${c}` : one ? `${v}` : `${c}:${v}`);
  let s = `${name} ${place(r.c1, r.v1)}`;
  if (r.c2 !== r.c1) s += `-${place(r.c2, r.v2)}`;
  else if (r.v2 !== null && r.v2 !== r.v1) s += `-${r.v2}`;
  return s;
}

const verseRef = (book: Book, chapter: number, verse: number): Ref => ({ book, c1: chapter, v1: verse, c2: chapter, v2: verse });

// The WHERE clause for verses inside a passage, on columns book, chapter and a
// verse number expression.
function within(r: Ref, verse: string): { sql: string; args: number[] } {
  const v1 = r.v1 ?? 0;
  const v2 = r.v2 ?? 9999;
  if (r.c1 === r.c2) return { sql: `book = ? AND chapter = ? AND ${verse} BETWEEN ? AND ?`, args: [r.book.id, r.c1, v1, v2] };
  return {
    sql: `book = ? AND chapter BETWEEN ? AND ? AND (chapter > ? OR ${verse} >= ?) AND (chapter < ? OR ${verse} <= ?)`,
    args: [r.book.id, r.c1, r.c2, r.c1, v1, r.c2, v2],
  };
}

const LABEL = 'CAST(label AS INTEGER)';

function cut(text: string | null | undefined, max: number): string {
  const t = (text ?? '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const end = t.lastIndexOf(' ', max);
  return t.slice(0, end > max * 0.6 ? end : max) + '…';
}

async function needRef(ctx: ToolContext, text: unknown): Promise<Ref> {
  const r = typeof text === 'string' ? parseRef(text, await books(ctx.db)) : null;
  if (!r) throw new ToolError(`"${String(text)}" is not a passage in this Bible. Use a book code and numbers, as ROM.8.28-30.`);
  return r;
}

export class ToolError extends Error {}

// Translations ---------------------------------------------------------------------

/** Translation codes the tools take, and the code of their rows in tverse (null: the main text). */
const TRANSLATIONS: Record<string, string | null> = {
  bsb: null,
  kjv: 'kjv',
  asv: 'asv',
  es: 'spanish',
  de: 'german',
  fr: 'french',
  it: 'italian',
  vi: 'vietnamese',
};

export const MAIN_TEXT_NOTE = 'Berean Standard Bible (World English Bible in the Apocrypha)';

// The tools ------------------------------------------------------------------------

interface VerseOut {
  ref: string;
  text: string;
  heading?: string;
}

const MOST_VERSES = 60;

async function getPassage(ctx: ToolContext, input: { ref: string; translation?: string }) {
  const r = await needRef(ctx, input.ref);
  const code = (input.translation ?? 'bsb').toLowerCase();
  if (!(code in TRANSLATIONS)) throw new ToolError(`Unknown translation "${input.translation}". Use one of: ${Object.keys(TRANSLATIONS).join(', ')}.`);
  if (code === 'kjv' && ctx.country && UK_COUNTRIES.has(ctx.country.toUpperCase()))
    throw new ToolError('The King James text is not offered in the United Kingdom. Use bsb.');
  const where = TRANSLATIONS[code] === null ? within(r, LABEL) : within(r, 'number');
  const rows =
    TRANSLATIONS[code] === null
      ? (
          await ctx.db
            .prepare(`SELECT chapter, label, heading, text FROM verse WHERE ${where.sql} ORDER BY chapter, ord LIMIT ${MOST_VERSES + 1}`)
            .bind(...where.args)
            .all<{ chapter: number; label: string; heading: string | null; text: string }>()
        ).results
      : (
          await ctx.db
            .prepare(`SELECT chapter, number AS label, NULL AS heading, text FROM tverse WHERE code = ? AND ${where.sql} ORDER BY chapter, number LIMIT ${MOST_VERSES + 1}`)
            .bind(TRANSLATIONS[code], ...where.args)
            .all<{ chapter: number; label: string; heading: string | null; text: string }>()
        ).results;
  if (!rows.length) throw new ToolError(`${refName(r)} has no verses in this translation.`);
  const verses: VerseOut[] = rows.slice(0, MOST_VERSES).map((v) => {
    const out: VerseOut = { ref: `${r.book.code}.${v.chapter}.${v.label}`, text: v.text };
    if (v.heading) out.heading = v.heading;
    return out;
  });
  return {
    passage: token(r),
    name: refName(r),
    translation: code === 'bsb' ? MAIN_TEXT_NOTE : code,
    canon: r.book.canon,
    ...(kindOf(r.book) ? { kind: kindOf(r.book) } : {}),
    verses,
    ...(rows.length > MOST_VERSES ? { more: true, note: `Only the first ${MOST_VERSES} verses. Ask for a shorter passage.` } : {}),
  };
}

const SCOPES: Record<string, string> = {
  ot: "section = 'Old Testament'",
  nt: "section = 'New Testament'",
  bible: "canon = 'protestant'",
  apocrypha: "canon != 'protestant' AND section = 'Apocrypha'",
  outside: "canon != 'protestant' AND section != 'Apocrypha'",
  all: '1',
};

/** FTS5 query from what the model typed: words all present, "quoted words" kept together. */
export function ftsQuery(text: string): string {
  const parts = [...text.matchAll(/"([^"]+)"|([^\s"]+)/g)]
    .map((m) => (m[1] ?? m[2]).replace(/[^\p{L}\p{N}'\s-]/gu, ' ').trim())
    .filter(Boolean);
  return parts.map((p) => `"${p.replace(/"/g, '')}"`).join(' ');
}

async function searchBible(ctx: ToolContext, input: { query: string; scope?: string; limit?: number }): Promise<{ query: string; found: { ref: string; text: string; kind?: string }[] }> {
  const q = ftsQuery(input.query ?? '');
  if (!q) throw new ToolError('Give some words to search for.');
  const limit = Math.min(Math.max(input.limit ?? 15, 1), 25);
  // With a wider library, the Bible keeps the larger half, so many old writings never crowd it out.
  if (!input.scope && ctx.library && ctx.library !== 'bible') {
    const beside = ctx.library === 'all' ? ['outside'] : ['apocrypha'];
    const some = Math.max(2, Math.floor(limit / 3));
    const parts = await Promise.all([searchBible(ctx, { ...input, scope: 'bible', limit: limit - some }), ...beside.map((scope) => searchBible(ctx, { ...input, scope, limit: some }))]);
    return { query: input.query, found: parts.flatMap((p) => p.found) };
  }
  const scope = (input.scope ?? 'bible').toLowerCase();
  let filter = SCOPES[scope];
  const args: unknown[] = [q];
  if (!filter) {
    const b = findBook(scope, await books(ctx.db));
    if (!b) throw new ToolError(`Unknown scope "${input.scope}". Use ot, nt, bible, apocrypha, outside, all or a book code.`);
    filter = 'b.id = ?';
    args.push(b.id);
  }
  const rows = (
    await ctx.db
      .prepare(
        `SELECT b.id, b.code, b.name, b.section, b.chapters, b.canon, v.chapter, v.label, v.text FROM verse_fts f JOIN verse v ON v.id = f.rowid JOIN book b ON b.id = v.book
         WHERE verse_fts MATCH ? AND ${filter} ORDER BY f.rank LIMIT ${limit}`,
      )
      .bind(...args)
      .all<Book & { chapter: number; label: string; text: string }>()
  ).results;
  return { query: input.query, found: rows.map((v) => ({ ref: `${v.code}.${v.chapter}.${v.label}`, text: v.text, ...(kindOf(v) ? { kind: kindOf(v)! } : {}) })) };
}

/** Nave's references, "2.6.16-6.20 13.24.0", as tokens. */
function naveRefs(refs: string | null, list: Book[]): string[] {
  const out: string[] = [];
  for (const p of (refs ?? '').split(/\s+/).filter(Boolean)) {
    const m = /^(\d+)\.(\d+)\.(\d+)(?:-(?:(\d+)\.)?(\d+))?$/.exec(p);
    const book = m && list.find((b) => b.id === Number(m[1]));
    if (!m || !book) continue;
    const c1 = Number(m[2]);
    const v1 = Number(m[3]) || null;
    const c2 = m[4] ? Number(m[4]) : c1;
    const v2 = m[5] ? Number(m[5]) : v1;
    out.push(token({ book, c1, v1, c2, v2 }));
  }
  return out;
}

async function topic(ctx: ToolContext, input: { term: string }) {
  const term = (input.term ?? '').trim();
  if (!term) throw new ToolError('Give a topic.');
  const list = await books(ctx.db);
  const matches = (
    await ctx.db
      .prepare('SELECT id, term FROM topic WHERE term LIKE ? ORDER BY (term = ? COLLATE NOCASE) DESC, length(term) LIMIT 6')
      .bind(`${term}%`, term)
      .all<{ id: number; term: string }>()
  ).results;
  if (!matches.length) return { term, found: false, note: 'No topic of that name. Try a simpler word, or search_bible.' };
  const t = matches[0];
  const parts = (
    await ctx.db
      .prepare('SELECT depth, text, see, refs FROM part WHERE topic = ? ORDER BY ord LIMIT 40')
      .bind(t.id)
      .all<{ depth: number; text: string | null; see: string | null; refs: string | null }>()
  ).results;
  return {
    topic: t.term,
    source: "Nave's Topical Bible",
    outline: parts.map((p) => ({
      ...(p.depth ? { depth: p.depth } : {}),
      ...(p.text ? { heading: p.text } : {}),
      ...(p.see ? { see: p.see } : {}),
      refs: naveRefs(p.refs, list).slice(0, 12),
    })),
    ...(matches.length > 1 ? { other_topics: matches.slice(1).map((m) => m.term) } : {}),
  };
}

async function firstVerses(ctx: ToolContext, wanted: { book: number; chapter: number; verse: number }[]) {
  // One query for the text of many single verses.
  if (!wanted.length) return new Map<string, string>();
  const sql = wanted.map(() => `(book = ? AND chapter = ? AND ${LABEL} = ?)`).join(' OR ');
  const rows = (
    await ctx.db
      .prepare(`SELECT book, chapter, ${LABEL} AS verse, text FROM verse WHERE ${sql}`)
      .bind(...wanted.flatMap((w) => [w.book, w.chapter, w.verse]))
      .all<{ book: number; chapter: number; verse: number; text: string }>()
  ).results;
  return new Map(rows.map((r) => [`${r.book}.${r.chapter}.${r.verse}`, r.text]));
}

async function crossReferences(ctx: ToolContext, input: { ref: string; limit?: number }) {
  const r = await needRef(ctx, input.ref);
  const verse = r.v1 ?? 1;
  const limit = Math.min(Math.max(input.limit ?? 10, 1), 20);
  const list = await books(ctx.db);
  const rows = (
    await ctx.db
      .prepare('SELECT to_book, to_chapter, to_verse, to_end, votes FROM xref WHERE book = ? AND chapter = ? AND verse = ? ORDER BY votes DESC LIMIT ?')
      .bind(r.book.id, r.c1, verse, limit)
      .all<{ to_book: number; to_chapter: number; to_verse: number; to_end: string | null; votes: number }>()
  ).results;
  const texts = await firstVerses(ctx, rows.map((x) => ({ book: x.to_book, chapter: x.to_chapter, verse: x.to_verse })));
  return {
    from: token(verseRef(r.book, r.c1, verse)),
    source: 'OpenBible.info cross-references',
    related: rows.flatMap((x) => {
      const book = list.find((b) => b.id === x.to_book);
      if (!book) return [];
      const end = x.to_end ? /^(?:(\d+):)?(\d+)$/.exec(x.to_end) : null;
      const to: Ref = { book, c1: x.to_chapter, v1: x.to_verse, c2: end?.[1] ? Number(end[1]) : x.to_chapter, v2: end ? Number(end[2]) : x.to_verse };
      return [{ ref: token(to), text: texts.get(`${x.to_book}.${x.to_chapter}.${x.to_verse}`) ?? '', votes: x.votes }];
    }),
  };
}

/** "G26", "g0026", "H7225G" to the padded form the data uses ("G0026", "H7225"), and the plain one ("G26"). */
export function strongNumber(text: string): { key: string; plain: string } | null {
  const m = /^\s*([GgHh])0*(\d{1,5})([A-Za-z]?)\s*$/.exec(text ?? '');
  if (!m) return null;
  const letter = m[1].toUpperCase();
  return { key: `${letter}${m[2].padStart(4, '0')}`, plain: `${letter}${Number(m[2])}` };
}

async function originalWords(ctx: ToolContext, input: { ref: string }) {
  const r = await needRef(ctx, input.ref);
  const verse = r.v1 ?? 1;
  const rows = (
    await ctx.db
      .prepare('SELECT text, translit, gloss, strong, morph FROM word WHERE book = ? AND chapter = ? AND verse = ? ORDER BY pos')
      .bind(r.book.id, r.c1, verse)
      .all<{ text: string; translit: string; gloss: string; strong: string; morph: string }>()
  ).results;
  if (!rows.length) return { ref: token(verseRef(r.book, r.c1, verse)), words: [], note: 'No original-language words are kept for this verse.' };
  const greek = rows.some((w) => /^G/.test(w.strong ?? '')) || /[Ͱ-Ͽἀ-῿]/.test(rows[0].text);
  return {
    ref: token(verseRef(r.book, r.c1, verse)),
    language: greek ? 'Greek' : 'Hebrew or Aramaic',
    words: rows.map((w) => ({
      word: w.text,
      sounds: w.translit,
      means: (w.gloss ?? '').replace(/\s+/g, ' ').trim(),
      ...(strongNumber(w.strong) ? { strong: strongNumber(w.strong)!.plain } : {}),
      ...(w.morph ? { grammar: describeGrammar(w.morph, greek) || w.morph } : {}),
    })),
  };
}

async function wordStudy(ctx: ToolContext, input: { strong: string }) {
  const s = strongNumber(input.strong);
  if (!s) throw new ToolError('Give a Strong\'s number such as G26 or H2617.');
  const lex = await ctx.db
    .prepare('SELECT strong, lemma, translit, gloss, definition FROM lexicon WHERE strong >= ? AND strong < ? ORDER BY strong LIMIT 1')
    .bind(s.key, s.key + '~')
    .first<{ strong: string; lemma: string; translit: string; gloss: string; definition: string }>();
  if (!lex) throw new ToolError(`No word ${s.plain} in the lexicon.`);
  const range = [s.key, s.key + '~'];
  const count = await ctx.db
    .prepare('SELECT COUNT(*) AS n, COUNT(DISTINCT book * 100000 + chapter * 1000 + verse) AS verses FROM word WHERE strong >= ? AND strong < ?')
    .bind(...range)
    .first<{ n: number; verses: number }>();
  const glosses = (
    await ctx.db
      .prepare('SELECT gloss, COUNT(*) AS n FROM word WHERE strong >= ? AND strong < ? GROUP BY gloss ORDER BY n DESC LIMIT 6')
      .bind(...range)
      .all<{ gloss: string; n: number }>()
  ).results;
  const uses = (
    await ctx.db
      .prepare('SELECT DISTINCT book, chapter, verse FROM word WHERE strong >= ? AND strong < ? ORDER BY book, chapter, verse LIMIT 200')
      .bind(...range)
      .all<{ book: number; chapter: number; verse: number }>()
  ).results;
  // Ten verses spread across the book order, not the first ten.
  const step = Math.max(1, Math.floor(uses.length / 10));
  const sample = uses.filter((_, i) => i % step === 0).slice(0, 10);
  const texts = await firstVerses(ctx, sample);
  const list = await books(ctx.db);
  return {
    strong: s.plain,
    word: lex.lemma,
    sounds: lex.translit,
    means: lex.gloss,
    definition: cut(lex.definition, 1500),
    times_used: count?.n ?? 0,
    verses_using_it: count?.verses ?? 0,
    common_glosses: glosses.map((g) => `${(g.gloss ?? '').replace(/\s+/g, ' ').trim()} (${g.n})`),
    sample_verses: sample.flatMap((u) => {
      const book = list.find((b) => b.id === u.book);
      return book ? [{ ref: token(verseRef(book, u.chapter, u.verse)), text: texts.get(`${u.book}.${u.chapter}.${u.verse}`) ?? '' }] : [];
    }),
    source: 'STEPBible lexicons (CC BY 4.0), Abbott-Smith and BDB',
  };
}

export const TYNDALE_CREDIT =
  'Adapted from Tyndale Open Study Notes. The original work by Tyndale House Publishers is available for free at tyndaleopenresources.com. © 2022 Tyndale House Publishers, CC BY-SA 4.0.';

async function studyNotes(ctx: ToolContext, input: { ref: string; sources?: string[] }) {
  const r = await needRef(ctx, input.ref);
  const v = r.v1 ?? 1;
  const want = new Set((input.sources?.length ? input.sources : ['tyndale', 'henry', 'jfb']).map((s) => s.toLowerCase()));
  const notes: { source: string; covers?: string; text: string }[] = [];
  if (want.has('tyndale')) {
    const rows = (
      await ctx.db
        .prepare(
          `SELECT c1, v1, c2, v2, body FROM tnote WHERE book = ? AND (c1 < ? OR (c1 = ? AND v1 <= ?)) AND (c2 > ? OR (c2 = ? AND v2 >= ?))
           ORDER BY (c2 - c1) * 1000 + (v2 - v1) LIMIT 3`,
        )
        .bind(r.book.id, r.c1, r.c1, v, r.c1, r.c1, v)
        .all<{ c1: number; v1: number; c2: number; v2: number; body: string }>()
    ).results;
    // No note on this verse: the nearest one before it in the chapter.
    if (!rows.length) {
      const near = await ctx.db
        .prepare('SELECT c1, v1, c2, v2, body FROM tnote WHERE book = ? AND c1 = ? AND v1 <= ? ORDER BY v1 DESC LIMIT 1')
        .bind(r.book.id, r.c1, v)
        .first<{ c1: number; v1: number; c2: number; v2: number; body: string }>();
      if (near) rows.push(near);
    }
    for (const n of rows)
      notes.push({ source: 'Tyndale', covers: token({ book: r.book, c1: n.c1, v1: n.v1, c2: n.c2, v2: n.v2 }), text: cut(n.body, 1400) });
  }
  for (const [name, table, label] of [
    ['henry', 'henry', 'Matthew Henry'],
    ['jfb', 'jfb', 'Jamieson-Fausset-Brown'],
  ] as const) {
    if (!want.has(name)) continue;
    const n = await ctx.db
      .prepare(`SELECT verse, body FROM ${table} WHERE book = ? AND chapter = ? AND verse <= ? ORDER BY verse DESC LIMIT 1`)
      .bind(r.book.id, r.c1, v)
      .first<{ verse: number; body: string }>();
    if (n) notes.push({ source: label, covers: token(verseRef(r.book, r.c1, Math.max(n.verse, 1))), text: cut(n.body, 1200) });
  }
  return {
    ref: token(r),
    notes,
    ...(notes.some((n) => n.source === 'Tyndale') ? { credit: TYNDALE_CREDIT } : {}),
  };
}

async function bookIntro(ctx: ToolContext, input: { book: string }) {
  const book = findBook(input.book ?? '', await books(ctx.db));
  if (!book) throw new ToolError(`No book "${input.book}".`);
  const i = await ctx.db
    .prepare('SELECT purpose, author, date, setting, body FROM tintro WHERE book = ?')
    .bind(book.id)
    .first<{ purpose: string; author: string; date: string; setting: string; body: string }>();
  const canon =
    book.canon === 'protestant'
      ? 'In every Christian Bible.'
      : book.canon === 'deutero'
        ? 'Read as Scripture by Catholic and Orthodox Christians; Protestants call it Apocrypha.'
        : 'Not in most Christian Bibles (some, such as the Ethiopian Orthodox, include it).';
  if (!i) return { book: book.name, code: book.code, chapters: book.chapters, canon, note: 'No introduction kept for this book.' };
  return {
    book: book.name,
    code: book.code,
    chapters: book.chapters,
    canon,
    purpose: i.purpose,
    author: i.author,
    date: i.date,
    setting: i.setting,
    summary: cut(i.body, 1800),
    credit: TYNDALE_CREDIT,
  };
}

async function dictionary(ctx: ToolContext, input: { term: string }) {
  const term = (input.term ?? '').trim();
  if (!term) throw new ToolError('Give a word to look up.');
  const rows = (
    await ctx.db
      .prepare('SELECT source, term, body FROM dict WHERE term LIKE ? ORDER BY (term = ? COLLATE NOCASE) DESC, length(term) LIMIT 3')
      .bind(`${term}%`, term)
      .all<{ source: string; term: string; body: string }>()
  ).results;
  if (!rows.length) return { term, found: false };
  return { entries: rows.map((e) => ({ source: `${e.source}'s Bible Dictionary`, term: e.term, text: cut(e.body, 1400) })) };
}

async function personPlace(ctx: ToolContext, input: { name: string }) {
  const name = (input.name ?? '').trim();
  if (!name) throw new ToolError('Give a name.');
  const rows = (
    await ctx.db
      .prepare('SELECT id, name, kind, summary, latitude, longitude FROM person WHERE name LIKE ? ORDER BY (name = ? COLLATE NOCASE) DESC, length(name) LIMIT 5')
      .bind(`${name}%`, name)
      .all<{ id: number; name: string; kind: string; summary: string; latitude: number | null; longitude: number | null }>()
  ).results;
  if (!rows.length) return { name, found: false };
  const list = await books(ctx.db);
  const out = [];
  for (const p of rows) {
    const m = (
      await ctx.db
        .prepare('SELECT book, chapter, verse FROM mention WHERE person = ? ORDER BY book, chapter, verse LIMIT 400')
        .bind(p.id)
        .all<{ book: number; chapter: number; verse: number }>()
    ).results;
    const refs = m.flatMap((x) => {
      const b = list.find((bk) => bk.id === x.book);
      return b ? [token(verseRef(b, x.chapter, x.verse))] : [];
    });
    out.push({
      name: p.name,
      kind: p.kind,
      summary: p.summary,
      ...(p.latitude !== null && p.longitude !== null ? { latitude: p.latitude, longitude: p.longitude } : {}),
      mentioned_in_verses: m.length >= 400 ? '400 or more' : m.length,
      first_mentions: refs.slice(0, 10),
    });
  }
  return { matches: out };
}

// What the model is told about each tool ----------------------------------------------

export interface ToolSpec {
  name: string;
  description: string;
  input_schema: { type: 'object'; properties: Record<string, unknown>; required: string[]; additionalProperties: false };
}

const refProp = { type: 'string', description: 'A passage as BOOK.CHAPTER.VERSE, e.g. ROM.8.28-30, JHN.3.16, PSA.23, ROM.8.38-9.2' };

export const TOOL_SPECS: ToolSpec[] = [
  {
    name: 'get_passage',
    description: 'Read the text of a passage (at most 60 verses). Use before quoting or explaining any verse.',
    input_schema: {
      type: 'object',
      properties: { ref: refProp, translation: { type: 'string', enum: Object.keys(TRANSLATIONS), description: 'bsb (default), kjv, asv, or a language: es, de, fr, it, vi' } },
      required: ['ref'],
      additionalProperties: false,
    },
  },
  {
    name: 'search_bible',
    description: 'Find verses by words (all words must appear; put a phrase in "quotes"). Ranked by relevance.',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string' },
        scope: { type: 'string', description: 'bible (the 66 books), ot, nt, apocrypha, outside (old writings that are not in the Bible), all, or one book code. Left out: the person’s own library' },
        limit: { type: 'integer', minimum: 1, maximum: 25 },
      },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'topic',
    description: "Nave's Topical Bible: an outline of what Scripture says on a topic, with references.",
    input_schema: { type: 'object', properties: { term: { type: 'string', description: 'e.g. Forgiveness, Prayer, Faith' } }, required: ['term'], additionalProperties: false },
  },
  {
    name: 'cross_references',
    description: 'Verses related to one verse, strongest first, with their text.',
    input_schema: { type: 'object', properties: { ref: refProp, limit: { type: 'integer', minimum: 1, maximum: 20 } }, required: ['ref'], additionalProperties: false },
  },
  {
    name: 'original_words',
    description: "The Hebrew, Aramaic or Greek words of one verse: transliteration, meaning, Strong's number and grammar.",
    input_schema: { type: 'object', properties: { ref: refProp }, required: ['ref'], additionalProperties: false },
  },
  {
    name: 'word_study',
    description: "A lexicon entry for one original word by Strong's number, how often it is used, and sample verses.",
    input_schema: { type: 'object', properties: { strong: { type: 'string', description: 'e.g. G26, H2617' } }, required: ['strong'], additionalProperties: false },
  },
  {
    name: 'study_notes',
    description: 'Study notes on a verse: Tyndale Open Study Notes, Matthew Henry, Jamieson-Fausset-Brown.',
    input_schema: {
      type: 'object',
      properties: { ref: refProp, sources: { type: 'array', items: { type: 'string', enum: ['tyndale', 'henry', 'jfb'] } } },
      required: ['ref'],
      additionalProperties: false,
    },
  },
  {
    name: 'book_intro',
    description: 'Introduction to a book: purpose, author, date, setting, summary, and which Bibles include it.',
    input_schema: { type: 'object', properties: { book: { type: 'string', description: 'Book code or name, e.g. HEB or Hebrews' } }, required: ['book'], additionalProperties: false },
  },
  {
    name: 'dictionary',
    description: "Easton's and Smith's Bible dictionaries: people, places, customs, words.",
    input_schema: { type: 'object', properties: { term: { type: 'string' } }, required: ['term'], additionalProperties: false },
  },
  {
    name: 'person_place',
    description: 'A person or place in the Bible: summary, map position, and verses that mention them.',
    input_schema: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'], additionalProperties: false },
  },
];

type Handler = (ctx: ToolContext, input: never) => Promise<unknown>;

const HANDLERS: Record<string, Handler> = {
  get_passage: getPassage,
  search_bible: searchBible,
  topic,
  cross_references: crossReferences,
  original_words: originalWords,
  word_study: wordStudy,
  study_notes: studyNotes,
  book_intro: bookIntro,
  dictionary,
  person_place: personPlace,
};

const MOST_CHARACTERS = 8000;

/**
 * Runs one tool. Always answers: a mistake (an unknown passage, a missing
 * input) comes back as {error} for the model to read and correct.
 */
export async function runTool(ctx: ToolContext, name: string, input: unknown): Promise<{ result: unknown; isError: boolean }> {
  const own = ctx.extra?.handlers[name];
  const handler: Handler | undefined = own ? (_c, input) => own(input as Record<string, unknown>) : HANDLERS[name];
  if (!handler) return { result: { error: `No tool named ${name}.` }, isError: true };
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { result: { error: 'The input must be a JSON object.' }, isError: true };
  try {
    let result = await handler(ctx, input as never);
    let text = JSON.stringify(result);
    // Long answers lose their last items until they fit.
    while (text.length > MOST_CHARACTERS && result && typeof result === 'object') {
      const r = result as Record<string, unknown>;
      const key = ['verses', 'found', 'outline', 'related', 'notes', 'entries', 'matches', 'sample_verses', 'words'].find(
        (k) => Array.isArray(r[k]) && (r[k] as unknown[]).length > 1,
      );
      if (!key) break;
      result = { ...r, [key]: (r[key] as unknown[]).slice(0, -1), more: true };
      text = JSON.stringify(result);
    }
    return { result, isError: false };
  } catch (e) {
    if (e instanceof ToolError) return { result: { error: e.message }, isError: true };
    console.error('siege tool', name, e);
    return { result: { error: 'The lookup failed. Try again or use another tool.' }, isError: true };
  }
}

/** The line shown while a tool runs: a text with {placeholders} to translate, and their values. */
export function statusLine(name: string, input: Record<string, unknown>, list: Book[]): { text: string; values: Record<string, string> } {
  const named = (ref: unknown) => {
    const r = typeof ref === 'string' ? parseRef(ref, list) : null;
    return r ? refName(r) : String(ref ?? '');
  };
  switch (name) {
    case 'get_passage':
      return { text: 'Reading {ref}…', values: { ref: named(input.ref) } };
    case 'search_bible':
      return { text: 'Searching the Bible for “{words}”…', values: { words: String(input.query ?? '') } };
    case 'topic':
      return { text: 'Looking up the topic “{words}”…', values: { words: String(input.term ?? '') } };
    case 'cross_references':
      return { text: 'Checking cross-references for {ref}…', values: { ref: named(input.ref) } };
    case 'original_words': {
      const r = typeof input.ref === 'string' ? parseRef(input.ref, list) : null;
      return { text: r && r.book.section === 'New Testament' ? 'Looking at the Greek of {ref}…' : 'Looking at the Hebrew of {ref}…', values: { ref: named(input.ref) } };
    }
    case 'word_study':
      return { text: 'Studying the word {words}…', values: { words: String(input.strong ?? '') } };
    case 'study_notes':
      return { text: 'Reading study notes on {ref}…', values: { ref: named(input.ref) } };
    case 'book_intro':
      return { text: 'Reading the introduction to {words}…', values: { words: findBook(String(input.book ?? ''), list)?.name ?? String(input.book ?? '') } };
    case 'dictionary':
      return { text: 'Looking up “{words}”…', values: { words: String(input.term ?? '') } };
    case 'person_place':
      return { text: 'Looking up {words}…', values: { words: String(input.name ?? '') } };
    default:
      return { text: 'Looking things up…', values: {} };
  }
}
