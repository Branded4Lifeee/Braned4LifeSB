// Pages of ordinary print: headings, paragraphs, lines to write on and photos,
// set from the top down. For what the rooms hand out on paper.
import { host } from '../host';
import { readFont } from './font';
import { widthOf, type Face, type Fonts, type Ink, type Op, type Sheet } from './pdf';

export type Block =
  | { k: 'h'; t: string; size?: number; mid?: boolean }
  | { k: 'p'; t: string; size?: number; f?: Face; ink?: Ink; mid?: boolean; gap?: number }
  /** Empty lines to write on. */
  | { k: 'lines'; n: number }
  | { k: 'rule' }
  | { k: 'space'; h: number }
  | { k: 'page' }
  | { k: 'photo'; photo: Photo; most: number };
export interface Photo { jpeg: Uint8Array; w: number; h: number; look: CanvasImageSource }
const DARK: Ink = [0.12, 0.1, 0.08];
export const GREY: Ink = [0.42, 0.38, 0.33];

/** The size of paper this reader's country prints on, in points. */
export const paper = () => (/^(US|CA|MX|PH)$/.test(host.country ?? 'US') ? { w: 612, h: 792 } : { w: 595, h: 842 });

export async function printFonts(): Promise<Fonts | null> {
  const load = async (name: string, as: string) => { const b = await host.asset(`fonts/${name}`); return b ? readFont(new Uint8Array(await b.arrayBuffer()), as) : undefined; };
  const [text, bold] = await Promise.all([load('Spectral-Regular.ttf', 'Spectral'), load('Spectral-SemiBold.ttf', 'SpectralSemiBold')]).catch(() => []);
  return text && bold ? { text, bold } : null;
}

/** A photo as a print wants it: JPEG, at most [most] pixels along its longer side. */
export async function photoOf(file: Blob, most = 1400): Promise<Photo> {
  const pic = await createImageBitmap(file);
  const k = Math.min(1, most / Math.max(pic.width, pic.height));
  const look = Object.assign(document.createElement('canvas'), { width: Math.round(pic.width * k), height: Math.round(pic.height * k) });
  const c = look.getContext('2d')!;
  c.fillStyle = '#fff';
  c.fillRect(0, 0, look.width, look.height);
  c.drawImage(pic, 0, 0, look.width, look.height);
  const jpeg = await new Promise<Blob | null>((give) => look.toBlob(give, 'image/jpeg', 0.86));
  return { jpeg: new Uint8Array(await jpeg!.arrayBuffer()), w: look.width, h: look.height, look };
}

export function wrap(text: string, wide: number, fonts: Fonts, f: Face, size: number): string[] {
  const out: string[] = [];
  for (const part of text.split('\n')) {
    let row = '';
    for (const word of part.split(/\s+/).filter(Boolean)) {
      const next = row ? `${row} ${word}` : word;
      if (row && widthOf(fonts[f]!, next, size) > wide) { out.push(row); row = word; } else row = next;
    }
    out.push(row);
  }
  return out;
}

/** Sets [blocks] on as many pages as they need. [foot] is at the foot of each. */
export function setPlain(blocks: Block[], size: { w: number; h: number }, fonts: Fonts, foot = '', edge = 54): Sheet[] {
  const sheets: Sheet[] = [];
  let ops: Op[] = [];
  let y = edge;
  const wide = size.w - edge * 2;
  const low = size.h - edge - (foot ? 18 : 0);
  const turn = () => {
    if (foot) ops.push({ k: 'words', x: edge, y: size.h - edge + 6, f: 'text', size: 9, ink: GREY, text: foot });
    sheets.push({ ops });
    ops = [];
    y = edge;
  };
  const room = (h: number) => { if (y + h > low && y > edge) turn(); };
  const words = (t: string, f: Face, s: number, ink: Ink, mid?: boolean, keep = 0) => {
    const rows = wrap(t, wide, fonts, f, s);
    const step = s * 1.38;
    room(Math.min(rows.length, 3) * step + keep);
    for (const row of rows) {
      room(step);
      y += step;
      if (row) ops.push({ k: 'words', x: mid ? edge + (wide - widthOf(fonts[f]!, row, s)) / 2 : edge, y: y - s * 0.3, f, size: s, ink, text: row });
    }
  };
  for (const b of blocks) {
    if (b.k === 'page') { if (ops.length) turn(); }
    else if (b.k === 'space') y += b.h;
    else if (b.k === 'rule') { room(16); y += 10; ops.push({ k: 'line', x: edge, y, w: wide, ink: [0.75, 0.68, 0.55], thick: 0.8 }); y += 8; }
    else if (b.k === 'lines') for (let i = 0; i < b.n; i++) { room(26); y += 26; ops.push({ k: 'line', x: edge, y, w: wide, ink: [0.72, 0.69, 0.64], thick: 0.6 }); }
    else if (b.k === 'h') { words(b.t, 'bold', b.size ?? 20, DARK, b.mid, 40); y += 6; }
    else if (b.k === 'p') { words(b.t, b.f ?? 'text', b.size ?? 12, b.ink ?? DARK, b.mid); y += b.gap ?? 7; }
    else {
      const k = Math.min(wide / b.photo.w, b.most / b.photo.h, (low - edge) / b.photo.h);
      const [w, h] = [b.photo.w * k, b.photo.h * k];
      room(h + 8);
      ops.push({ k: 'pic', x: edge + (wide - w) / 2, y, w, h, jpeg: b.photo.jpeg, pw: b.photo.w, ph: b.photo.h, look: b.photo.look });
      y += h + 12;
    }
  }
  if (ops.length) turn();
  return sheets;
}
