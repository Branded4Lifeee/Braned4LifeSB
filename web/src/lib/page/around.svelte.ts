// Read around it: for a hundred verses quoted by themselves, who each was said
// to and what stands before and after it (tool/daily/around_*.txt, checked
// into around.json by tool/daily/build_daily.py).
import { lang, t } from '../i18n/index.svelte';

export type Around = [who: string, before: string, after: string];
let all = $state.raw<Record<string, Record<string, Around>> | null>(null);
let asked = false;

/** The three lines for a verse ("JER 29:11"), in the menus' language; null when it is not one of the hundred. */
export function aroundOf(ref: string): Around | null {
  if (!asked) {
    asked = true;
    void import('./around.json').then((m) => (all = m.default as never), () => (asked = false));
  }
  const said = all?.[ref];
  return said ? (said[lang.code] ?? said.en) : null;
}
/** The same three lines, to go with a verse that is shared. */
export const aroundText = (a: Around) => `${t('Who is speaking, and to whom')}: ${a[0]}\n${t('Just before')}: ${a[1]}\n${t('Just after')}: ${a[2]}`;
