// Study paths built by Siege (POST /api/siege/path): a topic in, a path out,
// each step a passage with a short title, a note and a question to think
// over. The person edits it and keeps it as one of their studies
// (src/lib/studies.ts), so it can be followed and shared like any other.
import type { Book } from './tools';

const LANGUAGE_NAMES: Record<string, string> = { en: 'English', es: 'Spanish', de: 'German', fr: 'French', it: 'Italian', vi: 'Vietnamese' };
const LANGS = new Set(Object.keys(LANGUAGE_NAMES));

export interface PathBody {
  topic: string;
  steps: number;
  lang: string;
}

export interface PathStep {
  ref: string;
  title: string;
  note: string;
  question: string;
}

export interface BuiltPath {
  title: string;
  intro: string;
  steps: PathStep[];
}

export function readPathBody(raw: unknown): PathBody | null {
  if (!raw || typeof raw !== 'object') return null;
  const b = raw as Record<string, unknown>;
  const topic = typeof b.topic === 'string' ? b.topic.trim().slice(0, 300) : '';
  if (topic.length < 2) return null;
  const n = Number(b.steps);
  return {
    topic,
    steps: Number.isFinite(n) ? Math.max(3, Math.min(12, Math.round(n))) : 7,
    lang: typeof b.lang === 'string' && LANGS.has(b.lang) ? b.lang : 'en',
  };
}

export function pathNote(b: PathBody): string {
  return [
    `Build a Bible study path on: ${b.topic}`,
    `Look up the passages first. Then write exactly ${b.steps} steps that build on each other, in an order that teaches well (often the order of the story or of the Bible).`,
    'Each step is one passage a person can read in a few minutes (usually 3 to 20 verses), never a whole long book.',
    'Write nothing but this, one item per line:',
    'TITLE: a short title for the path',
    'INTRO: one or two sentences on what the path covers',
    'STEP: [[BOOK.C.V-V]] | a short step title | two or three sentences on what to notice | one question to think over',
    'Use the passage token form, such as [[JHN.3.1-21]] or [[ROM.8.28-39]]. Every STEP line has exactly three | marks.',
    `Write the titles, notes and questions in ${LANGUAGE_NAMES[b.lang] ?? 'English'}.`,
  ].join('\n');
}

const TOKEN = /^\[\[([1-4]?[A-Z]{2,4}[A-Z0-9]?)\.(\d+)(?:\.(\d+))?(?:-(\d+)(?:\.(\d+))?)?\]\]$/;

/** Reads Siege's lines; steps whose passage is not in this Bible are left out. */
export function parsePath(text: string, books: Book[]): BuiltPath {
  const byCode = new Map(books.map((b) => [b.code, b]));
  let title = '';
  let intro = '';
  const steps: PathStep[] = [];
  const seen = new Set<string>();
  for (const raw of text.split('\n')) {
    const line = raw.replace(/^[\s*#>-]+/, '').replace(/\*\*/g, '').trim();
    const m = /^(TITLE|INTRO|STEP)\s*:\s*(.*)$/i.exec(line);
    if (!m) continue;
    const kind = m[1].toUpperCase();
    const rest = m[2].trim();
    if (kind === 'TITLE') title ||= rest;
    else if (kind === 'INTRO') intro ||= rest;
    else {
      const parts = rest.split('|').map((p) => p.trim());
      const t = TOKEN.exec(parts[0] ?? '');
      if (!t) continue;
      const book = byCode.get(t[1]);
      const chapter = Number(t[2]);
      if (!book || chapter < 1 || chapter > book.chapters) continue;
      const ref = parts[0].slice(2, -2);
      if (seen.has(ref)) continue;
      seen.add(ref);
      steps.push({ ref, title: parts[1] ?? '', note: parts[2] ?? '', question: parts.slice(3).join(' | ') });
    }
  }
  return { title, intro, steps };
}
