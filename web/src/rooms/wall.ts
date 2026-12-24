// The study wall's shape: pins, and the threads between them. Used by the
// page, by the server that keeps shared walls, and by the tests, so nothing
// here touches the page.
export type PinKind = 'verse' | 'note' | 'name' | 'siege' | 'art' | 'photo';
export interface Pin {
  id: string;
  k: PinKind;
  x: number;
  y: number;
  /** Its heading: "John 3:16", a name, the question. */
  t: string;
  /** Its words. */
  s: string;
  /** Where a verse is, as "JHN 3:16". */
  ref?: string;
  /** An engraving's number, or a photo's name on this device. */
  pic?: string;
}
export interface Thread {
  a: string;
  b: string;
  /** What ties the two. */
  s: string;
}
export interface Wall {
  pins: Pin[];
  threads: Thread[];
}
/** A wall as it is kept and follows the account: what is on it is one text. */
export interface KeptWall {
  id: string;
  title: string;
  data: string;
  at: number;
}

export const MOST_PINS = 120;
const MOST_THREADS = 300;
const KINDS = ['verse', 'note', 'name', 'siege', 'art', 'photo'];
/** How large a pin is on the wall. */
export const WIDE = 190;
export const TALL: Record<PinKind, number> = { verse: 150, note: 130, name: 130, siege: 170, art: 190, photo: 190 };

const text = (v: unknown, most: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').slice(0, most) : '');
const spot = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-9000, Math.min(9000, Math.round(v))) : 0);

/** A wall read back, whoever wrote it; null when nothing is on it. */
export function readWall(raw: unknown): Wall | null {
  const w = (raw ?? {}) as { pins?: unknown; threads?: unknown };
  const pins: Pin[] = [];
  for (const p of Array.isArray(w.pins) ? w.pins.slice(0, MOST_PINS) : []) {
    if (!p || typeof p !== 'object' || !KINDS.includes(p.k) || typeof p.id !== 'string' || !/^[\w-]{1,24}$/.test(p.id) || pins.some((x) => x.id === p.id)) continue;
    const pin: Pin = { id: p.id, k: p.k, x: spot(p.x), y: spot(p.y), t: text(p.t, 140), s: text(p.s, 3000) };
    if (typeof p.ref === 'string' && /^\w{3} \d{1,3}(:\d{1,3})?$/.test(p.ref)) pin.ref = p.ref;
    if (typeof p.pic === 'string' && (p.k === 'art' ? /^\d{1,3}$/ : /^[a-z0-9-]{1,60}$/).test(p.pic)) pin.pic = p.pic;
    pins.push(pin);
  }
  if (!pins.length) return null;
  const has = new Set(pins.map((p) => p.id));
  const threads: Thread[] = [];
  for (const t of Array.isArray(w.threads) ? w.threads.slice(0, MOST_THREADS) : []) {
    if (t && has.has(t.a) && has.has(t.b) && t.a !== t.b && !tied(threads, t.a, t.b)) threads.push({ a: t.a, b: t.b, s: text(t.s, 200) });
  }
  return { pins, threads };
}

export const tied = (threads: { a: string; b: string }[], a: string, b: string) => threads.some((t) => (t.a === a && t.b === b) || (t.a === b && t.b === a));

/** What of a wall can be sent: photos stay on the device they were taken with. */
export function toSend(w: Wall): Wall | null {
  return readWall({ pins: w.pins.filter((p) => p.k !== 'photo'), threads: w.threads });
}

export const middle = (p: Pin) => ({ x: p.x + WIDE / 2, y: p.y + TALL[p.k] / 2 });
/** The smallest box around every pin. */
export function bounds(pins: Pin[], edge = 60) {
  if (!pins.length) return { x: -200, y: -200, w: 400, h: 400 };
  const x = Math.min(...pins.map((p) => p.x)) - edge;
  const y = Math.min(...pins.map((p) => p.y)) - edge;
  return { x, y, w: Math.max(...pins.map((p) => p.x + WIDE)) + edge - x, h: Math.max(...pins.map((p) => p.y + TALL[p.k])) + edge - y };
}
/** A free spot for a new pin, as near to [at] as there is one. */
export function freeSpot(pins: Pin[], k: PinKind, at: { x: number; y: number }) {
  const free = (x: number, y: number) => pins.every((p) => x + WIDE + 24 <= p.x || p.x + WIDE + 24 <= x || y + TALL[k] + 24 <= p.y || p.y + TALL[p.k] + 24 <= y);
  const [x0, y0] = [at.x - WIDE / 2, at.y - TALL[k] / 2];
  for (let i = 0; i < 700; i++) {
    const [r, a] = [18 * Math.sqrt(i) * 1.6, i * 2.399963];
    const [x, y] = [Math.round(x0 + Math.cos(a) * r), Math.round(y0 + Math.sin(a) * r * 0.9)];
    if (free(x, y)) return { x, y };
  }
  return { x: Math.round(x0), y: Math.round(y0) };
}
/** How a thread hangs between two pins: its ends and the lowest point of its curve. */
export function hang(a: Pin, b: Pin) {
  const from = { x: a.x + WIDE / 2, y: a.y + 6 };
  const to = { x: b.x + WIDE / 2, y: b.y + 6 };
  const far = Math.hypot(to.x - from.x, to.y - from.y);
  return { from, to, mid: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 + Math.min(90, far * 0.16) } };
}
/** A small lean of its own for each pin, so the wall looks hung by hand. */
export const lean = (id: string) => ([...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7) % 50) / 10 - 2.5;

/** Pairs of pinned verses the Bible's own cross-references join, that are not tied yet. */
export function suggested(w: Wall, links: Map<string, Set<string>>): { a: string; b: string }[] {
  const verses = w.pins.filter((p) => p.k === 'verse' && p.ref);
  const out: { a: string; b: string }[] = [];
  for (let i = 0; i < verses.length; i++)
    for (let j = i + 1; j < verses.length; j++) {
      const [a, b] = [verses[i], verses[j]];
      if ((links.get(a.ref!)?.has(b.ref!) || links.get(b.ref!)?.has(a.ref!)) && !tied(w.threads, a.id, b.id)) out.push({ a: a.id, b: b.id });
    }
  return out.slice(0, 24);
}
