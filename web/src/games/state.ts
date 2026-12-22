// What is won, shared by every game: light (the points), cards, building
// materials, armor, scrolls and each game's best. Kept as one piece of text.
import { BANK, readKey, today } from './bank';
import { host } from './host';

export interface State {
  v: 1;
  light: number;
  best: Record<string, number>;
  plays: Record<string, number>;
  /** Cards opened, by name, and scrolls found, by chapter: when. */
  cards: Record<string, number>;
  scrolls: Record<string, number>;
  /** Pieces of armor: the day each was last put on. */
  armor: Record<string, number>;
  /** Stones, cedar and gold won in games; those from reading are counted from what was read. */
  won: { stone: number; cedar: number; gold: number };
  built: number;
  quest: Record<string, number>;
  roads: Record<string, number>;
  rooms: Record<string, number>;
  camp: number;
  campDay: number;
  course: number;
  daily: { day: number; tries: string[]; won: boolean } | null;
  streak: number;
  muted: boolean;
}
const NEW: State = { v: 1, light: 0, best: {}, plays: {}, cards: {}, scrolls: {}, armor: {}, won: { stone: 0, cedar: 0, gold: 0 }, built: 0, quest: {}, roads: {}, rooms: {}, camp: 0, campDay: 0, course: 0, daily: null, streak: 0, muted: false };

export let state: State = structuredClone(NEW);
export function readState(text: string | null): State {
  try {
    const got = JSON.parse(text ?? '{}');
    return got && typeof got === 'object' ? { ...structuredClone(NEW), ...got, won: { ...NEW.won, ...got.won } } : structuredClone(NEW);
  } catch {
    return structuredClone(NEW);
  }
}
export const loadState = () => void (state = readState(host.state));
export const save = () => host.save(JSON.stringify(state));

export const levelOf = (light: number) => Math.floor(Math.sqrt(light / 60)) + 1;
export const lightFor = (level: number) => 60 * (level - 1) ** 2;

export interface Won {
  light: number;
  best: boolean;
  level: number | null;
  stuff: string;
}
/** A game ended with a [share] of what could be won, from 0 to 1. */
export function reward(key: string, score: number, share: number): Won {
  const before = levelOf(state.light);
  const light = Math.round(8 + 32 * Math.max(0, Math.min(1, share)));
  state.light += light;
  state.plays[key] = (state.plays[key] ?? 0) + 1;
  const best = score > (state.best[key] ?? 0);
  if (best) state.best[key] = score;
  // Every game well played helps to build the temple, in turn.
  let stuff = '';
  if (share >= 0.5) {
    stuff = (['stone', 'cedar', 'stone', 'gold'] as const)[Object.values(state.plays).reduce((a, b) => a + b, 0) % 4];
    state.won[stuff as 'stone']++;
  }
  const after = levelOf(state.light);
  save();
  return { light, best, level: after > before ? after : null, stuff };
}

/** Building materials: each chapter of Kings and Chronicles read gives some, whether read before or since. */
export function stores() {
  const have = { ...state.won };
  for (const key of Object.keys(host.read)) {
    const [b, c] = key.split('.').map(Number);
    if (b < 11 || b > 14) continue;
    have.stone++;
    if (c % 2) have.cedar++;
    if (c % 3 === 0) have.gold++;
  }
  for (const [, of, n] of BANK.temple.slice(0, state.built)) have[of] -= n;
  return have;
}
export const wasRead = (ref: string) => readKey(ref) in host.read;
export const bookRead = (id: number) => Object.keys(host.read).some((k) => k.startsWith(`${id}.`));
/** Cards whose chapter has been read and that have not been opened yet. */
export const sealed = () => BANK.cards.filter((c) => wasRead(c[2]) && !(c[1] in state.cards));

export const ARMOR = ['belt', 'plate', 'shoes', 'shield', 'helmet', 'sword'] as const;
/** A piece stays on for a week. */
export const worn = (piece: string) => today() - (state.armor[piece] ?? -99) < 7;
