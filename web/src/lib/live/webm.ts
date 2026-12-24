// A browser writes a recording as it goes, without saying at the front how
// long it is or where each moment lies, so nobody can move about in it. This
// puts both in: the sound itself is copied as it is.
const ID = { segment: 0x18538067, info: 0x1549a966, tracks: 0x1654ae6b, cluster: 0x1f43b675, cues: 0x1c53bb6b, seek: 0x114d9b74, tags: 0x1254c367, duration: 0x4489, scale: 0x2ad7b1, time: 0xe7, simple: 0xa3, group: 0xa0, block: 0xa1 };

interface Part {
  id: number;
  /** Where its id, and what it holds, begin and end. */
  at: number;
  from: number;
  to: number;
  open: boolean;
}
function read(b: Uint8Array, at: number, end: number): Part | null {
  const width = (x: number) => Math.clz32(x) - 23;
  if (at >= end) return null;
  const idw = width(b[at]);
  if (idw > 4 || at + idw >= end) return null;
  let id = 0;
  for (let i = 0; i < idw; i++) id = id * 256 + b[at + i];
  const p = at + idw;
  const w = width(b[p]);
  if (w > 8 || p + w > end) return null;
  let size = b[p] & ((1 << (8 - w)) - 1);
  let open = size === (1 << (8 - w)) - 1;
  for (let i = 1; i < w; i++) {
    size = size * 256 + b[p + i];
    if (b[p + i] !== 0xff) open = false;
  }
  return { id, at, from: p + w, to: open ? end : Math.min(end, p + w + size), open };
}
const big = (n: number, width: number) => Uint8Array.from({ length: width }, (_, i) => Math.floor(n / 2 ** (8 * (width - 1 - i))) & 255);
const idOf = (id: number) => big(id, id > 0xffffff ? 4 : id > 0xffff ? 3 : id > 0xff ? 2 : 1);
/** One element: its id, its size in eight bytes, and what it holds. */
function wrap(id: number, ...what: Uint8Array[]): Uint8Array {
  const size = what.reduce((n, x) => n + x.length, 0);
  const head = idOf(id);
  const out = new Uint8Array(head.length + 8 + size);
  out.set(head);
  out.set(big(size, 8), head.length);
  out[head.length] |= 1;
  let at = head.length + 8;
  for (const x of what) {
    out.set(x, at);
    at += x.length;
  }
  return out;
}
const number = (b: Uint8Array, p: Part) => {
  let n = 0;
  for (let i = p.from; i < p.to; i++) n = n * 256 + b[i];
  return n;
};
const TOP = new Set([ID.cluster, ID.cues, ID.tags, ID.info, ID.tracks, ID.seek]);

/** The same recording with its length and an index, or [file] itself when it is of another kind. */
export async function mended(file: Blob, seconds: number): Promise<Blob> {
  const b = new Uint8Array(await file.arrayBuffer());
  const head = read(b, 0, b.length);
  if (head?.id !== 0x1a45dfa3) return file;
  const segment = read(b, head.to, b.length);
  if (segment?.id !== ID.segment) return file;
  let tracks: Part | null = null;
  let scale = 1_000_000;
  const clusters: { time: number; from: number; to: number }[] = [];
  for (let at = segment.from; ; ) {
    const p = read(b, at, segment.to);
    if (!p) break;
    if (p.id === ID.tracks) tracks = p;
    if (p.id === ID.info) for (let i: Part | null, k = p.from; (i = read(b, k, p.to)); k = i.to) if (i.id === ID.scale) scale = number(b, i);
    if (p.id === ID.cluster) {
      let end = p.from;
      let time = 0;
      // One without a size ends where the next thing of its own level begins.
      for (let i: Part | null; (i = read(b, end, p.to)) && !TOP.has(i.id); end = i.to) if (i.id === ID.time) time = number(b, i);
      p.to = p.open ? end : p.to;
      clusters.push({ time, from: p.from, to: p.to });
    }
    at = p.to;
  }
  if (!tracks || !clusters.length) return file;
  const length = new Uint8Array(8);
  new DataView(length.buffer).setFloat64(0, (seconds * 1e9) / scale);
  const text = (s: string) => new TextEncoder().encode(s);
  const info = wrap(ID.info, wrap(ID.scale, big(scale, 4)), wrap(ID.duration, length), wrap(0x4d80, text('Branded 4 Life')), wrap(0x5741, text('Branded 4 Life')));
  const track = b.subarray(tracks.at, tracks.to);
  // The index stands before the sound, so its own size is found first: every number in it has a fixed width.
  const cues = (first: number) => {
    let at = first;
    return wrap(ID.cues, ...clusters.map((c) => {
      const point = wrap(0xbb, wrap(0xb3, big(c.time, 6)), wrap(0xb7, wrap(0xf7, big(1, 1)), wrap(0xf1, big(at, 6))));
      at += 12 + c.to - c.from;
      return point;
    }));
  };
  const before = info.length + track.length;
  const index = cues(before + cues(0).length);
  const body = before + index.length + clusters.reduce((n, c) => n + 12 + c.to - c.from, 0);
  const start = wrap(ID.segment);
  start.set(big(body, 8), 4);
  start[4] |= 1;
  const parts: Uint8Array[] = [b.subarray(0, head.to), start, info, track, index];
  for (const c of clusters) {
    const h = wrap(ID.cluster);
    h.set(big(c.to - c.from, 8), 4);
    h[4] |= 1;
    parts.push(h, b.subarray(c.from, c.to));
  }
  return new Blob(parts as BlobPart[], { type: file.type });
}
