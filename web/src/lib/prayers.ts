// Counting for the prayer journal, as lib/prayer/prayer_counts.dart.
import type { Prayer } from './user/store';

/** Whole days from one YYYY-MM-DD to another; 0 when either is missing. */
export function daysFrom(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.max(0, Math.round((b - a) / 86400000));
}

export interface Counts {
  waiting: number;
  answered: number;
  /** The longest any answered prayer was prayed before it was answered, in days. */
  longest: number;
  /** Answered this calendar year. */
  thisYear: number;
}

export function countsOf(all: Prayer[], today: string): Counts {
  const answered = all.filter((p) => p.answered);
  return {
    waiting: all.length - answered.length,
    answered: answered.length,
    longest: Math.max(0, ...answered.map((p) => daysFrom(p.date, p.answered))),
    thisYear: answered.filter((p) => p.answered.slice(0, 4) === today.slice(0, 4)).length,
  };
}

/** Answered prayers by the month they were answered, newest first. */
export function byMonth(all: Prayer[]): { month: string; prayers: Prayer[] }[] {
  const groups = new Map<string, Prayer[]>();
  for (const p of [...all].filter((p) => p.answered).sort((a, b) => b.answered.localeCompare(a.answered) || b.at - a.at)) {
    const m = p.answered.slice(0, 7);
    groups.set(m, [...(groups.get(m) ?? []), p]);
  }
  return [...groups].map(([month, prayers]) => ({ month, prayers }));
}

/** Puts a prayer straight among the answered ones of the prayer journal. */
export async function keepAnswered(text: string, note: string) {
  const { getValue, setValue } = await import('./user/store');
  const d = new Date();
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const all = (await getValue<Prayer[]>('prayers')) ?? [];
  await setValue('prayers', [...all, { id: crypto.randomUUID(), text, date: day, answered: day, note, at: Date.now() }]);
}
