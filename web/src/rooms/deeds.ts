// Small things to do, each from its own verse (content/deeds.json, written by
// tool/daily/build_daily.py), and the one the reader took up.
import deeds from './content/deeds.json';
import { host, isoDay, placeOf, t, type Place } from './host';

export interface Deed {
  what: string;
  ref: string;
  /** The day it is for. */
  day: string;
}
export interface DeedState {
  now: Deed | null;
  done: Deed[];
  /** When the evening question comes, such as "20:00"; empty for never. */
  at: string;
}
export const NO_DEEDS: DeedState = { now: null, done: [], at: '' };

/** What fits a chapter: its own first, then the nearest in the same book, then any for the day. */
export function deedsFor(place: Place, day = isoDay()): { ref: string; what: string }[] {
  const turn = Math.floor(Date.parse(day) / 864e5);
  const all = (deeds as [string, string][]).map(([ref, what], i) => {
    const p = placeOf(ref);
    const near = p?.book === place.book ? Math.abs(p.chapter - place.chapter) : 200 + ((i * 7 + turn * 31) % 363);
    return { ref, what, near };
  });
  return all.sort((a, b) => a.near - b.near).map(({ ref, what }) => ({ ref, what }));
}

/** Sets the evening's question, or takes it away. False when notes are not allowed. */
export function askAt(s: DeedState): Promise<boolean> {
  if (!s.now || !s.at) return host.remind('deed', 0, '', '');
  const when = new Date(`${s.now.day}T${s.at}`).getTime();
  return when > Date.now() ? host.remind('deed', when, t('How did it go?'), s.now.what) : host.remind('deed', 0, '', '');
}
