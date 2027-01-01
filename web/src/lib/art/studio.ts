// The verse art studio's drawing: a verse set over a painted backdrop or the
// person's own photo, in a chosen typeface, layout and frame, as a PNG. All
// drawn here on a canvas; nothing is sent anywhere. The app draws the same
// designs in lib/study/art_studio.dart.

export type Frame = 'post' | 'story' | 'square';
export type Layout = 'centre' | 'lower' | 'editorial';
export type Face = 'serif' | 'slab' | 'clear';
export type Backdrop = 'ember' | 'dawn' | 'deep' | 'olive' | 'stars' | 'parchment' | 'photo';

export const FRAMES: Record<Frame, { w: number; h: number }> = {
  post: { w: 1080, h: 1350 },
  story: { w: 1080, h: 1920 },
  square: { w: 1080, h: 1080 },
};

export const FACES: Record<Face, string> = {
  serif: 'Spectral, Georgia, serif',
  slab: "'Zilla Slab', Georgia, serif",
  clear: "'Atkinson Hyperlegible', system-ui, sans-serif",
};

/** Each painted backdrop: its stops top to bottom, a glow, and its ink. */
export const BACKDROPS: Record<Exclude<Backdrop, 'photo'>, { stops: string[]; glow: string; ink: string; accent: string }> = {
  ember: { stops: ['#1a0f0a', '#0b0807', '#2a1208'], glow: '#d9742a', ink: '#f6eee2', accent: '#dcb36a' },
  dawn: { stops: ['#2b1d3a', '#a14d4b', '#f1b26b'], glow: '#ffd59a', ink: '#fff8ee', accent: '#ffe1a8' },
  deep: { stops: ['#04121c', '#0a2e44', '#0f4c5c'], glow: '#5fc6d8', ink: '#eaf6f8', accent: '#9fe3ee' },
  olive: { stops: ['#1c2214', '#3d4a26', '#6f7a3f'], glow: '#d8d28a', ink: '#f6f3e3', accent: '#e6dc96' },
  stars: { stops: ['#05060f', '#0d1330', '#1b1446'], glow: '#8f8cff', ink: '#f1f0ff', accent: '#d8c27a' },
  parchment: { stops: ['#f4ead4', '#eadbb8', '#d9c393'], glow: '#ffffff', ink: '#2a1d10', accent: '#8a4a17' },
};

export interface Design {
  verse: string;
  reference: string;
  frame: Frame;
  layout: Layout;
  face: Face;
  backdrop: Backdrop;
  /** Indexes of the words set in the accent, in italic. */
  bright: number[];
  /** Darkens the edges and adds film grain. */
  film: boolean;
  photo?: CanvasImageSource & { width: number; height: number };
}

/** The verse as words, the way the studio numbers them. */
export function wordsOf(verse: string): string[] {
  return verse.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
}

export interface Placed {
  word: string;
  x: number;
  line: number;
  bright: boolean;
}

/**
 * Breaks the words into lines no wider than [width], measuring each word with
 * [measure] (bright words may be wider). Returns each word's place in its
 * line and the width of every line.
 */
export function flow(
  words: string[],
  bright: Set<number>,
  width: number,
  measure: (word: string, bright: boolean) => number,
  space: number,
): { placed: Placed[]; widths: number[] } {
  const placed: Placed[] = [];
  const widths: number[] = [];
  let x = 0;
  let line = 0;
  words.forEach((word, i) => {
    const on = bright.has(i);
    const w = measure(word, on);
    if (x > 0 && x + space + w > width) {
      widths[line] = x;
      line++;
      x = 0;
    }
    const at = x === 0 ? 0 : x + space;
    placed.push({ word, x: at, line, bright: on });
    x = at + w;
  });
  widths[line] = x;
  return { placed, widths };
}

/** The starting size for a verse of this many letters in this frame. */
export function startSize(letters: number, frame: Frame): number {
  const base = letters > 300 ? 46 : letters > 180 ? 58 : letters > 90 ? 72 : 92;
  return frame === 'story' ? base + 8 : frame === 'square' ? base - 6 : base;
}

function paintBackdrop(ctx: CanvasRenderingContext2D, d: Design, W: number, H: number) {
  if (d.backdrop === 'photo' && d.photo) {
    const p = d.photo;
    const scale = Math.max(W / p.width, H / p.height);
    const w = p.width * scale;
    const h = p.height * scale;
    ctx.drawImage(p, (W - w) / 2, (H - h) / 2, w, h);
    // A shade so the words read on any photo.
    const shade = ctx.createLinearGradient(0, 0, 0, H);
    const where = d.layout === 'lower' ? [0, 0.15, 0.55, 0.92] : [0, 0.6, 0.6, 0.6];
    shade.addColorStop(0, `rgba(0,0,0,${where[1]})`);
    shade.addColorStop(0.5, `rgba(0,0,0,${where[2]})`);
    shade.addColorStop(1, `rgba(0,0,0,${where[3]})`);
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, H);
    return;
  }
  const b = BACKDROPS[d.backdrop === 'photo' ? 'ember' : d.backdrop];
  const g = ctx.createLinearGradient(0, 0, W * 0.3, H);
  b.stops.forEach((s, i) => g.addColorStop(i / (b.stops.length - 1), s));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.25, H * 0.12, 0, W * 0.25, H * 0.12, H * 0.75);
  glow.addColorStop(0, `${b.glow}66`);
  glow.addColorStop(1, `${b.glow}00`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  if (d.backdrop === 'stars') {
    // The same sky every time, so the preview and the saved picture match.
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 220; i++) {
      const r = rand() * 2.2 + 0.3;
      ctx.fillStyle = `rgba(255,255,255,${0.25 + rand() * 0.7})`;
      ctx.beginPath();
      ctx.arc(rand() * W, rand() * H, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (d.backdrop === 'ember') {
    let seed = 11;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 60; i++) {
      const x = rand() * W;
      const y = H * (0.45 + rand() * 0.55);
      const r = 1 + rand() * 3.5;
      const spark = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
      spark.addColorStop(0, 'rgba(255,190,110,0.9)');
      spark.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = spark;
      ctx.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
    }
  }
}

function paintFilm(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
  let seed = 3;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(rand() * W, rand() * H, 2, 2);
  }
}

/** Draws the design on [canvas], at full size. */
export async function paint(canvas: HTMLCanvasElement, d: Design): Promise<void> {
  const { w: W, h: H } = FRAMES[d.frame];
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const family = FACES[d.face];
  await Promise.all(
    [`400 48px ${family}`, `600 48px ${family}`, `italic 600 48px ${family}`].map((f) => document.fonts?.load(f).catch(() => [])),
  );
  paintBackdrop(ctx, d, W, H);

  const painted = d.backdrop === 'photo' ? null : BACKDROPS[d.backdrop];
  const ink = painted?.ink ?? '#ffffff';
  const accent = painted?.accent ?? '#f3c97a';
  const words = wordsOf(d.verse);
  const bright = new Set(d.bright);
  const margin = d.layout === 'editorial' ? 110 : 100;
  const width = W - margin * 2;
  const room = d.layout === 'lower' ? H * 0.42 : H * 0.6;
  const fontAt = (size: number, on: boolean) => `${on ? 'italic 600' : '400'} ${size}px ${family}`;
  let size = startSize(words.join(' ').length, d.frame);
  let laid = flow(words, bright, width, () => 0, 0);
  for (; size > 28; size -= 2) {
    laid = flow(
      words,
      bright,
      width,
      (w, on) => {
        ctx.font = fontAt(size, on);
        return ctx.measureText(w).width;
      },
      size * 0.28,
    );
    if (laid.widths.length * size * 1.32 <= room) break;
  }
  const lineH = size * 1.32;
  const block = laid.widths.length * lineH;
  const top =
    d.layout === 'lower' ? H - margin - 120 - block : d.layout === 'editorial' ? H * 0.2 : (H - block) / 2 - 30;
  const centred = d.layout !== 'editorial';

  if (painted && painted.ink.startsWith('#f')) {
    // A soft pool of shade under light words, so they hold on the bright end of a sky.
    const cy = top + block / 2;
    const pool = ctx.createRadialGradient(W / 2, cy, 0, W / 2, cy, Math.max(block, W * 0.6));
    pool.addColorStop(0, 'rgba(0,0,0,0.32)');
    pool.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pool;
    ctx.fillRect(0, 0, W, H);
  }

  if (d.layout === 'editorial') {
    // A giant opening quote mark, as on a magazine page.
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.9;
    ctx.font = `700 ${size * 3.2}px Georgia, 'Times New Roman', serif`;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText('“', margin - size * 0.15, top - size * 2.6);
    ctx.globalAlpha = 1;
  }

  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  if (d.backdrop === 'photo') {
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 18;
  }
  for (const p of laid.placed) {
    const offset = centred ? (width - laid.widths[p.line]) / 2 : 0;
    ctx.font = fontAt(size, p.bright);
    ctx.fillStyle = p.bright ? accent : ink;
    ctx.fillText(p.word, margin + offset + p.x, top + p.line * lineH);
  }
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';

  const after = top + block + 34;
  // Words with no reference, such as a title, stand without the rule.
  ctx.fillStyle = accent;
  const rule = 70;
  if (!d.reference) ctx.fillStyle = 'transparent';
  if (centred) ctx.fillRect(W / 2 - rule / 2, after, rule, 3);
  else ctx.fillRect(margin, after, rule, 3);
  ctx.font = `600 ${Math.round(Math.max(30, size * 0.46))}px ${family}`;
  ctx.textAlign = centred ? 'center' : 'left';
  const ref = d.reference.toUpperCase().split('').join(' ');
  ctx.fillText(ref, centred ? W / 2 : margin, after + 26);

  if (d.film) paintFilm(ctx, W, H);

  ctx.globalAlpha = 0.7;
  ctx.fillStyle = ink;
  ctx.font = `400 26px ${FACES.serif}`;
  ctx.textAlign = 'center';
  ctx.fillText('Branded 4 Life · branded4life.net', W / 2, H - 70);
  ctx.globalAlpha = 1;
}

/** The design as a PNG. */
export async function render(d: Design): Promise<Blob> {
  const canvas = document.createElement('canvas');
  await paint(canvas, d);
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('No picture'))), 'image/png'));
}
