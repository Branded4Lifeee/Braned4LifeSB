// Sets a book of the Bible as pages: the text, the reader's highlights behind
// it and their notes in the margin beside the verse, a title page, a
// dedication, a family page and the credits.
import type { Font } from './font';
import { widthOf, type Face, type Fonts, type Ink, type Op, type Sheet } from './pdf';

export interface Size {
  key: string;
  w: number;
  h: number;
  /** For a bound book: the inner margin is on alternate sides, and the pages come in fours. */
  bound: boolean;
}
export const SIZES: Size[] = [
  { key: 'letter', w: 612, h: 792, bound: false },
  { key: 'a4', w: 595.28, h: 841.89, bound: false },
  { key: 'trade', w: 432, h: 648, bound: true },
  { key: 'digest', w: 396, h: 612, bound: true },
];
export interface Marked {
  chapter: number;
  verse: number;
  /** 0 to 3, or null. */
  highlight: number | null;
  note: string;
}
export interface Wanted {
  size: Size;
  title: string;
  to: string;
  from: string;
  words: string;
  family: string[] | null;
  /** Words the pages carry that are not the Bible's, in the reader's language. */
  say: { to: string; from: string; credits: string[] };
  chapters: { n: number; verses: { n: number; text: string }[] }[];
  marks: Marked[];
}

const INK: Ink = [0.1, 0.08, 0.07];
const RUST: Ink = [0.56, 0.24, 0.1];
const SOFT: Ink = [0.42, 0.38, 0.34];
const RULE: Ink = [0.8, 0.74, 0.64];
/** Paler than on the screen, so the words stay clear on paper. */
const GLOW: Ink[] = [[1, 0.93, 0.62], [0.8, 0.93, 0.76], [0.78, 0.89, 0.98], [0.98, 0.82, 0.84]];

/** Only what the fonts can print; a word in Hebrew letters goes to the Hebrew face, turned to be read from the right. */
export function runsOf(text: string, fonts: Fonts): { f: Face; text: string }[] {
  const has = (font: Font | undefined, c: string) => !!font?.glyph(c.codePointAt(0)!);
  return text
    .replace(/\s+/g, ' ')
    .split(' ')
    .flatMap((w) => {
      const plain = [...w].filter((c) => has(fonts.text, c)).join('');
      const hebrew = /[\u0590-\u05ff]/.test(w) ? [...w].filter((c) => has(fonts.hebrew, c)) : [];
      if (hebrew.length) return [{ f: 'hebrew' as Face, text: hebrew.reverse().join('') }];
      return plain ? [{ f: 'text' as Face, text: plain }] : [];
    });
}

interface Word { f: Face; text: string; w: number; v: number; mark: number | null; sup?: boolean; }

export function setBook(o: Wanted, fonts: Fonts): Sheet[] {
  const { w: W, h: H, bound } = o.size;
  const big = W > 500;
  const size = big ? 11.5 : 10;
  const lead = size * 1.52;
  const small = big ? 8.6 : 7.4;
  const smallLead = small * 1.36;
  const noted = o.marks.filter((m) => m.note.trim());
  const inner = bound ? 54 : 58;
  const outer = bound ? 36 : 48;
  // The notes' own column; without notes, a wide margin to write in.
  const side = Math.round(W * (noted.length ? 0.26 : 0.2));
  const gutter = 16;
  const top = bound ? 58 : 66;
  const foot = H - (bound ? 52 : 60);
  const measure = W - inner - outer - side - gutter;
  const sheets: Sheet[] = [];
  let ops: Op[] = [];
  const page = () => (sheets.push({ ops: (ops = []) }), ops);
  /** Page 1 is on the right, with its inner margin on the left. */
  const right = () => !bound || sheets.length % 2 === 1;
  const middle = (text: string, y: number, s: number, f: Face = 'text', ink = INK, wide = W * 0.72) => {
    let row = '';
    const rows: string[] = [];
    for (const r of runsOf(text, fonts)) {
      const next = row ? `${row} ${r.text}` : r.text;
      if (row && widthOf(fonts[f]!, next, s) > wide) { rows.push(row); row = r.text; } else row = next;
    }
    if (row) rows.push(row);
    for (const t of rows) { ops.push({ k: 'words', x: (W - widthOf(fonts[f]!, t, s)) / 2, y, f, size: s, ink, text: t }); y += s * 1.35; }
    return y;
  };

  // The first pages.
  page();
  let y = middle(o.title, H * 0.36, big ? 46 : 34, 'bold');
  ops.push({ k: 'line', x: W / 2 - 36, y: y - (big ? 24 : 16), w: 72, ink: RUST, thick: 1.2 });
  if (o.to) { y = middle(o.say.to, y + 18, small + 1, 'text', SOFT); middle(o.to, y + 10, big ? 22 : 17, 'text', RUST); }
  if (bound) page();
  if (o.words.trim() || o.from) {
    page();
    y = H * 0.3;
    for (const para of o.words.split(/\n+/).filter((p) => p.trim())) y = middle(para, y, big ? 15 : 12.5, 'text', INK, W * 0.62) + 10;
    if (o.from) { y = middle(o.say.from, y + 20, small + 1, 'text', SOFT); middle(o.from, y + 6, big ? 15 : 12.5, 'bold'); }
    if (bound) page();
  }
  if (o.family) {
    page();
    const x = bound ? inner : 72;
    const wide = W - 2 * x;
    y = top + 30;
    const each = (foot - y) / o.family.length;
    const row = big ? 26 : 21;
    for (const head of o.family) {
      middle(head, y, big ? 17 : 14, 'bold', RUST);
      for (let to = y + 12 + row; to < y + each - 24; to += row) ops.push({ k: 'line', x, y: to, w: wide, ink: RULE, thick: 0.6 });
      y += each;
    }
    if (bound) page();
  }

  // The text.
  let left = 0;
  let noteX = 0;
  let noteY = 0;
  /** Lines of notes that did not fit beside their verse. */
  let waiting: { text: string; f: Face; head: boolean }[] = [];
  let first = 0;
  let last = 0;
  let count = 0;
  const pourNotes = () => {
    while (waiting.length && noteY + smallLead <= foot + 2) {
      const l = waiting.shift()!;
      ops.push({ k: 'words', x: noteX, y: noteY + small, f: l.f, size: small, ink: l.head ? RUST : SOFT, text: l.text });
      noteY += smallLead;
      if (!waiting.length || waiting[0].head) noteY += 5;
    }
  };
  const open = () => {
    page();
    count++;
    left = right() ? inner : outer + side + gutter;
    noteX = right() ? left + measure + gutter : outer;
    y = top;
    noteY = top - size;
    first = 0;
    pourNotes();
  };
  const close = () => {
    if (!count) return;
    const head = `${o.title} ${first && last !== first ? `${first}–${last}` : last || ''}`.trim();
    const f = fonts.text;
    const num = String(count);
    const edge = right();
    const far = edge ? W - outer : outer;
    const w = widthOf(f, head, small);
    ops.push({ k: 'words', x: edge ? far - w : far, y: top - lead - 8, f: 'text', size: small, ink: SOFT, text: head });
    ops.push({ k: 'words', x: edge ? far - widthOf(f, num, small + 1) : far, y: H - (bound ? 28 : 34), f: 'text', size: small + 1, ink: SOFT, text: num });
  };
  const space = widthOf(fonts.text, ' ', size);
  const lineOf = (row: Word[], x: number, wide: number, ends: boolean) => {
    const natural = row.reduce((n, w) => n + w.w, 0) + row.slice(0, -1).filter((w) => !w.sup).length * space;
    const gaps = row.slice(0, -1).filter((w) => !w.sup).length;
    const gap = ends || !gaps ? 0 : Math.min(space * 2.5, (wide - natural) / gaps);
    let at = x;
    for (const [i, w] of row.entries()) {
      const after = i === row.length - 1 || w.sup ? 0 : space + gap;
      const on = w.mark !== null && row[i + 1]?.mark === w.mark && row[i + 1]?.v === w.v;
      if (w.mark !== null) ops.push({ k: 'box', x: at - 1, y: y - size * 0.86, w: w.w + (on ? after + 1 : 2), h: size * 1.18, ink: GLOW[w.mark % 4] });
      at += w.w + after;
    }
    // Words of one kind that stand together are written as one.
    at = x;
    let run: { x: number; w: Word; text: string } | null = null;
    const write = () => run && ops.push({ k: 'words', x: run.x, y: run.w.sup ? y - size * 0.3 : y, f: run.w.f, size: run.w.sup ? size * 0.62 : size, ink: run.w.sup ? RUST : INK, text: run.text, gap });
    for (const [i, w] of row.entries()) {
      if (run && run.w.f === w.f && !run.w.sup && !w.sup) run.text += ` ${w.text}`;
      else { write(); run = { x: at, w, text: w.text }; }
      at += w.w + (i === row.length - 1 || w.sup ? 0 : space + gap);
    }
    write();
  };
  const noteLines = (m: Marked) => {
    const out: typeof waiting = [{ text: `${m.chapter}:${m.verse}`, f: 'bold', head: true }];
    for (const para of m.note.split(/\n+/)) {
      let row = '';
      let f: Face = 'text';
      for (const r of runsOf(para, fonts)) {
        const next = row ? `${row} ${r.text}` : r.text;
        if (row && (r.f !== f || widthOf(fonts[f]!, next, small) > side)) { out.push({ text: row, f, head: false }); row = r.text; } else row = next;
        f = r.f;
        // One word longer than the column, such as a web address, is broken.
        while (widthOf(fonts[f]!, row, small) > side) { let n = row.length - 1; while (n > 1 && widthOf(fonts[f]!, row.slice(0, n), small) > side) n--; out.push({ text: row.slice(0, n), f, head: false }); row = row.slice(n); }
      }
      if (row) out.push({ text: row, f, head: false });
    }
    return out;
  };

  const marks = new Map(o.marks.map((m) => [`${m.chapter}.${m.verse}`, m]));
  if (bound && sheets.length % 2) page();
  open();
  for (const ch of o.chapters) {
    const words: Word[] = [];
    for (const v of ch.verses) {
      const m = marks.get(`${ch.n}.${v.n}`);
      const mark = m?.highlight ?? null;
      if (v.n > 1) { const text = String(v.n); words.push({ f: 'text', text, w: widthOf(fonts.text, text, size * 0.62) + 1.5, v: v.n, mark, sup: true }); }
      for (const r of runsOf(v.text, fonts)) words.push({ ...r, w: widthOf(fonts[r.f]!, r.text, size), v: v.n, mark });
    }
    if (!words.length) continue;
    // A chapter opens with its number, two lines high, and never at the very foot.
    if (y + lead * 3 > foot) { close(); open(); }
    if (y > top) y += lead * 0.9;
    const num = String(ch.n);
    const tall = lead + size * 0.72;
    const numSize = tall / 0.68;
    const dent = widthOf(fonts.bold, num, numSize) + 7;
    ops.push({ k: 'words', x: left, y: y + lead, f: 'bold', size: numSize, ink: RUST, text: num });
    const told = new Set<number>();
    let i = 0;
    let line = 0;
    while (i < words.length) {
      if (y > foot) { close(); open(); }
      const x = line < 2 ? left + dent : left;
      const wide = line < 2 ? measure - dent : measure;
      let w = 0;
      let j = i;
      while (j < words.length) {
        const more = words[j].w + (j > i && !words[j - 1].sup ? space : 0);
        if (j > i && w + more > wide) break;
        w += more;
        j++;
      }
      // A verse's number stays with its first word.
      if (j < words.length && j - 1 > i && words[j - 1].sup) j--;
      const row = words.slice(i, j);
      first ||= ch.n;
      last = ch.n;
      lineOf(row, x, wide, j >= words.length);
      for (const each of row) {
        const m = marks.get(`${ch.n}.${each.v}`);
        if (!m?.note.trim() || told.has(each.v)) continue;
        told.add(each.v);
        if (!waiting.length) noteY = Math.max(noteY, y - small);
        waiting.push(...noteLines(m));
        pourNotes();
      }
      y += lead;
      line++;
      i = j;
    }
    if (line < 2) y += lead;
  }
  while (waiting.length) { close(); open(); last = o.chapters.at(-1)?.n ?? 0; }
  close();

  // The credits, at the back.
  page();
  y = H * 0.56;
  for (const c of o.say.credits) y = middle(c, y, small, 'text', SOFT, W * 0.66) + 6;
  while (bound && sheets.length % 4) page();
  return sheets;
}
