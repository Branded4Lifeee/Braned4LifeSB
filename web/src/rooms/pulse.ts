// A pulse out of the light that comes through a finger on the camera. It is
// for slowing down with, not for measuring anyone's health.

/** Beats per minute from brightness [v] at the times [at] in milliseconds, or 0 when no steady beat can be seen. */
export function beat(at: number[], v: number[]): number {
  if (v.length < 60 || at[at.length - 1] - at[0] < 4000) return 0;
  // What changes slowly is the finger moving; what is left is the beat.
  const flat = v.map((x, i) => { let s = 0, n = 0; for (let j = Math.max(0, i - 12); j <= Math.min(v.length - 1, i + 12); j++) { s += v[j]; n++; } return x - s / n; });
  const soft = flat.map((_, i) => (flat[Math.max(0, i - 1)] + flat[i] + flat[Math.min(flat.length - 1, i + 1)]) / 3);
  const step = (at[at.length - 1] - at[0]) / (at.length - 1);
  // The delay at which it is most like itself, between 45 and 160 beats.
  let best = 0, score = 0;
  const all = soft.reduce((s, x) => s + x * x, 0) || 1;
  const like = (d: number) => { let s = 0; for (let i = d; i < soft.length; i++) s += soft[i] * soft[i - d]; return (s / all) * (soft.length / (soft.length - d)); };
  for (let d = Math.ceil(375 / step); d <= Math.floor(1333 / step); d++) { const s = like(d); if (s > score * 1.08) { score = s; best = d; } }
  if (score < 0.35 || !best) return 0;
  // Between two steps, for a finer answer.
  const [a, b, c] = [like(best - 1), like(best), like(best + 1)];
  const off = a + c - 2 * b ? (a - c) / (2 * (a + c - 2 * b)) : 0;
  return Math.round(60000 / ((best + Math.max(-0.5, Math.min(0.5, off))) * step));
}
