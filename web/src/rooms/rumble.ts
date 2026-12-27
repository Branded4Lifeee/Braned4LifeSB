/** The lowest steady note in a stretch of sound, between 25 and 180 beats a second, or 0 where there is none. */
export function note(buf: ArrayLike<number>, rate: number): number {
  // An engine is low: every eighth step is enough, after smoothing the rest away.
  const by = Math.max(1, Math.round(rate / 6000)), n = Math.floor(buf.length / by);
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < by; k++) s += buf[i * by + k]; x[i] = s / by; }
  let mean = 0; for (const v of x) mean += v / n;
  let all = 0; for (let i = 0; i < n; i++) { x[i] -= mean; all += x[i] * x[i]; }
  if (Math.sqrt(all / n) < 0.002) return 0;
  const hz = rate / by, from = Math.floor(hz / 180), to = Math.min(Math.floor(hz / 25), n >> 1);
  const like: number[] = [];
  for (let d = from; d <= to; d++) { let s = 0, a = 0, b = 0; for (let i = d; i < n; i++) { s += x[i] * x[i - d]; a += x[i] * x[i]; b += x[i - d] * x[i - d]; } like.push(s / (Math.sqrt(a * b) || 1)); }
  const top = Math.max(...like);
  if (top < 0.5) return 0;
  // The first peak nearly as high as the highest is the note; the later ones are its multiples.
  for (let i = 1; i < like.length - 1; i++) if (like[i] >= top * 0.92 && like[i] >= like[i - 1] && like[i] >= like[i + 1]) return hz / (i + from);
  return hz / (like.indexOf(top) + from);
}
