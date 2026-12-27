// The parts of a long text that have to do with a question, in their order, so
// that a whole sermon or a whole Bible of notes fits into one question.
const bare = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').match(/[\p{L}]{4,}/gu) ?? [];
export function nearest(pieces: string[], question: string, most: number): string[] {
  if (pieces.reduce((n, p) => n + p.length + 1, 0) <= most) return pieces;
  // Cut to its start, so "forgive" meets "forgiveness".
  const ask = new Set(bare(question).map((w) => w.slice(0, 6)));
  const rated = pieces.map((p, i) => ({ i, p, hits: bare(p).filter((w) => ask.has(w.slice(0, 6))).length / Math.sqrt(p.length + 40) }));
  const out: typeof rated = [];
  let room = most;
  // What comes first and last is kept anyway: that is where the point is made.
  for (const x of rated.sort((a, b) => b.hits + (b.i === 0 || b.i === pieces.length - 1 ? 1 : 0) - a.hits - (a.i === 0 || a.i === pieces.length - 1 ? 1 : 0) || a.i - b.i)) {
    if (x.p.length + 1 > room) continue;
    room -= x.p.length + 1; out.push(x);
  }
  return out.sort((a, b) => a.i - b.i).map((x) => x.p);
}
/** A long text in pieces of about [size] letters, cut after sentences. */
export function chunks(text: string, size = 900): string[] {
  const out: string[] = [];
  for (const s of text.replace(/\s+/g, ' ').match(/[^.!?…]+[.!?…]*\s*/g) ?? []) {
    if (out.length && out[out.length - 1].length + s.length <= size) out[out.length - 1] += s;
    else for (let i = 0; i < s.length; i += size) out.push(s.slice(i, i + size));
  }
  return out.map((x) => x.trim()).filter(Boolean);
}
