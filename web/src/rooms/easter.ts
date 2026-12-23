/** Easter Sunday of [y] in the Western church (the anonymous Gregorian rule). */
export function easter(y: number): Date {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return new Date(y, Math.floor(n / 31) - 1, (n % 31) + 1);
}
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
/** The doors open now: Advent through Christmas Day, or Palm Sunday through Easter Monday. */
export function season(now = new Date()): { kind: 'advent' | 'easter'; day: number } | null {
  if (now.getMonth() === 11 && now.getDate() <= 31) return { kind: 'advent', day: Math.min(25, now.getDate()) };
  const e = easter(now.getFullYear());
  const day = Math.floor((now.getTime() - addDays(e, -7).getTime()) / 864e5);
  return day >= 0 && day < 9 ? { kind: 'easter', day: Math.min(9, day + 1) } : null;
}
