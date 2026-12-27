// A verse of Hebrew or Greek for skin: which marks to leave out, and the
// stencil as a sheet to print.
import { rows, sheetOf } from './print/poster';

export interface Inked { t: string; say: string; gloss: string }
export const isHebrew = (words: Inked[]) => /[\u05d0-\u05ea]/.test(words.map((w) => w.t).join(''));
/** Without the marks for singing, the end of the verse and the paragraph signs. */
export function clean(word: string, last = false): string {
  const out = word.normalize('NFC').replace(/[\u0591-\u05af\u05bd\u05c0\u05c3\u05c4\u05c5\u200d¶]/g, '').replace(/\u05be$/, '');
  return last ? out.replace(/[.,;··:—\s]+$/u, '') : out;
}
/** Hebrew with only its letters, as a scroll has it. */
export const bare = (word: string) => word.normalize('NFD').replace(/[\u05b0-\u05bc\u05bf\u05c1\u05c2\u05c7]/g, '').normalize('NFC');
export const inked = (words: Inked[], points: boolean) => words.map((w, i) => (points ? clean(w.t, i === words.length - 1) : bare(clean(w.t, i === words.length - 1)))).join(' ');
export const meant = (gloss: string) => gloss.replace(/<[^>]*>/g, '').replace(/[[\]¿]/g, '').replace(/\s+/g, ' ').replace(/\s*!$/, '').trim();

const FACE = { he: "'Ink Hebrew', 'Noto Serif Hebrew', serif", el: "'Noto Serif', 'Gentium Plus', 'Times New Roman', serif" };
/** The words alone, black on nothing, [w] pixels wide. */
export function stencil(text: string, hebrew: boolean, w: number, o: { lines: number; mirror?: boolean; paper?: boolean }): HTMLCanvasElement {
  const probe = sheetOf(10, 10).getContext('2d')!;
  const face = (px: number) => `600 ${px}px ${hebrew ? FACE.he : FACE.el}`;
  probe.font = face(100);
  probe.direction = hebrew ? 'rtl' : 'ltr';
  // As many rows as asked for, broken where they come out most even.
  const whole = probe.measureText(text).width;
  const longest = Math.max(...text.split(' ').map((x) => probe.measureText(x).width));
  let wide = Math.max(longest, whole / o.lines) * 1.02;
  while (rows(probe, text, wide).length > o.lines) wide *= 1.04;
  const parts = rows(probe, text, wide);
  const px = (w * 0.92 * 100) / Math.max(...parts.map((x) => probe.measureText(x).width));
  const out = sheetOf(w, Math.ceil(px * (1.5 * parts.length + 0.25)));
  const c = out.getContext('2d')!;
  if (o.paper) { c.fillStyle = '#fff'; c.fillRect(0, 0, out.width, out.height); }
  if (o.mirror) { c.translate(out.width, 0); c.scale(-1, 1); }
  c.font = face(px);
  c.direction = hebrew ? 'rtl' : 'ltr';
  c.textAlign = 'center';
  c.fillStyle = '#000';
  parts.forEach((x, i) => c.fillText(x, out.width / 2, px * (1.12 + 1.5 * i)));
  return out;
}
