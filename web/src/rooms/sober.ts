// What the pages of the sober road share (notes/SOBER.md). All of it stays on
// this device, except a check-in, which goes only to the one person chosen.
import { daysTo, isoDay, msg } from './host';
import { keep } from './keep.svelte';

export type Mood = 'good' | 'shaky' | 'need';
export interface Sober {
  /** The first day of this stretch, and the stretches before it. */
  since: string;
  past: [string, string][];
  /** The one person who is told. */
  name: string;
  phone: string;
  convo: string;
  days: Record<string, Mood>;
  /** The hour of the reminder; 0 for none. */
  hour: number;
  plan: { call: string; go: string; rid: string; safe: string; say: string };
  letter: { id: string; secs: number; day: string } | null;
  rides: number;
}
export const sober = () =>
  keep<Sober>('sober', { since: '', past: [], name: '', phone: '', convo: '', days: {}, hour: 0, plan: { call: '', go: '', rid: '', safe: '', say: '' }, letter: null, rides: 0 });

/** Which day of the stretch it is: the first day is 1. */
export const dayNow = (s: Sober, today = isoDay()) => (s.since && s.since <= today ? daysTo(s.since, today) + 1 : 0);
/** Whole days behind you, which is what a milestone counts. */
export const behind = (s: Sober, today = isoDay()) => Math.max(0, dayNow(s, today) - 1);
/** Every day there has been, earlier stretches included. A slip takes none of them away. */
export const inAll = (s: Sober, today = isoDay()) => behind(s, today) + s.past.reduce((n, [a, b]) => n + Math.max(0, daysTo(a, b)), 0);

export interface Mark { days: number; ref: string; art: number }
const FIRST: Mark[] = [
  { days: 1, ref: 'LAM 3:23', art: 91 },
  { days: 7, ref: 'ISA 41:10', art: 52 },
  { days: 30, ref: '2CO 5:17', art: 75 },
  { days: 60, ref: 'PSA 40:2', art: 64 },
  { days: 90, ref: 'ISA 43:19', art: 84 },
  { days: 180, ref: 'PHP 1:6', art: 78 },
  { days: 270, ref: 'ROM 8:1', art: 68 },
];
const YEARS = ['PSA 126:3', '1SA 7:12', 'JHN 8:36', 'PSA 103:2', 'JOS 1:9'];
/** The marks on the road: the early ones, then each year, one further than has been reached. */
export function marks(done: number): Mark[] {
  const years = Math.floor(done / 365) + 1;
  return [...FIRST, ...Array.from({ length: years }, (_, i) => ({ days: 365 * (i + 1), ref: YEARS[i % YEARS.length], art: [92, 88, 63, 58, 46][i % 5] }))];
}
/** "1 year", "90 days", for t(). */
export const markName = (days: number): [string, { n: number }] =>
  days % 365 === 0 ? (days === 365 ? [msg('One year'), { n: 1 }] : [msg('{n} years'), { n: days / 365 }]) : days === 1 ? [msg('One day'), { n: 1 }] : [msg('{n} days'), { n: days }];

export const TELL: Record<Mood, string> = {
  good: msg('Checking in. Today is good.'),
  shaky: msg('Checking in. I am shaky today. Pray for me.'),
  need: msg('I need you. Can you call me now?'),
};
/** Numbers only, as a phone wants them. */
export const dial = (phone: string) => phone.replace(/[^\d+*#]/g, '');
