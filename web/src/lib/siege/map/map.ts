// Your map: everything a person has asked Siege, drawn as a mind that grew.
// Each subject is a cluster; a question about something already asked joins
// its cluster, a new subject grows a new one. Made on the device from the
// conversations kept there.
import { AREAS } from '../brain';
import { parseToken } from '../answer';
import type { Conversation } from '../siege.svelte';

export interface Spark {
  /** The question, or the passage it led to. */
  text: string;
  kind: 'question' | 'verse';
  at: number;
  x: number;
  y: number;
  r: number;
}
export interface Cluster {
  name: string;
  colour: [number, number, number];
  at: number;
  x: number;
  y: number;
  r: number;
  sparks: Spark[];
  /** The conversations in it, newest first. */
  of: string[];
}
export interface Grown {
  clusters: Cluster[];
  /** Clusters that share passages. */
  joins: [number, number][];
}

const SMALL = new Set('about above after again against also always another anyone because been before being below between bible book chapter christian christians could deeper does doing dont each else even ever every explain from give goes have help here himself into jesus just know like lord made make many mean means more most much must need original other over passage people person please pray read really said same scripture shall should siege some someone still such tell than that their them then there these they thing things think this those through today truly under until upon used verse verses very want were what when where which while whole will with word words would write wrote your yourself god christ faith'.split(' '));
/** The words that carry a question, in any of the site's languages, cut to their stem so "forgive" meets "forgiveness". */
export function subjects(text: string): string[] {
  const out = new Set<string>();
  for (const w of text.toLowerCase().match(/\p{L}{4,}/gu) ?? []) if (!SMALL.has(w)) out.add(w);
  return [...out];
}
const stem = (w: string) => w.slice(0, 6);

const spot = (n: number) => {
  // Even spread without rows: each next one a golden angle further round.
  const a = n * 2.399963;
  const d = Math.sqrt(n + 0.5);
  return [Math.cos(a) * d, Math.sin(a) * d];
};

export function grow(list: Conversation[], nameOf: (ref: string) => string): Grown {
  const talks = [...list].sort((a, b) => (a.said[0]?.at ?? a.at) - (b.said[0]?.at ?? b.at)).filter((c) => c.said.some((s) => s.role === 'user'));
  type Seed = { stems: Map<string, { n: number; word: string }>; chapters: Set<string>; talks: Conversation[] };
  const seeds: Seed[] = [];
  for (const c of talks) {
    const asked = c.said.filter((s) => s.role === 'user').map((s) => s.content).join(' ');
    const words = subjects(asked);
    // Only the passages of the first answers say what it is about.
    const chapters = new Set(c.said.flatMap((s) => s.refs ?? []).slice(0, 6).map(parseToken).flatMap((p) => (p ? [`${p.code}.${p.c1}`] : [])));
    let best: Seed | null = null;
    let top = 0;
    for (const s of seeds) {
      const score = words.filter((w) => s.stems.has(stem(w))).length * 2 + [...chapters].filter((x) => s.chapters.has(x)).length;
      if (score >= 2 && score > top) [best, top] = [s, score];
    }
    if (!best) seeds.push((best = { stems: new Map(), chapters: new Set(), talks: [] }));
    for (const w of words) {
      const had = best.stems.get(stem(w));
      best.stems.set(stem(w), { n: (had?.n ?? 0) + 1, word: had?.word ?? w });
    }
    chapters.forEach((x) => best!.chapters.add(x));
    best.talks.push(c);
  }
  // The largest subjects sit in the middle.
  const clusters: Cluster[] = seeds.map((s, i) => {
    const sparks: Spark[] = [];
    const seen = new Set<string>();
    for (const c of s.talks)
      for (const said of c.said) {
        if (said.role === 'user') sparks.push({ text: said.content.slice(0, 120), kind: 'question', at: said.at, x: 0, y: 0, r: 1 });
        else
          for (const ref of (said.refs ?? []).slice(0, 6)) {
            if (seen.has(ref)) continue;
            seen.add(ref);
            sparks.push({ text: nameOf(ref), kind: 'verse', at: said.at, x: 0, y: 0, r: 1 });
          }
      }
    const word = [...s.stems.values()].sort((a, b) => b.n - a.n || b.word.length - a.word.length)[0];
    const name = s.talks.length > 1 && word && word.n > 1 ? word.word : (word?.word ?? s.talks[0].title);
    const r = 16 + Math.sqrt(sparks.length) * 11;
    sparks.forEach((p, n) => {
      const [x, y] = spot(n);
      const k = (r - 6) / Math.sqrt(sparks.length + 0.5);
      Object.assign(p, { x: x * k, y: y * k, r: p.kind === 'question' ? 4.2 : 2.1 });
    });
    return { name: name.charAt(0).toUpperCase() + name.slice(1, 28), colour: AREAS[(i * 7) % (AREAS.length - 5)].colour as [number, number, number], at: s.talks[0].said[0]?.at ?? s.talks[0].at, x: 0, y: 0, r, sparks, of: s.talks.map((c) => c.id).reverse() };
  });
  [...clusters].sort((a, b) => b.r - a.r).forEach((c, i) => {
    const [x, y] = spot(i);
    Object.assign(c, { x: x * 80, y: y * 62 });
  });
  // They push each other apart and drift back to the middle until nothing overlaps.
  for (let round = 0; round < 160; round++) {
    for (let i = 0; i < clusters.length; i++)
      for (let j = i + 1; j < clusters.length; j++) {
        const [a, b] = [clusters[i], clusters[j]];
        const dx = b.x - a.x || 0.1;
        const dy = b.y - a.y || 0.1;
        const d = Math.hypot(dx, dy);
        // Room below each for its name.
        const want = a.r + b.r + 26;
        if (d >= want) continue;
        const push = (want - d) / 2 / d;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
      }
    if (round < 120) for (const c of clusters) [c.x, c.y] = [c.x * 0.992, c.y * 0.985];
  }
  const joins: [number, number][] = [];
  for (let i = 0; i < seeds.length; i++) for (let j = i + 1; j < seeds.length; j++) if ([...seeds[i].chapters].some((x) => seeds[j].chapters.has(x))) joins.push([i, j]);
  return { clusters, joins };
}
