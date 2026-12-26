// Posters, posts and slides, drawn like wood type on a letterpress: every line
// of the large words fills the page's width, over an engraving cut to pure ink.
// The same words also make a dark picture for a phone or a big screen.
import qrcode from 'qrcode-generator';
import { artPath, host } from '../host';
import { printFonts } from './plain';
import { writePdf, type Sheet } from './pdf';

export interface Words {
  /** A small line above everything: who it is from. */
  top?: string;
  big: string;
  /** What to know: the day, the place. */
  facts?: string[];
  line?: string;
  verse?: string;
  ref?: string;
  foot?: string;
  /** An address drawn as a square code. */
  code?: string;
  /** The code is what the poster is for: twice the size, with the words beside it. */
  scan?: boolean;
  art: number;
  ink?: string;
  /** On a screen: the verse is what matters, so it is large and [big] small. */
  plain?: boolean;
}
export const INKS = ['#a3201a', '#14110e', '#1c4a6e', '#2c5a34'];
const DARK = '#14110e';
const PAPER = '#fff';
const NIGHT = '#0b0908';
const CREAM = '#f8eed9';
const GOLD = '#f0bf62';
type C = CanvasRenderingContext2D;

let ready: Promise<unknown> | null = null;
/** The letters, taken from the app's own files so that they work with no connection. */
export const letters = () => (ready ??= Promise.all([['PressSlab', 'ZillaSlab-SemiBold.ttf'], ['PressText', 'Spectral-Regular.ttf'], ['PressBold', 'Spectral-SemiBold.ttf']].map(async ([as, file]) => {
  const b = await host.asset(`fonts/${file}`);
  if (b) document.fonts.add(await new FontFace(as, await b.arrayBuffer()).load());
})).catch(() => (ready = null)));

const slab = (n: number) => `${n}px PressSlab, serif`;
const text = (n: number) => `${n}px PressText, serif`;
const bold = (n: number) => `${n}px PressBold, serif`;

export const sheetOf = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
const pictures = new Map<number, Promise<ImageBitmap | null>>();
const pictureOf = (n: number) => {
  if (!pictures.has(n)) pictures.set(n, host.asset(artPath(n, true)).then((b) => (b ? createImageBitmap(b) : null)).catch(() => null));
  return pictures.get(n)!;
};

/** The words in rows no wider than [wide]. */
export function rows(c: C, words: string, wide: number): string[] {
  const out: string[] = [];
  for (const part of words.split('\n')) {
    let row = '';
    for (const x of part.split(/\s+/).filter(Boolean)) {
      const next = row ? `${row} ${x}` : x;
      if (row && c.measureText(next).width > wide) { out.push(row); row = x; } else row = next;
    }
    if (row) out.push(row);
  }
  return out;
}

/** The large words in one to four lines, each as wide as the page, as tall as [high] allows. */
export function setLarge(widthAt100: (s: string) => number, words: string, wide: number, high: number): { t: string; size: number }[] {
  const list = words.split(/\s+/).filter(Boolean);
  let best: { t: string; size: number }[] = [];
  let most = 0;
  const cut = (from: number, left: number, got: string[]) => {
    if (left === 1) {
      const lines = [...got, list.slice(from).join(' ')].map((t) => ({ t, size: Math.min((wide / widthAt100(t)) * 100, high * 0.62) }));
      const tall = lines.reduce((n, l) => n + l.size * 0.84, 0);
      const k = Math.min(1, high / tall);
      const set = lines.map((l) => ({ t: l.t, size: l.size * k }));
      // As much ink as fits, without one line shouting over the others.
      const small = Math.min(...set.map((l) => l.size));
      const large = Math.max(...set.map((l) => l.size));
      const score = set.reduce((n, l) => n + l.size * widthAt100(l.t) * l.size, 0) * (large > small * 2.6 ? 0.5 : 1);
      if (score > most) { most = score; best = set; }
      return;
    }
    for (let i = from + 1; i <= list.length - left + 1; i++) cut(i, left - 1, [...got, list.slice(from, i).join(' ')]);
  };
  for (let n = 1; n <= Math.min(4, list.length); n++) cut(0, n, []);
  return best;
}

function drawCode(c: C, x: number, y: number, size: number, address: string) {
  const q = qrcode(0, 'M');
  q.addData(address);
  q.make();
  const n = q.getModuleCount();
  const one = size / (n + 4);
  c.fillStyle = '#fff';
  c.fillRect(x, y, size, size);
  c.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) c.fillRect(x + (k + 2) * one, y + (r + 2) * one, one + 0.6, one + 0.6);
}

/** A verse in quotation marks, with those inside it turned to single ones. */
export function quoted(words: string): string {
  const inner = words.trim().replace(/^“([^“”]*)”$/, '$1');
  const even = (inner.match(/“/g) ?? []).length === (inner.match(/”/g) ?? []).length;
  return `“${even ? inner.replace(/“/g, '‘').replace(/”/g, '’') : inner.replace(/[“”]/g, '')}”`;
}

/** How far down each engraving its faces are, where it is not a little above the middle. */
const FACES: Record<number, number> = { 58: 0.08, 15: 0.25, 36: 0.2, 44: 0.2, 59: 0.35, 78: 0.55, 92: 0.3, 93: 0, 88: 0.3 };
function cover(c: C, n: number, p: ImageBitmap, x: number, y: number, w: number, h: number) {
  const k = Math.max(w / p.width, h / p.height);
  const [sw, sh] = [w / k, h / k];
  c.drawImage(p, (p.width - sw) / 2, (p.height - sh) * (FACES[n] ?? 0.42), sw, sh, x, y, w, h);
}

/** An engraving as black ink on nothing: the grey of the scan goes, the cut lines stay. */
function inked(n: number, p: ImageBitmap, w: number, h: number): HTMLCanvasElement {
  const out = sheetOf(w, h);
  const c = out.getContext('2d', { willReadFrequently: true })!;
  c.imageSmoothingQuality = 'high';
  cover(c, n, p, 0, 0, out.width, out.height);
  const d = c.getImageData(0, 0, out.width, out.height);
  const count = new Uint32Array(256);
  for (let i = 0; i < d.data.length; i += 64) count[d.data[i]]++;
  const at = (part: number) => { let n = (d.data.length / 64) * part; let i = 0; while (i < 255 && (n -= count[i]) > 0) i++; return i; };
  const low = at(0.24);
  const high = Math.max(low + 30, at(0.72));
  const ink = parseInt(DARK.slice(1), 16);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = Math.min(1, Math.max(0, (d.data[i] - low) / (high - low)));
    d.data[i] = ink >> 16;
    d.data[i + 1] = (ink >> 8) & 255;
    d.data[i + 2] = ink & 255;
    d.data[i + 3] = 255 * (1 - v * v * (3 - 2 * v));
  }
  c.putImageData(d, 0, 0);
  return out;
}

/** Ink on paper, to be printed. */
export async function press(w: number, h: number, p: Words): Promise<HTMLCanvasElement> {
  await letters();
  const out = sheetOf(w, h);
  const c = out.getContext('2d')!;
  const ink = p.ink ?? INKS[0];
  c.fillStyle = PAPER;
  c.fillRect(0, 0, w, h);
  c.textBaseline = 'alphabetic';
  const u = Math.min(w, h * 0.78) / 100;
  const edge = u * 5;
  c.strokeStyle = DARK;
  c.lineWidth = u * 0.7;
  c.strokeRect(edge, edge, w - edge * 2, h - edge * 2);
  c.lineWidth = u * 0.18;
  c.strokeRect(edge + u * 1.2, edge + u * 1.2, w - edge * 2 - u * 2.4, h - edge * 2 - u * 2.4);
  const x = edge + u * 4;
  const wide = w - x * 2;
  let y = edge + u * 4;
  c.textAlign = 'center';
  if (p.top) {
    let size = u * 3.6;
    c.font = slab(size);
    while (c.measureText(p.top).width > wide && size > u * 1.6) c.font = slab((size *= 0.94));
    c.fillStyle = DARK;
    y += size;
    c.fillText(p.top, w / 2, y);
    y += u * 1.6;
  }
  // The large words.
  c.font = slab(100);
  const large = setLarge((s) => c.measureText(s).width, p.big.toUpperCase(), wide, h * (p.facts?.length ? 0.27 : 0.33));
  c.fillStyle = ink;
  for (const l of large) {
    c.font = slab(l.size);
    y += l.size * 0.74;
    c.fillText(l.t, w / 2, y);
    y += l.size * 0.1;
  }
  y += u * 1.6;
  // What stands under the picture is set first, from the foot up.
  let foot = h - edge - u * 4;
  const code = p.code ? u * (p.scan ? 34 : 15) : 0;
  const beside = wide - (code ? code + u * 4 : 0);
  type Line = { t: string; f: string; s: number; ink: string };
  const low: Line[] = [];
  const put = (t: string, f: (n: number) => string, s: number, col: string, across: number, least = 0.6) => {
    let size = s;
    let r: string[];
    do { c.font = f(size); r = rows(c, t, across); size *= 0.94; } while (r.length > (f === text ? 5 : 2) && size > s * least);
    size /= 0.94;
    for (const line of r) low.push({ t: line, f: f(size), s: size, ink: col });
  };
  if (p.verse) put(quoted(p.verse), text, u * 3.1, DARK, beside, 0.72);
  if (p.ref) put(p.ref, bold, u * 2.6, ink, beside);
  if (p.scan && p.line) { put(p.line, bold, u * 5, DARK, beside); low.push({ t: '', f: text(u), s: u * 1.6, ink: DARK }); }
  if (p.foot) put(p.foot, text, u * (p.scan ? 3.2 : 2.3), DARK, beside);
  const tall = low.reduce((n, l) => n + l.s * 1.3, 0);
  const block = Math.max(tall, code);
  if (code) drawCode(c, w - x - code, foot - code, code, p.code!);
  c.textAlign = 'left';
  let ly = foot - block + (block - tall) / 2;
  for (const l of low) { ly += l.s * 1.3; c.font = l.f; c.fillStyle = l.ink; c.fillText(l.t, x, ly - l.s * 0.3); }
  foot -= block + (block ? u * 3 : 0);
  // The day and the place.
  c.textAlign = 'center';
  const facts: { t: string; s: number; f: string; col: string }[] = [];
  if (p.line && !p.scan) { c.font = bold(u * 4); const r = rows(c, p.line, wide); for (const t of r) facts.push({ t, s: u * 4, f: bold(u * 4), col: DARK }); }
  for (const f of p.facts ?? []) {
    let size = u * 6.4;
    c.font = slab(size);
    while (c.measureText(f).width > wide && size > u * 3) c.font = slab((size *= 0.95));
    for (const t of rows(c, f, wide)) facts.push({ t, s: size, f: slab(size), col: DARK });
  }
  let fy = foot - facts.reduce((n, f) => n + f.s * 1.2, 0);
  const under = fy - u * 2;
  for (const f of facts) { fy += f.s * 1.2; c.font = f.f; c.fillStyle = f.col; c.fillText(f.t, w / 2, fy - f.s * 0.28); }
  // The picture takes what is left.
  const pic = await pictureOf(p.art);
  if (pic && under - y > u * 12) {
    c.drawImage(inked(p.art, pic, wide, under - y), x, y, wide, under - y);
    c.fillStyle = DARK;
    c.fillRect(x, y, wide, u * 0.5);
    c.fillRect(x, under - u * 0.5, wide, u * 0.5);
  }
  return out;
}

/** Light on dark, for a phone or a big screen, upright or lying down. */
export async function screen(w: number, h: number, p: Words): Promise<HTMLCanvasElement> {
  await letters();
  const out = sheetOf(w, h);
  const c = out.getContext('2d')!;
  const wideSheet = w > h * 1.2;
  c.fillStyle = NIGHT;
  c.fillRect(0, 0, w, h);
  const pic = await pictureOf(p.art);
  c.imageSmoothingQuality = 'high';
  if (pic) {
    if (wideSheet) cover(c, p.art, pic, w * 0.42, 0, w * 0.58, h);
    else cover(c, p.art, pic, 0, 0, w, h * 0.8);
  }
  const s = wideSheet ? c.createLinearGradient(0, 0, w, 0) : c.createLinearGradient(0, 0, 0, h);
  const stops: [number, number][] = wideSheet ? [[0, 1], [0.42, 1], [0.6, 0.62], [1, 0.12]] : [[0, 0.5], [0.16, 0.12], [0.36, 0.35], [0.56, 0.9], [0.78, 1], [1, 1]];
  for (const [at, a] of stops) s.addColorStop(at, `rgba(11,9,8,${a})`);
  c.fillStyle = s;
  c.fillRect(0, 0, w, h);
  const u = (wideSheet ? h * 0.9 : Math.min(w, h * 0.8)) / 100;
  const x = u * 7;
  const wide = wideSheet ? w * 0.53 - x : w - x * 2;
  c.font = slab(100);
  const large = setLarge((t) => c.measureText(t).width, p.big.toUpperCase(), wide, h * (wideSheet ? 0.44 : p.facts?.length ? 0.27 : 0.34));
  type Line = { t: string; f: string; s: number; ink: string; step: number; before: number };
  const set: Line[] = [];
  const add = (t: string, f: (n: number) => string, size: number, ink: string, before = 0, most = 2) => {
    let n = size;
    let r: string[];
    do { c.font = f(n); r = rows(c, t, wide); n *= 0.94; } while (r.length > most && n > size * 0.55);
    n /= 0.94;
    r.forEach((line, i) => set.push({ t: line, f: f(n), s: n, ink, step: n * 1.24, before: i ? 0 : before }));
  };
  if (p.top) add(p.top, bold, u * 3.8, GOLD, 0);
  if (p.plain) add(p.big, bold, u * 5, GOLD);
  else large.forEach((l, i) => set.push({ t: l.t, f: slab(l.size), s: l.size, ink: CREAM, step: l.size * 0.84, before: i ? 0 : u * 1.2 }));
  if (p.line) add(p.line, bold, u * 4.6, CREAM, u * 2.6);
  (p.facts ?? []).forEach((f, i) => add(f, slab, u * 6, GOLD, i ? 0 : u * 2.6));
  if (p.verse) add(p.plain ? p.verse : quoted(p.verse), text, u * (p.plain ? 8.4 : 3.9), CREAM, u * 3, p.plain ? 8 : 4);
  if (p.ref) add([p.ref, p.foot].filter(Boolean).join('   '), bold, u * 3.2, GOLD, u * 1.2);
  else if (p.foot) add(p.foot, bold, u * 3.2, GOLD, u * 2);
  const tall = set.reduce((n, l) => n + l.step + l.before, 0);
  let y = wideSheet ? (h - tall) / 2 : h - u * 7 - tall;
  c.textAlign = 'left';
  for (const l of set) {
    y += l.before + l.step;
    c.font = l.f;
    c.fillStyle = l.ink;
    c.fillText(l.t, x, y - l.step * (l.step < l.s ? 0.1 : 0.26));
  }
  return out;
}

/** A dark picture with nothing on it, for words from another program to stand on. */
export async function backdrop(w: number, h: number, art: number): Promise<HTMLCanvasElement> {
  const out = sheetOf(w, h);
  const c = out.getContext('2d')!;
  c.fillStyle = NIGHT;
  c.fillRect(0, 0, w, h);
  const pic = await pictureOf(art);
  c.imageSmoothingQuality = 'high';
  if (pic) cover(c, art, pic, 0, 0, w, h);
  const s = c.createRadialGradient(w / 2, h / 2, h * 0.1, w / 2, h / 2, w * 0.62);
  s.addColorStop(0, 'rgba(11,9,8,0.78)');
  s.addColorStop(0.55, 'rgba(11,9,8,0.66)');
  s.addColorStop(1, 'rgba(11,9,8,0.9)');
  c.fillStyle = s;
  c.fillRect(0, 0, w, h);
  return out;
}

const jpeg = (c: HTMLCanvasElement, q = 0.9) => new Promise<Blob>((give, no) => c.toBlob((b) => (b ? give(b) : no(new Error('picture'))), 'image/jpeg', q));
export const pictureFile = (c: HTMLCanvasElement) => jpeg(c, 0.92);

/** Whole sheets as pictures, one to a page. */
export async function sheetsPdf(list: HTMLCanvasElement[], size: { w: number; h: number }, title: string): Promise<Blob> {
  const fonts = await printFonts();
  if (!fonts) throw new Error('fonts');
  const sheets: Sheet[] = [];
  for (const c of list) sheets.push({ ops: [{ k: 'pic', x: 0, y: 0, w: size.w, h: size.h, jpeg: new Uint8Array(await (await jpeg(c)).arrayBuffer()), pw: c.width, ph: c.height, look: c }] });
  return writePdf(sheets, size, fonts, title);
}

/** A small card, as [w] by [h] pixels, for a sheet of ten. */
export interface Card { big: string; verse: string; ref: string; foot: string; code: string; art: number }
export async function card(w: number, h: number, p: Card): Promise<HTMLCanvasElement> {
  await letters();
  const out = sheetOf(w, h);
  const c = out.getContext('2d')!;
  c.fillStyle = PAPER;
  c.fillRect(0, 0, w, h);
  const u = h / 100;
  const side = w * 0.3;
  const pic = await pictureOf(p.art);
  if (pic) c.drawImage(inked(p.art, pic, side, h), 0, 0, side, h);
  const x = side + u * 5;
  const wide = w - x - u * 6;
  c.fillStyle = INKS[0];
  let size = u * 15;
  let r: string[];
  do { c.font = slab(size); r = rows(c, p.big, wide); size *= 0.95; } while (r.length > 2 || r.length * size > u * 30);
  size /= 0.95;
  let y = u * 6;
  for (const t of r) { y += size * 0.94; c.fillText(t, x, y); }
  y += u * 4;
  const code = u * 32;
  const low = h - u * 5 - code;
  c.fillStyle = DARK;
  size = u * 8.4;
  const words = quoted(p.verse);
  do { c.font = text(size); r = rows(c, words, wide); size *= 0.95; } while (r.length * size * 1.14 > low - y && size > u * 4.4);
  size /= 0.95;
  for (const t of r) { y += size * 1.14; c.fillText(t, x, y); }
  drawCode(c, w - u * 5 - code, low, code, p.code);
  c.font = bold(u * 6.4);
  c.fillText(p.ref, x, low + u * 12, wide - code);
  c.font = text(u * 5.4);
  rows(c, p.foot, wide - code - u * 2).slice(0, 2).forEach((t, i) => c.fillText(t, x, low + u * (20 + i * 6.6)));
  return out;
}

/** Ten cards to a sheet, with marks to cut along. */
export function tenUp(cards: HTMLCanvasElement[], size: { w: number; h: number }): HTMLCanvasElement {
  const k = cards[0].width / 252;
  const out = sheetOf(size.w * k, size.h * k);
  const c = out.getContext('2d')!;
  c.fillStyle = '#fff';
  c.fillRect(0, 0, out.width, out.height);
  const [w, h] = [cards[0].width, cards[0].height];
  const [x, y] = [(out.width - w * 2) / 2, (out.height - h * 5) / 2];
  for (let i = 0; i < 10; i++) c.drawImage(cards[i % cards.length], x + (i % 2) * w, y + Math.floor(i / 2) * h);
  c.strokeStyle = '#b9b2a6';
  c.lineWidth = k * 0.5;
  c.setLineDash([k * 4, k * 4]);
  c.beginPath();
  for (let i = 0; i <= 2; i++) { c.moveTo(x + i * w, y - 12 * k); c.lineTo(x + i * w, y + h * 5 + 12 * k); }
  for (let i = 0; i <= 5; i++) { c.moveTo(x - 12 * k, y + i * h); c.lineTo(x + w * 2 + 12 * k, y + i * h); }
  c.stroke();
  return out;
}

/** One sheet, printed on one side and folded twice: a cover, two pages inside and a back. */
export interface Tract { big: string; verse: string; ref: string; art: number; left: string; right: string; pray: string; prayHead: string; back: string[]; code: string }
export async function folded(w: number, h: number, p: Tract): Promise<HTMLCanvasElement> {
  const out = sheetOf(w, h);
  const c = out.getContext('2d')!;
  c.fillStyle = PAPER;
  c.fillRect(0, 0, w, h);
  const [pw, ph] = [w / 2, h / 2];
  const front = await press(pw, ph, { big: p.big, verse: p.verse, ref: p.ref, art: p.art });
  c.drawImage(front, pw, ph);
  const u = pw / 100;
  const block = (words: string, f: (n: number) => string, size: number, y: number, ink = DARK) => {
    c.font = f(size);
    c.fillStyle = ink;
    for (const t of rows(c, words, pw - u * 18)) { y += size * 1.36; c.fillText(t, u * 9, y); }
    return y;
  };
  // Inside, upside down on the sheet so that it stands upright once folded.
  const inside = (draw: () => void, x: number) => { c.save(); c.translate(x + pw, ph); c.rotate(Math.PI); draw(); c.restore(); };
  c.textAlign = 'left';
  const fit = (parts: [string, (n: number) => string, number, string?][], high: number) => {
    let k = 1;
    const tall = () => parts.reduce((n, [t, f, s]) => { c.font = f(s * k); return n + rows(c, t, pw - u * 18).length * s * k * 1.36 + u * 3; }, 0);
    while (tall() > high && k > 0.6) k *= 0.96;
    let y = u * 8;
    for (const [t, f, s, ink] of parts) y = block(t, f, s * k, y, ink) + u * 3;
  };
  inside(() => fit([[p.left, text, u * 5.8]], ph - u * 16), pw);
  inside(() => fit([[p.right, text, u * 5.4], [p.prayHead, bold, u * 5.4, INKS[0]], [p.pray, text, u * 5.4]], ph - u * 16), 0);
  // The back.
  c.save();
  c.translate(0, ph);
  const code = u * 34;
  drawCode(c, (pw - code) / 2, u * 16, code, p.code);
  c.textAlign = 'center';
  let y = u * 60;
  p.back.forEach((t, i) => { const s = i ? u * 4.6 : u * 5.6; c.font = i ? text(s) : bold(s); c.fillStyle = DARK; for (const r of rows(c, t, pw - u * 20)) { y += s * 1.35; c.fillText(r, pw / 2, y); } y += u * 2; });
  c.strokeStyle = '#8d857a';
  c.lineWidth = u * 0.3;
  for (let i = 0; i < 2; i++) { c.beginPath(); c.moveTo(u * 14, ph - u * (22 - i * 10)); c.lineTo(pw - u * 14, ph - u * (22 - i * 10)); c.stroke(); }
  c.restore();
  // Where to fold.
  c.strokeStyle = '#cfc8bb';
  c.lineWidth = u * 0.2;
  c.setLineDash([u, u * 2]);
  c.beginPath(); c.moveTo(0, ph); c.lineTo(w, ph); c.moveTo(pw, 0); c.lineTo(pw, h); c.stroke();
  return out;
}

// What goes on cloth: ink only, with nothing behind it (notes/WEAR.md).
export interface Wear { layout: 'words' | 'picture' | 'both'; big: string; verse: string; ref: string; art: number; /** Light ink, for a dark shirt. */ light: boolean; spot: string }
/** The lit parts of an engraving as light ink, or its dark lines as dark ink, [w] by [h]. */
async function plate(n: number, w: number, h: number, light: boolean, round = false): Promise<HTMLCanvasElement | null> {
  const p = await pictureOf(n);
  if (!p) return null;
  const out = inked(n, p, w, h);
  const c = out.getContext('2d')!;
  if (light) {
    const d = c.getImageData(0, 0, out.width, out.height);
    for (let i = 0; i < d.data.length; i += 4) { d.data[i] = 246; d.data[i + 1] = 235; d.data[i + 2] = 214; d.data[i + 3] = 255 - d.data[i + 3]; }
    c.putImageData(d, 0, 0);
  }
  c.globalCompositeOperation = 'destination-in';
  c.beginPath();
  if (round) c.arc(w / 2, h / 2, Math.min(w, h) / 2, 0, Math.PI * 2);
  else { const r = w / 2; c.moveTo(0, h); c.lineTo(0, r); c.arc(r, r, r, Math.PI, 0); c.lineTo(w, h); c.closePath(); }
  c.fill();
  return out;
}

/** A verse without the quotation marks left over from a longer saying. */
const whole = (v: string) => quoted(v).slice(1, -1);
export async function wearable(w: number, h: number, p: Wear): Promise<HTMLCanvasElement> {
  await letters();
  const out = sheetOf(w, h);
  const c = out.getContext('2d')!;
  const main = p.light ? '#f6ebd6' : DARK;
  const u = w / 100;
  c.textAlign = 'center';
  c.fillStyle = main;
  let y = 0;
  let low = h;
  const line = (t: string, f: string, size: number, ink: string) => { c.font = f; c.fillStyle = ink; low -= size * 1.3; c.fillText(t, w / 2, low + size, w); };
  line(p.ref, bold(u * 4), u * 4, p.spot);
  if (p.layout !== 'picture') {
    c.font = text(u * 3.6);
    const words = rows(c, whole(p.verse), w * 0.86);
    if (words.length <= 4) for (const t of words.reverse()) line(t, text(u * 3.6), u * 3.6, main);
    low -= u * 2;
    c.font = slab(100);
    const set = setLarge((s) => c.measureText(s).width, p.big.toUpperCase(), w, p.layout === 'both' ? h * 0.26 : low);
    const tall = set.reduce((n, l) => n + l.size * 0.84, 0);
    let ty = p.layout === 'both' ? low - tall : (low - tall) / 2;
    if (p.layout === 'both') low -= tall + u * 3;
    set.forEach((l, i) => { c.font = slab(l.size); c.fillStyle = i === set.length - 1 ? p.spot : main; ty += l.size * 0.74; c.fillText(l.t, w / 2, ty); ty += l.size * 0.1; });
  } else low -= u * 3;
  if (p.layout !== 'words') {
    const pw = Math.min(w * (p.layout === 'both' ? 0.84 : 0.94), low - y);
    const got = await plate(p.art, pw, low - y, p.light);
    if (got) c.drawImage(got, (w - pw) / 2, y);
  }
  return out;
}

/** The art as it sits on cloth of a color, for the eye only. */
export function onCloth(art: HTMLCanvasElement, cloth: string, w = 720, h = 860): HTMLCanvasElement {
  const out = sheetOf(w, h);
  const c = out.getContext('2d')!;
  c.fillStyle = cloth;
  c.fillRect(0, 0, w, h);
  // A knit: fine up and down rows, and a soft fold of light.
  for (let x = 0; x < w; x += 3) { c.fillStyle = `rgba(${x % 2 ? '255,255,255' : '0,0,0'},${0.03 + Math.random() * 0.035})`; c.fillRect(x, 0, 1.4, h); }
  for (let y = 0; y < h; y += 4) { c.fillStyle = `rgba(0,0,0,${0.02 + Math.random() * 0.03})`; c.fillRect(0, y, w, 1); }
  const k = Math.min((w * 0.76) / art.width, (h * 0.84) / art.height);
  c.globalAlpha = 0.96;
  c.drawImage(art, (w - art.width * k) / 2, (h - art.height * k) / 2, art.width * k, art.height * k);
  c.globalAlpha = 1;
  const fold = c.createLinearGradient(0, 0, w, h);
  fold.addColorStop(0, 'rgba(255,255,255,0.09)'); fold.addColorStop(0.35, 'rgba(255,255,255,0)'); fold.addColorStop(0.6, 'rgba(0,0,0,0.12)'); fold.addColorStop(0.8, 'rgba(255,255,255,0.04)'); fold.addColorStop(1, 'rgba(0,0,0,0.22)');
  c.fillStyle = fold;
  c.fillRect(0, 0, w, h);
  return out;
}

/** Words set around a ring: from the top going right, or along the foot. */
function around(c: C, words: string, x: number, y: number, r: number, size: number, foot = false) {
  c.save();
  c.textAlign = 'center';
  const gap = size * 0.06;
  const all = [...words].reduce((n, ch) => n + c.measureText(ch).width + gap, 0);
  let at = -all / 2;
  for (const ch of words) {
    const wide = c.measureText(ch).width + gap;
    const a = ((at + wide / 2) / r) * (foot ? -1 : 1);
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.fillText(ch, 0, foot ? r + size * 0.72 : -r);
    c.restore();
    at += wide;
  }
  c.restore();
}
/** Words as large as they fit on a ring, [part] of the way around it. */
function ringSize(c: C, words: string, r: number, most: number, part = 0.42) {
  let size = most;
  for (;;) { c.font = slab(size); if (c.measureText(words).width * 1.08 < 2 * Math.PI * r * part || size < most * 0.4) return size; size *= 0.95; }
}

/** A round sticker or patch. */
export async function roundel(size: number, p: { top: string; foot: string; art: number; field: string; ink: string }): Promise<HTMLCanvasElement> {
  await letters();
  const out = sheetOf(size, size);
  const c = out.getContext('2d')!;
  const m = size / 2;
  const disc = (r: number, ink: string) => { c.beginPath(); c.arc(m, m, r, 0, Math.PI * 2); c.fillStyle = ink; c.fill(); };
  disc(m, p.field);
  disc(m * 0.965, p.ink);
  disc(m * 0.94, p.field);
  disc(m * 0.665, p.ink);
  disc(m * 0.645, p.field);
  const light = p.ink !== DARK;
  const pic = await plate(p.art, m * 1.27, m * 1.27, light, true);
  if (pic) c.drawImage(pic, m - pic.width / 2, m - pic.height / 2);
  c.fillStyle = p.ink;
  const r = m * 0.72;
  let s = ringSize(c, p.top.toUpperCase(), r, m * 0.19);
  around(c, p.top.toUpperCase(), m, m, r + (m * 0.19 - s) * 0.3, s);
  s = ringSize(c, p.foot, r, m * 0.13, 0.3);
  around(c, p.foot, m, m, r + m * 0.035, s, true);
  return out;
}

/** A long sticker for a bumper, a tank or a toolbox. */
export async function strip(w: number, h: number, p: { big: string; ref: string; field: string; ink: string; spot: string }): Promise<HTMLCanvasElement> {
  await letters();
  const out = sheetOf(w, h);
  const c = out.getContext('2d')!;
  const round = h * 0.12;
  c.fillStyle = p.field;
  c.beginPath(); c.roundRect(0, 0, w, h, round); c.fill();
  c.strokeStyle = p.ink; c.lineWidth = h * 0.02;
  c.beginPath(); c.roundRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1, round * 0.7); c.stroke();
  c.textAlign = 'center';
  c.font = slab(100);
  const set = setLarge((s) => c.measureText(s).width, p.big.toUpperCase(), w * 0.88, h * 0.6);
  let y = h * 0.12 + (h * 0.6 - set.reduce((n, l) => n + l.size * 0.84, 0)) / 2;
  c.fillStyle = p.ink;
  for (const l of set) { c.font = slab(l.size); y += l.size * 0.74; c.fillText(l.t, w / 2, y); y += l.size * 0.1; }
  c.font = bold(h * 0.12);
  c.fillStyle = p.spot;
  c.fillText(p.ref, w / 2, h * 0.87);
  return out;
}

/** The two sides of a coin as line art: black metal, white raised. */
export async function coin(size: number, side: 'front' | 'back', p: { mark: string; under: string; top: string; foot: string; verse: string; ref: string }): Promise<HTMLCanvasElement> {
  await letters();
  const out = sheetOf(size, size);
  const c = out.getContext('2d')!;
  const m = size / 2;
  const [low, high] = ['#1a1511', '#e8dcc2'];
  const disc = (r: number, ink: string) => { c.beginPath(); c.arc(m, m, r, 0, Math.PI * 2); c.fillStyle = ink; c.fill(); };
  disc(m, high);
  disc(m * 0.945, low);
  // A rope of short cuts inside the rim.
  c.strokeStyle = high; c.lineWidth = m * 0.016;
  for (let i = 0; i < 120; i++) { const a = (i / 120) * Math.PI * 2; c.beginPath(); c.moveTo(m + Math.cos(a) * m * 0.915, m + Math.sin(a) * m * 0.915); c.lineTo(m + Math.cos(a + 0.035) * m * 0.875, m + Math.sin(a + 0.035) * m * 0.875); c.stroke(); }
  c.fillStyle = high;
  c.textAlign = 'center';
  if (side === 'front') {
    const r = m * 0.7;
    let s = ringSize(c, p.top.toUpperCase(), r, m * 0.13, 0.42);
    around(c, p.top.toUpperCase(), m, m, r, s);
    s = ringSize(c, p.foot.toUpperCase(), r, m * 0.11, 0.34);
    around(c, p.foot.toUpperCase(), m, m, r, s, true);
    let big = m * 0.95;
    do c.font = slab(big); while ((c.measureText(p.mark).width > m * 1.12 || big > m * 0.8) && (big *= 0.95) > 10);
    c.fillText(p.mark, m, m + big * 0.24);
    c.font = slab(m * 0.15);
    c.fillText(p.under.toUpperCase(), m, m + big * 0.24 + m * 0.2, m * 1.1);
  } else {
    let s = m * 0.17;
    let r: string[];
    do { c.font = text(s); r = rows(c, p.verse, m * 1.28); s *= 0.95; } while (r.length * s * 1.25 > m * 0.95 && s > m * 0.06);
    s /= 0.95;
    let y = m - (r.length * s * 1.25) / 2 - m * 0.04;
    for (const t of r) { y += s * 1.25; c.fillText(t, m, y - s * 0.2); }
    c.font = bold(m * 0.11);
    c.fillText(p.ref, m, y + m * 0.16);
  }
  return out;
}
export const printFile = (c: HTMLCanvasElement) => new Promise<Blob>((give, no) => c.toBlob((b) => (b ? give(b) : no(new Error('picture'))), 'image/png'));
