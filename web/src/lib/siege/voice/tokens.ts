// Cuts a sentence into the bits of words Gravel knows, taking the split with
// the best score.
export function splitter(list: [string, number][]): (text: string) => number[] {
  const known = new Map(list.map(([bit, score], id) => [bit, { id, score }]));
  const longest = Math.max(...list.map(([bit]) => [...bit].length));
  const bytes = new TextEncoder();
  return (text) => {
    const c = [...`▁${text.trim().replace(/\s+/g, '▁')}`];
    if (c.length < 2) return [];
    const n = c.length;
    const best = new Float64Array(n + 1).fill(-Infinity);
    const next = new Int32Array(n + 1);
    const ids: number[][] = [];
    best[n] = 0;
    for (let i = n - 1; i >= 0; i--) {
      for (let j = i, bit = ''; j < Math.min(n, i + longest); j++) {
        bit += c[j];
        const k = known.get(bit);
        if (k && k.score + best[j + 1] > best[i]) {
          best[i] = k.score + best[j + 1];
          next[i] = j + 1;
          ids[i] = [k.id];
        }
      }
      // A letter it has never seen is spelled in bytes.
      if (!ids[i]) {
        ids[i] = [...bytes.encode(c[i])].map((b) => known.get(`<0x${b.toString(16).toUpperCase().padStart(2, '0')}>`)!.id);
        best[i] = best[i + 1];
        next[i] = i + 1;
      }
    }
    const out: number[] = [];
    for (let i = 0; i < n; i = next[i]) out.push(...ids[i]);
    return out;
  };
}
