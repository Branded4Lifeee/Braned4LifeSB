import { host, named, placeOf, refAt, typed } from './host';

/** The words of "JHN 3:16-18", or the first [most] verses of a chapter, as one text. */
export async function passage(ref: string, most = 20): Promise<string> {
  const p = placeOf(ref);
  if (!p) return '';
  const all = await host.verses(p.book, p.chapter);
  const from = p.verse ?? 1;
  const to = Math.min(Number(/:\d+-(\d+)$/.exec(ref)?.[1] ?? (p.verse ?? 999)), from + most - 1);
  return all.filter((v) => v.n >= from && v.n <= to).map((v) => v.text).join(' ');
}
/** "John 3:16-18": its name with the last verse. */
export const ranged = (ref: string) => named(ref) + (/:\d+(-\d+)$/.exec(ref)?.[1] ?? '');
/** "Luke 15:11-24", as someone types it, to "LUK 15:11-24"; empty when it is no place. */
export function refFrom(text: string): string {
  const p = typed(text);
  return p ? refAt(p) + (p.verse && p.to && p.to > p.verse ? `-${p.to}` : '') : '';
}
