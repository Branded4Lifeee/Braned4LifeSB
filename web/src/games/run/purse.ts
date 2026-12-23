// The purse on this device: what was run is counted here at once, and handed
// to the account's own purse when there is one and a connection. What the
// server answers always wins.
import { today } from '../bank';
import { host } from '../host';
import { save, state } from '../state';
import { applyRun, earn, newPurse, type Paid, type Purse, type Run } from './rules';

export const purse = (): Purse => (state.purse ??= newPurse());
/** Whether there is an account: null until it is known. */
export const wallet = { signedIn: null as boolean | null, name: '', shown: true };
interface Answer {
  purse?: Purse;
  name?: string;
  shown?: boolean;
}
async function ask(method: 'GET' | 'POST', path: string, body?: unknown): Promise<Answer | null> {
  const r = await host.api(method, `/coins${path}?zone=${new Date().getTimezoneOffset()}`, body).catch(() => null);
  if (!r) return null;
  if (r.status === 401) wallet.signedIn = false;
  if (r.status !== 200) return null;
  const got = r.data as Answer;
  wallet.signedIn = true;
  if (got.purse) {
    state.purse = got.purse;
    wallet.name = got.name ?? '';
    wallet.shown = got.shown ?? true;
    save();
  }
  return got;
}
let busy: Promise<unknown> | null = null;
/** Hands over the runs not yet counted by the account, and takes its purse. */
export function settle(): Promise<unknown> {
  return (busy ??= (async () => {
    const runs = state.runs.slice(0, 40);
    const made = [...state.made];
    // What was done meanwhile is not in the answer; it is counted again on top.
    const got = await ask(runs.length || made.length ? 'POST' : 'GET', runs.length || made.length ? '/runs' : '', runs.length || made.length ? { runs, made } : undefined);
    if (!got) return;
    const sent = new Set(runs.map((r) => r.id));
    state.runs = state.runs.filter((r) => !sent.has(r.id));
    state.made = state.made.filter((m) => !made.includes(m));
    for (const m of state.made) state.purse = earn(purse(), m.what, m.key, today()) ?? purse();
    for (const r of state.runs) state.purse = applyRun(purse(), r, today()).purse;
    save();
  })().finally(() => (busy = null)));
}
export function count(run: Run): Paid {
  const out = applyRun(purse(), run, today());
  state.purse = out.purse;
  state.runs = [...state.runs, run].slice(-200);
  save();
  return out.paid;
}
/**
 * Coins for something done, at most as often as the day allows (EARN). Kept
 * in a line until the account has counted it, like the runs.
 */
export function earned(what: string, key: string): number {
  const was = purse();
  const p = earn(was, what, key, today());
  if (!p) return 0;
  state.purse = p;
  state.made = [...state.made, { what, key, day: today() }].slice(-60);
  save();
  void settle();
  return p.coins - was.coins;
}
export async function purchase(item: string): Promise<boolean> {
  await settle();
  return !!(await ask('POST', '/buy', { item }));
}
/** The runner to run as; kept here too, for when there is no connection. */
export async function choose(runner: string) {
  purse().runner = runner;
  save();
  if (wallet.signedIn) await ask('POST', '/runner', { runner });
}
export const rename = (body: { another?: true; shown?: boolean }) => ask('POST', '/name', body);
export interface Board {
  top: { steps: number; runner: string; name: string; me: boolean }[];
  mine: { steps: number; place: number } | null;
  ends: number;
}
export async function board(): Promise<Board | null> {
  await settle();
  const r = await host.api('GET', '/coins/board').catch(() => null);
  return r?.status === 200 ? (r.data as Board) : null;
}
