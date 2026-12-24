// Reads what setting type needs from a TrueType font: which glyph a letter
// has, and how wide it is.
export interface Font {
  bytes: Uint8Array;
  name: string;
  /** Units in the font's em. */
  em: number;
  box: [number, number, number, number];
  up: number;
  down: number;
  glyph(code: number): number;
  /** A glyph's width, in thousandths of the size. */
  wide(glyph: number): number;
}

export function readFont(bytes: Uint8Array, name: string): Font {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const at: Record<string, number> = {};
  for (let i = 0; i < v.getUint16(4); i++) {
    const p = 12 + i * 16;
    at[String.fromCharCode(bytes[p], bytes[p + 1], bytes[p + 2], bytes[p + 3])] = v.getUint32(p + 8);
  }
  if (!at.glyf || !at.cmap) throw new Error('Not a TrueType font');
  const em = v.getUint16(at.head + 18);
  const k = 1000 / em;
  const i16 = (p: number) => Math.round(v.getInt16(p) * k);
  const measured = v.getUint16(at.hhea + 34);
  const glyphs = new Map<number, number>();
  const wide = (g: number) => v.getUint16(at.hmtx + Math.min(g, measured - 1) * 4) * k;
  // The widest table of letters it has: format 12, or else 4.
  let four = 0;
  let twelve = 0;
  for (let i = 0; i < v.getUint16(at.cmap + 2); i++) {
    const p = at.cmap + v.getUint32(at.cmap + 4 + i * 8 + 4);
    const kind = v.getUint16(p);
    if (kind === 4) four = p;
    if (kind === 12) twelve = p;
  }
  const find = (c: number): number => {
    if (twelve) {
      for (let i = 0; i < v.getUint32(twelve + 12); i++) {
        const p = twelve + 16 + i * 12;
        if (c >= v.getUint32(p) && c <= v.getUint32(p + 4)) return v.getUint32(p + 8) + c - v.getUint32(p);
      }
      return 0;
    }
    if (!four || c > 0xffff) return 0;
    const n = v.getUint16(four + 6);
    for (let i = 0; i < n; i += 2) {
      if (c > v.getUint16(four + 14 + i)) continue;
      const start = v.getUint16(four + 16 + n + i);
      if (c < start) return 0;
      const delta = v.getUint16(four + 16 + 2 * n + i);
      const where = four + 16 + 3 * n + i;
      const off = v.getUint16(where);
      if (!off) return (c + delta) & 0xffff;
      const g = v.getUint16(where + off + (c - start) * 2);
      return g ? (g + delta) & 0xffff : 0;
    }
    return 0;
  };
  return {
    bytes,
    name,
    em,
    box: [i16(at.head + 36), i16(at.head + 38), i16(at.head + 40), i16(at.head + 42)],
    up: i16(at.hhea + 4),
    down: i16(at.hhea + 6),
    glyph(c) {
      let g = glyphs.get(c);
      if (g === undefined) glyphs.set(c, (g = find(c)));
      return g;
    },
    wide,
  };
}
