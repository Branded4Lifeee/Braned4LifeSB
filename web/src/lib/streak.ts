// Reading streaks, as lib/data/streak.dart: a day counts when the reader stays
// on a chapter for a while (Reader.svelte) or marks one read. The days are kept
// on this device under 'readingDays', and the days chapters were first read
// count too, so a streak is there from the start.
import { chaptersRead, getValue, setValue } from './user/store';

/** A local day as YYYY-MM-DD. */
export function dayOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const KEEP = 800;

/** Notes that the reader read today. */
export async function noteReadingDay(now = new Date()): Promise<void> {
  const day = dayOf(now);
  const days = ((await getValue<string[]>('readingDays')) ?? []).filter((d) => typeof d === 'string');
  if (days.includes(day)) return;
  days.push(day);
  days.sort();
  await setValue('readingDays', days.slice(-KEEP));
}

/** Every day with reading. */
export async function readingDays(): Promise<Set<string>> {
  const [kept, read] = await Promise.all([getValue<string[]>('readingDays'), chaptersRead()]);
  const days = new Set((kept ?? []).filter((d) => typeof d === 'string'));
  for (const at of read.values()) if (at > 0) days.add(dayOf(new Date(at)));
  return days;
}

export interface Streak {
  /** Days in a row up to today, or up to yesterday while today is still open. */
  current: number;
  best: number;
  readToday: boolean;
  /** The last seven days, oldest first: read or not. */
  week: boolean[];
}

function shift(day: string, by: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return dayOf(new Date(y, m - 1, d + by));
}

export function streakOf(days: Set<string>, now = new Date()): Streak {
  const today = dayOf(now);
  const readToday = days.has(today);
  let current = 0;
  for (let d = readToday ? today : shift(today, -1); days.has(d); d = shift(d, -1)) current++;
  let best = 0;
  let run = 0;
  let prev = '';
  for (const d of [...days].sort()) {
    run = prev && shift(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  const week = Array.from({ length: 7 }, (_, i) => days.has(shift(today, i - 6)));
  return { current, best: Math.max(best, current), readToday, week };
}

/** The longest run of days in a row within one year. */
export function bestRunIn(days: Set<string>, year: number): number {
  const inYear = new Set([...days].filter((d) => d.startsWith(`${year}-`)));
  return streakOf(inYear, new Date(year, 0, 1)).best;
}
