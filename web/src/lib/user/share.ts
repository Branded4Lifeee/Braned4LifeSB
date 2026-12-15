// Studies one reader sends another: a reading list, notes or a reading plan,
// as a file or a branded4life.net/s/ link whose body is the same file. Old
// `gecko-study:` codes (base64url of the gzipped file) still open, but are no
// longer made. The same format as lib/data/study_share.dart.

import type { Book } from '../data';
import { HIGHLIGHTS } from './backup';

export type StudyKind = 'list' | 'notes' | 'plan';

export interface StudyEntry {
  book: number;
  /** 0 is a whole book. */
  chapter: number;
  /** 0 is a whole chapter. */
  verse: number;
  note: string;
  highlight: number | null;
}

export interface Study {
  kind: StudyKind;
  title: string;
  entries: StudyEntry[];
  days: number;
  planKey: string | null;
}

export const STUDY_CODE_START = 'b4l-study:';
/** Earlier versions' code start and file key: still read, never written. */
const LEGACY_CODE_START = 'gecko-study:';
const MOST_ENTRIES = 5000;
const LONGEST_TITLE = 120;
const LONGEST_NOTE = 20000;

export class StudyError extends Error {}

function notStudy(): never {
  throw new StudyError('Not a study');
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

function fromBase64Url(text: string): Uint8Array {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_');
}

/** The study as a small readable file. */
export function studyFile(books: Book[], study: Study): string {
  const code = (id: number) => books.find((b) => b.id === id)!.code;
  return JSON.stringify({
    b4lStudy: 1,
    kind: study.kind,
    title: study.title,
    ...(study.kind === 'plan' ? { plan: { days: study.days, ...(study.planKey ? { key: study.planKey } : {}) } } : {}),
    entries: study.entries.map((e) => [
      code(e.book),
      e.chapter,
      e.verse,
      ...(e.note || e.highlight !== null ? [e.note] : []),
      ...(e.highlight !== null ? [e.highlight] : []),
    ]),
  });
}

/** The study file as the body of a /s/ share (kind = the study's kind). */
export const studyBody = (books: Book[], study: Study): unknown => JSON.parse(studyFile(books, study));

/** The study as one line of letters. Only for old codes and tests: shares are /s/ links now. */
export async function studyCode(books: Book[], study: Study): Promise<string> {
  const gz = await pipe(new TextEncoder().encode(studyFile(books, study)), new CompressionStream('gzip'));
  return STUDY_CODE_START + toBase64Url(gz);
}

/**
 * Reads a study from a file or a code, even one pasted in the middle of a
 * message. Places in books this version lacks are counted in `skipped`.
 */
export async function readStudy(books: Book[], text: string): Promise<{ study: Study; skipped: number }> {
  let json = text.trim();
  const prefix = json.includes(STUDY_CODE_START) ? STUDY_CODE_START : LEGACY_CODE_START;
  const start = json.indexOf(prefix);
  if (start >= 0) {
    const code = /[A-Za-z0-9_=-]+/.exec(json.slice(start + prefix.length));
    if (!code) notStudy();
    try {
      json = new TextDecoder('utf-8', { fatal: true }).decode(await pipe(fromBase64Url(code[0]), new DecompressionStream('gzip')));
    } catch {
      notStudy();
    }
  } else if (!json.startsWith('{')) {
    let open = json.indexOf('{"b4lStudy"');
    if (open < 0) open = json.indexOf('{"geckoStudy"');
    const close = json.lastIndexOf('}');
    if (open < 0 || close < open) notStudy();
    json = json.slice(open, close + 1);
  }
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    notStudy();
  }
  const marker = (data as { b4lStudy?: unknown; geckoStudy?: unknown } | null)?.b4lStudy ?? (data as { geckoStudy?: unknown } | null)?.geckoStudy;
  if (!data || typeof data !== 'object' || marker !== 1) notStudy();
  const d = data as Record<string, unknown>;
  const kind = d.kind;
  if ((kind !== 'list' && kind !== 'notes' && kind !== 'plan') || typeof d.title !== 'string' || !Array.isArray(d.entries)) notStudy();
  if (d.entries.length > MOST_ENTRIES) throw new StudyError('Too large to be a study');
  const ids = new Map(books.map((b) => [b.code, b]));
  const entries: StudyEntry[] = [];
  let skipped = 0;
  const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
  for (const each of d.entries) {
    if (!Array.isArray(each) || each.length < 3 || each.length > 5) notStudy();
    const [code, chapter, verse, note = '', highlight = null] = each;
    if (typeof code !== 'string' || !isInt(chapter) || !isInt(verse) || chapter < 0 || verse < 0) notStudy();
    if (typeof note !== 'string' || note.length > LONGEST_NOTE) notStudy();
    if (highlight !== null && (!isInt(highlight) || highlight < 0 || highlight >= HIGHLIGHTS)) notStudy();
    const book = ids.get(code);
    if (!book || chapter > book.chapters || (kind !== 'list' && chapter === 0)) {
      skipped++;
      continue;
    }
    entries.push({ book: book.id, chapter, verse: chapter === 0 ? 0 : verse, note, highlight });
  }
  let days = 0;
  let planKey: string | null = null;
  if (kind === 'plan') {
    const plan = d.plan as Record<string, unknown> | undefined;
    if (!plan || typeof plan !== 'object' || !isInt(plan.days) || entries.length === 0) notStudy();
    days = Math.min(Math.max(plan.days as number, 1), entries.length);
    if (typeof plan.key === 'string' && plan.key.length <= 40) planKey = plan.key;
  }
  const name = d.title.trim();
  return {
    study: {
      kind,
      title: name ? name.slice(0, LONGEST_TITLE) : 'A shared study',
      entries,
      days,
      planKey,
    },
    skipped,
  };
}

/** What a place in a study is called. */
export function entryName(books: Book[], e: { book: number; chapter: number; verse: number }): string {
  const name = books.find((b) => b.id === e.book)?.name ?? '';
  if (e.chapter === 0) return name;
  if (e.verse === 0) return `${name} ${e.chapter}`;
  return `${name} ${e.chapter}:${e.verse}`;
}
