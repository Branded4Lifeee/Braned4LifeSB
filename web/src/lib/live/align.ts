// Finds where in a recording each point of the outline is spoken of, and three
// moments worth sharing by themselves.
export interface Said {
  from: number;
  to: number;
  text: string;
}
const tight = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
/** The words that say what it is about: long ones, by their first six letters, so that "forgive" and "forgiveness" meet. */
const stems = (s: string) => new Set((tight(s).match(/\p{L}+/gu) ?? []).filter((w) => w.length > 3).map((w) => w.slice(0, 6)));

function weigher(said: Said[]) {
  const each = said.map((s) => stems(s.text));
  const seen = new Map<string, number>();
  for (const e of each) for (const w of e) seen.set(w, (seen.get(w) ?? 0) + 1);
  // A word said everywhere tells nothing of where.
  const worth = (w: string) => Math.log(1 + said.length / (seen.get(w) ?? Infinity));
  return (about: string, i: number) => {
    let sum = 0;
    for (const w of stems(about)) {
      if (each[i]?.has(w)) sum += worth(w);
      else if (each[i + 1]?.has(w)) sum += worth(w) * 0.6;
      else if (each[i + 2]?.has(w)) sum += worth(w) * 0.35;
    }
    return sum;
  };
}

/** Where each point begins, in seconds, never before the point ahead of it. */
export function placePoints(points: { title: string; says: string }[], said: Said[]): number[] {
  if (!said.length) return points.map(() => 0);
  const score = weigher(said);
  const n = said.length;
  // The best sum with point p in stretch i, and where the one before it was.
  const best: number[][] = [];
  const from: number[][] = [];
  points.forEach((point, p) => {
    best.push([]);
    from.push([]);
    let top = -Infinity;
    let where = 0;
    for (let i = 0; i < n; i++) {
      if (p && best[p - 1][i - 1] > top) {
        top = best[p - 1][i - 1];
        where = i - 1;
      }
      const before = p ? (top === -Infinity ? best[p - 1][i] - 1 : top) : 0;
      // Words settle it; without any, the points are spread evenly.
      const drift = Math.abs(i / n - p / points.length) * 0.8;
      best[p][i] = before + 2 * score(point.title, i) + score(point.says, i) - drift;
      from[p][i] = p && top === -Infinity ? i : where;
    }
  });
  const out: number[] = [];
  let i = best.length ? best[best.length - 1].indexOf(Math.max(...best[best.length - 1])) : 0;
  for (let p = points.length - 1; p >= 0; p--) {
    out[p] = Math.floor(said[i].from);
    i = from[p][i];
  }
  return out;
}

export interface Moment {
  title: string;
  from: number;
  to: number;
  says: string;
}
/** Three moments of about half a minute, not close to one another, that say most of what the sermon is about. */
export function moments(points: { title: string; says: string }[], idea: string, said: Said[]): Moment[] {
  const score = weigher(said);
  const all = said.flatMap((s, i) => {
    let j = i;
    while (j + 1 < said.length && said[j].to - s.from < 24 && said[j + 1].to - s.from <= 60) j++;
    const long = said[j].to - s.from;
    if (long < 12) return [];
    const says = said.slice(i, j + 1).map((x) => x.text).join(' ');
    const near = points.map((p) => score(`${p.title} ${p.says}`, i));
    const top = Math.max(0, ...near);
    // The first minutes are for greetings and notices.
    return [{ title: points[near.indexOf(top)]?.title ?? '', from: Math.max(0, s.from - 0.3), to: Math.min(s.from + 60, said[j].to + 0.4), says, worth: score(idea, i) * 1.4 + top - (i / said.length < 0.06 ? 3 : 0) }];
  });
  const out: typeof all = [];
  const apart = said.length ? Math.min(120, (said[said.length - 1].to - said[0].from) / 6) : 0;
  for (const m of [...all].sort((a, b) => b.worth - a.worth)) {
    if (out.length < 3 && out.every((o) => m.from > o.to + apart || m.to < o.from - apart)) out.push(m);
  }
  return out.sort((a, b) => a.from - b.from).map(({ worth: _, ...m }) => m);
}
