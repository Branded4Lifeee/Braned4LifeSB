// The coin rules, shared by the games and the server (worker/coins.ts), which
// works every run out again for itself: what a run is worth, the challenges,
// what can be bought. Nothing here is ever sold for money.
export const STATS = ['steps', 'gold', 'jumps', 'slides', 'corners', 'gifts', 'calm', 'over'] as const;
export type Stat = (typeof STATS)[number];
export interface Run extends Record<Stat, number> {
  id: string;
  seconds: number;
  /** Bought helps used up in it. */
  used: { eagle?: number; breath?: number };
}
export interface Task {
  stat: Stat;
  goal: number;
  /** In one run, or added up. */
  once: boolean;
  pays: number;
}
export interface Purse {
  v: 1;
  coins: number;
  /** All that was ever earned. */
  earned: number;
  items: Record<string, number>;
  runner: string;
  best: number;
  runs: number;
  /** The set of three missions being worked on, and how far each is. */
  set: number;
  going: number[];
  day: { day: number; going: number[]; paid: boolean[]; fromRuns: number; made: Record<string, string[]> };
  /** The last runs counted, so none counts twice. */
  seen: string[];
}
const DAY0 = { day: -1, going: [0, 0, 0], paid: [false, false, false], fromRuns: 0, made: {} };
export const newPurse = (): Purse => ({ v: 1, coins: 0, earned: 0, items: {}, runner: 'eli', best: 0, runs: 0, set: 0, going: [0, 0, 0], day: structuredClone(DAY0), seen: [] });

/** The most gold one day of running can bring. */
export const DAY_MOST = 2500;
export const REVIVES = 1;

const task = (stat: Stat, goal: number, once: boolean, pays: number): Task => ({ stat, goal, once, pays });
const SETS: Task[][] = [
  [task('gold', 40, false, 30), task('jumps', 15, false, 30), task('steps', 300, true, 40)],
  [task('slides', 15, false, 40), task('corners', 5, false, 40), task('gold', 40, true, 50)],
  [task('steps', 700, true, 60), task('gifts', 4, false, 50), task('calm', 350, true, 60)],
  [task('gold', 300, false, 70), task('jumps', 30, true, 60), task('corners', 6, true, 70)],
  [task('steps', 1200, true, 90), task('slides', 60, false, 70), task('calm', 700, true, 90)],
  [task('gifts', 4, true, 90), task('gold', 160, true, 100), task('steps', 8000, false, 100)],
  [task('over', 1, false, 200), task('jumps', 200, false, 100), task('calm', 1100, true, 120)],
];
/** After the first sets, each is made harder from the ones before, without end. */
export function setOf(n: number): Task[] {
  if (n < SETS.length) return SETS[n];
  const round = Math.floor((n - SETS.length) / 4) + 1;
  return SETS[3 + ((n - SETS.length) % 4)].map((x) => (x.stat === 'over' ? { ...x, goal: 1 + round, pays: 200 + 50 * round } : { ...x, goal: Math.round((x.goal * (1 + round * (x.once ? 0.25 : 0.6))) / 10) * 10 || x.goal, pays: x.pays + 30 * round }));
}
/** Points count this many times over; it grows by one with each set. */
export const timesOf = (p: Purse) => Math.min(30, 1 + p.set);

/** Today's three, the same for everyone. */
export function dailies(day: number): Task[] {
  const POOL: [Stat, number, number, boolean][] = [['gold', 150, 50, false], ['jumps', 40, 15, false], ['slides', 30, 10, false], ['corners', 10, 5, false], ['gifts', 4, 2, false], ['steps', 2500, 500, false], ['steps', 800, 200, true], ['calm', 400, 100, true], ['gold', 60, 20, true]];
  let a = (day * 2654435761) >>> 0;
  const next = (n: number) => ((a = (Math.imul(a ^ (a >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0), a % n);
  const left = [...POOL];
  return [60, 90, 120].map((pays) => {
    const [stat, base, more, once] = left.splice(next(left.length), 1)[0];
    return { stat, goal: base + more * next(4), once, pays };
  });
}

export interface Item {
  kind: 'gift' | 'help' | 'runner' | 'look';
  /** What each level costs; a help costs the same each time. */
  price: number[];
}
export const GIFTS = ['cloud', 'wind', 'staff', 'jubilee', 'hind'] as const;
export type Gift = (typeof GIFTS)[number];
const UP = [150, 400, 900, 1800, 3500];
export const SHOP: Record<string, Item> = {
  ...Object.fromEntries(GIFTS.map((g) => [g, { kind: 'gift', price: UP }])),
  head: { kind: 'gift', price: [300, 900, 2200] },
  // For the ark.
  hands: { kind: 'gift', price: [200, 600, 1400] },
  hay: { kind: 'gift', price: [200, 600, 1400] },
  pitch: { kind: 'gift', price: [300, 900] },
  eagle: { kind: 'help', price: [120] },
  breath: { kind: 'help', price: [180] },
  naomi: { kind: 'runner', price: [500] },
  shua: { kind: 'runner', price: [1000] },
  khepri: { kind: 'runner', price: [2000] },
  miriam: { kind: 'runner', price: [4000] },
  // Looks for the whole app (looks.ts).
  galilee: { kind: 'look', price: [400] },
  lilies: { kind: 'look', price: [400] },
  olives: { kind: 'look', price: [600] },
  abram: { kind: 'look', price: [800] },
  refiner: { kind: 'look', price: [1000] },
  purple: { kind: 'look', price: [1500] },
  gates: { kind: 'look', price: [2500] },
};
/** Not for sale: Caleb comes along after five sets of missions. */
export const CALEB_SET = 5;
export const HELP_MOST = 99;
const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);
export const levelOfItem = (p: Purse, item: string) => (own(p.items, item) ? p.items[item] : 0);
export const has = (p: Purse, runner: string) => runner === 'eli' || (runner === 'caleb' ? p.set >= CALEB_SET : own(SHOP, runner) && SHOP[runner].kind === 'runner' && levelOfItem(p, runner) > 0);
export function priceOf(p: Purse, item: string): number | null {
  if (!own(SHOP, item)) return null;
  const s = SHOP[item];
  const n = levelOfItem(p, item);
  if (s.kind === 'help') return n < HELP_MOST ? s.price[0] : null;
  return s.price[n] ?? null;
}
/** How long a gift lasts, in seconds. */
export const lasts = (p: Purse, g: Gift) => ({ cloud: 14, wind: 5, staff: 9, jubilee: 10, hind: 10 })[g] + levelOfItem(p, g) * { cloud: 5, wind: 0.9, staff: 2.5, jubilee: 2.5, hind: 2.5 }[g];

/** Buys one level of [item]; null when it cannot be. */
export function buy(was: Purse, item: string): Purse | null {
  const price = priceOf(was, item);
  if (price === null || price > was.coins) return null;
  const p = structuredClone(was);
  p.coins -= price;
  p.items[item] = levelOfItem(p, item) + 1;
  if (SHOP[item].kind === 'runner') p.runner = item;
  return p;
}

const whole = (v: unknown, most: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= most;
/** A run that could have been run; null when it could not. */
export function fairRun(v: unknown): Run | null {
  if (!v || typeof v !== 'object') return null;
  const r = v as Run;
  if (typeof r.id !== 'string' || !/^[a-z0-9]{8,24}$/.test(r.id) || !whole(r.seconds, 7200)) return null;
  if (!STATS.every((s) => whole(r[s], 1e6))) return null;
  const used = { eagle: whole(r.used?.eagle, 1) ? r.used.eagle : 0, breath: whole(r.used?.breath, 9) ? r.used.breath : 0 };
  const s = r.seconds + 2;
  // The fastest anyone can go is with the wind behind them the whole way.
  if (r.steps > s * 41 || r.gold > r.steps * 1.6 + 20 || r.jumps > s * 3 || r.slides > s * 4 || r.corners > r.steps / 100 + 1 || r.gifts > r.steps / 100 + 1 || r.calm > r.steps || r.over > 1 || (r.over && r.steps < 1990)) return null;
  return { id: r.id, seconds: r.seconds, used, ...(Object.fromEntries(STATS.map((k) => [k, r[k]])) as Record<Stat, number>) };
}

export interface Paid {
  gold: number;
  /** Challenges and missions met in it, and what each paid. */
  daily: number[];
  missions: number[];
  set: boolean;
  total: number;
}
const sameDay = (p: Purse, day: number) => {
  if (p.day.day !== day) p.day = { ...structuredClone(DAY0), day };
};
const pay = (p: Purse, n: number) => ((p.coins += n), (p.earned += n), n);
/** Counts a run. The same run a second time changes nothing. */
export function applyRun(was: Purse, run: Run, day: number): { purse: Purse; paid: Paid } {
  const paid: Paid = { gold: 0, daily: [], missions: [], set: false, total: 0 };
  if (was.seen.includes(run.id)) return { purse: was, paid };
  const p = structuredClone(was);
  sameDay(p, day);
  p.seen = [...p.seen, run.id].slice(-60);
  p.runs++;
  p.best = Math.max(p.best, run.steps);
  for (const k of ['eagle', 'breath'] as const) p.items[k] = Math.max(0, levelOfItem(p, k) - (run.used[k] ?? 0));
  paid.gold = pay(p, Math.max(0, Math.min(run.gold, DAY_MOST - p.day.fromRuns)));
  p.day.fromRuns += paid.gold;
  const on = (x: Task, had: number) => (x.once ? Math.max(had, run[x.stat]) : had + run[x.stat]);
  dailies(day).forEach((x, i) => {
    p.day.going[i] = Math.min(x.goal, on(x, p.day.going[i]));
    if (p.day.going[i] >= x.goal && !p.day.paid[i]) (p.day.paid[i] = true), paid.daily.push(i), (paid.total += pay(p, x.pays));
  });
  const set = setOf(p.set);
  set.forEach((x, i) => {
    if (p.going[i] >= x.goal) return;
    p.going[i] = Math.min(x.goal, on(x, p.going[i]));
    if (p.going[i] >= x.goal) paid.missions.push(i), (paid.total += pay(p, x.pays));
  });
  if (set.every((x, i) => p.going[i] >= x.goal)) (p.set += 1), (p.going = [0, 0, 0]), (paid.set = true);
  paid.total += paid.gold;
  return { purse: p, paid };
}

/** What else in the app brings coins: how much, and how often in a day. */
export const EARN: Record<string, [coins: number, most: number]> = { day: [15, 1], chapter: [10, 10], verse: [15, 5], prayer: [10, 2], ark: [30, 5], game: [20, 6] };
export function earn(was: Purse, what: string, key: string, day: number): Purse | null {
  if (!own(EARN, what) || !/^[\w.:-]{1,40}$/.test(key)) return null;
  const [coins, most] = EARN[what];
  const p = structuredClone(was);
  sameDay(p, day);
  const made = (p.day.made[what] ??= []);
  if (made.includes(key) || made.length >= most) return null;
  made.push(key);
  pay(p, coins);
  return p;
}
