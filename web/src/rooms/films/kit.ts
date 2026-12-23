// What the word films draw with. A film is 1080 by 1920, and every picture of
// it depends only on the time, so that it can be stopped, moved and recorded.
export const W = 1080;
export const H = 1920;
export type Word = [text: string, size: number, row: number, start: number];
export interface Line {
  fx: string;
  at: number;
  to: number;
  w: Word[];
}
export interface FilmData {
  id: string;
  ref: string;
  t: string;
  end: number;
  cues: number[];
  lines: Line[];
}
export type Ctx = CanvasRenderingContext2D;

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (v: number) => ((v = clamp(v)), v * v * (3 - 2 * v));
export const out = (v: number) => 1 - (1 - clamp(v)) ** 4;
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** The same number for the same [i], between 0 and 1. */
export const rnd = (i: number) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export const font = (size: number, weight = 400) => `${weight} ${size}px Spectral, Georgia, serif`;

const sheet = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h });
let round: HTMLCanvasElement | null = null;
/** A soft round light, to be drawn at any size. */
export function spot(): HTMLCanvasElement {
  if (round) return round;
  round = sheet(256, 256);
  const g = round.getContext('2d')!;
  const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  r.addColorStop(0, 'rgba(255,214,140,1)');
  r.addColorStop(0.35, 'rgba(240,170,80,.35)');
  r.addColorStop(1, 'rgba(200,120,40,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 256, 256);
  return round;
}

/** The light around bright words: drawn small, and laid over soft and large. */
export class Glow {
  private small = sheet(W / 8, H / 8);
  readonly g = this.small.getContext('2d')!;
  private smaller = sheet(W / 20, H / 20);
  clear() {
    this.g.clearRect(0, 0, W / 8, H / 8);
  }
  lay(x: Ctx, strength: number) {
    if (strength <= 0) return;
    const s = this.smaller.getContext('2d')!;
    s.clearRect(0, 0, W / 20, H / 20);
    s.imageSmoothingQuality = 'high';
    s.drawImage(this.small, 0, 0, W / 20, H / 20);
    x.save();
    x.globalCompositeOperation = 'lighter';
    x.imageSmoothingQuality = 'high';
    x.globalAlpha = Math.min(1, strength * 0.55);
    x.drawImage(this.small, 0, 0, W, H);
    x.globalAlpha = Math.min(1, strength);
    x.drawImage(this.smaller, 0, 0, W, H);
    x.restore();
  }
}

export interface Placed {
  text: string;
  size: number;
  big: number;
  weight: number;
  x: number;
  y: number;
  start: number;
  row: number;
  i: number;
  /** Its letters, with the middle of each measured from the word's own middle. */
  letters: { c: string; x: number }[];
}
const SIZE = [68, 150, 330];
const ROOM = 940;
/** Puts the words of a line on the screen: rows in the middle, the marked ones large. */
export function place(x: Ctx, line: Line, middle = H / 2): Placed[] {
  const rows: Placed[][] = [];
  line.w.forEach(([text, big, row, start], i) => (rows[row] ??= []).push({ text, big, weight: big ? 600 : 400, size: SIZE[big], x: 0, y: 0, start, row, i, letters: [] }));
  const all = rows.filter(Boolean).map((words) => {
    const measure = () => {
      const wide = words.map((w) => ((x.font = font(w.size, w.weight)), x.measureText(w.text).width));
      const gaps = words.slice(1).map((w, n) => Math.min(w.size, words[n].size) * 0.16 + 13);
      return { wide, gaps, sum: [...wide, ...gaps].reduce((a, b) => a + b, 0) };
    };
    // A row that is too wide: its large words give way first.
    let got = measure();
    if (got.sum > ROOM) {
      const large = got.wide.reduce((a, b, n) => a + (words[n].big ? b : 0), 0);
      const k = large ? Math.max(0.55, (ROOM - (got.sum - large)) / large) : 1;
      for (const w of words) if (w.big) w.size *= k;
      got = measure();
      if (got.sum > ROOM) for (const w of words) w.size *= ROOM / got.sum;
      got = measure();
    }
    const { wide, gaps, sum } = got;
    let at = (W - sum) / 2;
    words.forEach((w, n) => {
      w.x = at + wide[n] / 2;
      at += wide[n] + (gaps[n] ?? 0);
      x.font = font(w.size, w.weight);
      w.letters = [...w.text].map((c, j) => ({ c, x: x.measureText(w.text.slice(0, j)).width + x.measureText(c).width / 2 - wide[n] / 2 }));
    });
    return { words, high: Math.max(...words.map((w) => w.size)) };
  });
  const step = (h: number) => h * 0.98 + 20;
  let y = middle - all.reduce((a, r) => a + step(r.high), 0) / 2;
  for (const r of all) {
    for (const w of r.words) w.y = y + r.high * 0.74 + 10;
    y += step(r.high);
  }
  return all.flatMap((r) => r.words);
}

export function dust(x: Ctx, t: number, a: number) {
  if (a <= 0.01) return;
  x.save();
  x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 60; i++) {
    const z = 0.3 + rnd(i) * 1.4;
    const s = z * 7;
    x.globalAlpha = a * (0.12 + 0.38 * Math.abs(Math.sin(t * 0.5 + i * 2)));
    x.drawImage(spot(), ((rnd(i + 90) * W + Math.sin(t * 0.3 + i) * 30 * z) % W) - s, ((H * 2 + rnd(i + 200) * H - t * 14 * z) % H) - s, s * 2, s * 2);
  }
  x.restore();
}
/** Lines of light on moving water, from [top] to the bottom. */
export function water(x: Ctx, t: number, a: number, top: number, colour: string, rough = 1) {
  if (a <= 0.01) return;
  x.save();
  x.globalCompositeOperation = 'lighter';
  x.strokeStyle = colour;
  for (let i = 0; i < 40; i++) {
    const d = i / 40;
    const y = top + d * d * (H - top) + 10;
    x.globalAlpha = a * (0.1 + 0.4 * rnd(i)) * (1 - d * 0.5) * (0.6 + 0.4 * Math.sin(t * 0.7 + i));
    x.lineWidth = 1 + d * 3;
    x.beginPath();
    for (let X = 0; X <= W; X += 24) {
      const k = (Math.sin((X * 0.006) / (0.35 + d) + t * (1.1 + rnd(i)) + i * 1.7) * 6 * (0.3 + d * 2) + Math.sin(X * 0.013 + t * 1.7 + i) * 4 * (0.2 + d)) * rough;
      if (X) x.lineTo(X, y + k);
      else x.moveTo(X, y + k);
    }
    x.stroke();
  }
  x.restore();
}
/** Streaks blown from the right to the left. */
export function gusts(x: Ctx, t: number, a: number, colour = '200,205,210') {
  if (a <= 0.01) return;
  x.save();
  x.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const v = 900 + rnd(i) * 2200;
    const long = 120 + rnd(i + 3) * 420;
    const X = W + long - ((t * v + rnd(i + 11) * 9999) % (W + long * 2));
    const y = rnd(i + 40 + Math.floor((t * v + rnd(i + 11) * 9999) / (W + long * 2)) * 7) * H;
    const g = x.createLinearGradient(X, 0, X + long, 0);
    g.addColorStop(0, `rgba(${colour},${a * (0.12 + 0.4 * rnd(i + 5))})`);
    g.addColorStop(1, `rgba(${colour},0)`);
    x.strokeStyle = g;
    x.lineWidth = 1 + rnd(i + 8) * 3;
    x.beginPath();
    x.moveTo(X, y);
    x.quadraticCurveTo(X + long / 2, y + 30 * Math.sin(t * 2 + i), X + long, y - 24);
    x.stroke();
  }
  x.restore();
}
export function rainfall(x: Ctx, t: number, a: number) {
  if (a <= 0.01) return;
  x.save();
  x.strokeStyle = '#a9bfcc';
  for (let i = 0; i < 220; i++) {
    const z = 0.4 + rnd(i) * 0.9;
    const y = ((t * 2300 * z + rnd(i + 7) * 4000) % (H + 300)) - 150;
    const X = rnd(i + 31) * (W + 200) - 100 - y * 0.06;
    x.globalAlpha = a * z * 0.42;
    x.lineWidth = z * 2.4;
    x.beginPath();
    x.moveTo(X, y);
    x.lineTo(X - 7 * z, y + 110 * z);
    x.stroke();
  }
  x.restore();
}
export function embers(x: Ctx, t: number, a: number) {
  if (a <= 0.01) return;
  x.save();
  x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 130; i++) {
    const life = (t * (0.25 + rnd(i) * 0.4) + rnd(i + 9)) % 1;
    const s = 4 + rnd(i + 2) * 16 * (1 - life);
    x.globalAlpha = a * (1 - life) * 0.95;
    x.drawImage(spot(), rnd(i + 60) * W + Math.sin(t * 2 + i) * 60 * life - s, H * 1.02 - life * H * 0.95 - s, s * 2, s * 2);
  }
  x.globalAlpha = a * (0.6 + 0.1 * Math.sin(t * 11) + 0.08 * Math.sin(t * 17));
  x.drawImage(spot(), -500, H - 560, W + 1000, 1300);
  x.restore();
}
export function light(x: Ctx, a: number, cx: number, cy: number, size: number) {
  if (a <= 0.005) return;
  x.save();
  x.globalCompositeOperation = 'lighter';
  x.globalAlpha = Math.min(1, a);
  x.drawImage(spot(), cx - size, cy - size, size * 2, size * 2);
  x.restore();
}
export function rays(x: Ctx, t: number, a: number, cx: number, cy: number, colour = '#e7b65c') {
  if (a <= 0.01) return;
  x.save();
  x.globalCompositeOperation = 'lighter';
  x.fillStyle = colour;
  for (let i = 0; i < 30; i++) {
    const at = (i / 30) * 6.283 + t * 0.03 * (i % 2 ? 1 : -1) + rnd(i);
    const w = 0.015 + 0.05 * rnd(i + 3);
    x.globalAlpha = a * (0.04 + 0.1 * rnd(i + 8));
    x.beginPath();
    x.moveTo(cx, cy);
    x.lineTo(cx + 2400 * Math.cos(at - w), cy + 2400 * Math.sin(at - w));
    x.lineTo(cx + 2400 * Math.cos(at + w), cy + 2400 * Math.sin(at + w));
    x.fill();
  }
  x.restore();
}
/** Fills the screen from the top to the bottom through [colours]. */
export function sky(x: Ctx, colours: [number, string][], a = 1) {
  if (a <= 0.005) return;
  const g = x.createLinearGradient(0, 0, 0, H);
  for (const [at, c] of colours) g.addColorStop(at, c);
  x.save();
  x.globalAlpha = Math.min(1, a);
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  x.restore();
}
export function stars(x: Ctx, t: number, a: number, below = H * 0.7) {
  if (a <= 0.01) return;
  x.save();
  x.fillStyle = '#fff3d6';
  for (let i = 0; i < 120; i++) {
    x.globalAlpha = a * (0.3 + 0.7 * Math.abs(Math.sin(t * (0.4 + rnd(i)) + i)));
    x.beginPath();
    x.arc(rnd(i + 50) * W, rnd(i + 70) * below, 1 + rnd(i) * 2.4, 0, 7);
    x.fill();
  }
  x.restore();
}
export function flash(x: Ctx, a: number, colour = '#fffaf0') {
  if (a <= 0.005) return;
  x.save();
  x.globalAlpha = Math.min(1, a);
  x.fillStyle = colour;
  x.fillRect(0, 0, W, H);
  x.restore();
}
