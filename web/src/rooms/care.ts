// What keeps the rooms' things safe (notes/CARE.md): what was deleted waits 30
// days, reminders are in one list with quiet hours, and some rooms open only
// with a number or a fingerprint.
import type { Host } from './host';

export const DAY = 86_400_000;
export const WAITS = 30 * DAY;
type Step = string | number;
/** Something deleted: where it was in what the rooms keep, and what it was. */
export interface Lost {
  id: string;
  key: string;
  path: Step[];
  value: unknown;
  at: number;
}
export interface Bin {
  things: Lost[];
  /** Recordings and pictures whose real deleting waits. */
  files: { name: string; at: number }[];
}
export interface Rung {
  at: number;
  title: string;
  words: string;
}
export interface Bells {
  coming: Record<string, Rung>;
  off: string[];
  quiet: { on: boolean; from: number; to: number };
}
export interface Lock {
  salt: string;
  hash: string;
  /** Rooms it holds, as wings ("sober") or pages ("life/letters"). */
  rooms: string[];
  /** The phone's own fingerprint, face or screen lock opens it too. */
  phone: boolean;
  /** When a forgotten number stops mattering; 0 while nobody asked. */
  off: number;
}
export const NO_BIN: Bin = { things: [], files: [] };
export const NO_BELLS: Bells = { coming: {}, off: [], quiet: { on: false, from: 22, to: 7 } };
export const NO_LOCK: Lock = { salt: '', hash: '', rooms: [], phone: true, off: 0 };
/** What says nothing worth keeping, or keeps its own past. */
const LEFT = new Set(['bin', 'bells', 'lock', 'safe', 'wall', 'card', 'print', 'sky', 'myname', 'english', 'readjohn', 'walk', 'missed', 'bridge', 'tap', 'fast', 'swap', 'jubilee']);
/** Fields that hold a number or a look, not someone's words. */
const FIELD = /^(id|k|n|at|ids?|photo|pic|own|key|ticket|colour|color|ink|kind|lang|ref)$/;

/** The words in something kept, the longest first. */
export function wordsIn(value: unknown, field = ''): string[] {
  if (typeof value === 'string') return FIELD.test(field) || !/\p{L}{2}/u.test(value) || /^data:/.test(value) ? [] : [value.trim()];
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([k, v]) => wordsIn(v, Array.isArray(value) ? field : k)).sort((a, b) => b.length - a.length);
}
const drawn = (v: unknown) => Array.isArray(v) && v.length > 2 && v.every((x) => x && typeof x === 'object');
const matters = (v: unknown) => wordsIn(v).length > 0 || drawn(v);
const same = (v: unknown) => JSON.stringify(v);

/** What [before] held that [after] no longer does. */
export function lost(before: unknown, after: unknown, path: Step[] = []): { path: Step[]; value: unknown }[] {
  if (path.length > 5 || before === undefined || before === null) return [];
  if (typeof before === 'string') return after === '' && before.trim().length >= 20 ? [{ path, value: before }] : [];
  if (typeof before !== 'object') return [];
  if (Array.isArray(before)) {
    if (!Array.isArray(after)) return [];
    if (after.length < before.length) {
      const id = (x: unknown) => (x && typeof x === 'object' && 'id' in x ? `#${(x as { id: unknown }).id}` : same(x));
      const left = new Set(after.map(id));
      return before.flatMap((x, i) => (!left.has(id(x)) && matters(x) ? [{ path: [...path, i], value: x }] : []));
    }
    return after.length === before.length ? before.flatMap((x, i) => lost(x, after[i], [...path, i])) : [];
  }
  if (!after || typeof after !== 'object' || Array.isArray(after)) return [];
  return Object.entries(before).flatMap(([k, v]) => (k in after ? lost(v, (after as Record<string, unknown>)[k], [...path, k]) : matters(v) ? [{ path: [...path, k], value: v }] : []));
}

/** Puts one deleted thing back into [all]. False when its place is gone. */
export function restore(all: Record<string, unknown>, one: Lost): boolean {
  if (!one.path.length) return false;
  all[one.key] ??= typeof one.path[0] === 'number' ? [] : {};
  let at = all[one.key] as any;
  for (const step of one.path.slice(0, -1)) {
    at = at?.[step];
    if (!at || typeof at !== 'object') return false;
  }
  const last = one.path[one.path.length - 1];
  if (Array.isArray(at)) at.splice(Math.min(Number(last), at.length), 0, one.value);
  else if (at[last] !== undefined && at[last] !== '') return false;
  else at[last] = one.value;
  return true;
}

/** When a reminder may sound: past the quiet hours if it falls inside them. */
export function afterQuiet(at: number, quiet: Bells['quiet']): number {
  if (!quiet.on || quiet.from === quiet.to) return at;
  const d = new Date(at);
  const h = d.getHours();
  const inside = quiet.from < quiet.to ? h >= quiet.from && h < quiet.to : h >= quiet.from || h < quiet.to;
  if (!inside) return at;
  if (h >= quiet.to) d.setDate(d.getDate() + 1);
  d.setHours(quiet.to, 0, 0, 0);
  return +d;
}
/** Someone may be waiting for these, or they were asked for just now. */
const pressing = (key: string, at: number) => key.startsWith('home.') || key === 'swap' || key.startsWith('ring.') || at - Date.now() < 30 * 60_000;

export interface Kept {
  get<T>(key: string, first: T): T;
  put(key: string, value: unknown): void;
}
/** The host with its deleting and its reminders watched over. */
export function watched(h: Host, state: Kept): void {
  const drop = h.drop?.bind(h);
  const keep = h.keep?.bind(h);
  const remind = h.remind?.bind(h);
  const bin = () => state.get<Bin>('bin', NO_BIN);
  const now = Date.now();
  const was = bin();
  const old = was.files.filter((f) => f.at < now - WAITS);
  if (old.length || was.things.some((x) => x.at < now - WAITS)) {
    for (const f of old) void drop(f.name).catch(() => {});
    state.put('bin', { things: was.things.filter((x) => x.at >= now - WAITS), files: was.files.filter((f) => f.at >= now - WAITS) });
  }
  h.drop = async (name) => {
    const b = bin();
    state.put('bin', { ...b, files: [...b.files.filter((f) => f.name !== name), { name, at: Date.now() }] });
  };
  h.keep = async (name, file) => {
    await keep(name, file);
    const b = bin();
    if (b.files.some((f) => f.name === name)) state.put('bin', { ...b, files: b.files.filter((f) => f.name !== name) });
  };
  h.empty = async () => {
    for (const f of bin().files) await drop(f.name).catch(() => {});
    state.put('bin', NO_BIN);
  };
  h.remind = async (key, at, title, words, every) => {
    const b = state.get<Bells>('bells', NO_BELLS);
    const coming = Object.fromEntries(Object.entries(b.coming).filter(([k, x]) => k !== key && x.at > Date.now() - DAY));
    if (!title || at <= Date.now()) {
      state.put('bells', { ...b, coming });
      return remind(key, at, title, words, every);
    }
    const rung = { ...b, coming: { ...coming, [key]: { at, title, words } } };
    if (b.off.includes(key)) {
      state.put('bells', rung);
      return true;
    }
    const allowed = await remind(key, pressing(key, at) ? at : afterQuiet(at, b.quiet), title, words, every);
    if (allowed) state.put('bells', rung);
    return allowed;
  };
}

/** What to keep of [value] taking the place of [before] under [key]. */
export function binned(b: Bin, key: string, before: unknown, value: unknown): Bin | null {
  if (LEFT.has(key) || key.startsWith('course.')) return null;
  const text = same(value) ?? '';
  // What only moved, such as a letter that was sealed, is still there.
  const gone = lost(before, value).filter((x) => typeof x.value !== 'string' || !text.includes(same(x.value).slice(1, -1)));
  if (!gone.length) return null;
  const at = Date.now();
  const things = gone.map((x, i) => ({ id: `${at.toString(36)}${i}`, key, at, ...x }));
  return { ...b, things: [...things, ...b.things].slice(0, 200) };
}

// The lock. It keeps a room shut to whoever holds the phone; what is inside is
// kept as before.
const hex = (b: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(b as ArrayBuffer), (x) => x.toString(16).padStart(2, '0')).join('');
export async function hashOf(number: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(number), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 200_000 }, key, 256));
}
export const newSalt = () => hex(crypto.getRandomValues(new Uint8Array(16)));
/** The pages that show what the locked rooms hold. */
const KEEPERS = ['easy/gone', 'easy/lock', 'easy/safe', 'easy/bells'];
export function locked(lock: Lock, wing: string, key: string, now = Date.now()): boolean {
  if (!lock.hash || !lock.rooms.length || (lock.off && lock.off <= now)) return false;
  const page = `${wing}/${key}`;
  return lock.rooms.includes(wing) || lock.rooms.includes(page) || KEEPERS.includes(page);
}
/** How long an opened lock stays open. */
export const OPEN_FOR = 5 * 60_000;
