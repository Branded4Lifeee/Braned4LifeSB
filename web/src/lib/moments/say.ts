// Sizes and days of work, said in the chosen language.
import { lang, t } from '../i18n/index.svelte';
import { spoken } from '../refs';
import type { Book } from '../data';
import { pay, tidy, type Size } from './moments';

/** "45 feet", in the chosen language. */
export const sized = (s: Size) => tidy(s.value).toLocaleString(lang.code, { style: 'unit', unit: s.unit, unitDisplay: 'long' });

/** "about 8 months of work". */
export function payWords(days: number): string {
  if (days < 0.5) return t('a few minutes of work');
  const p = pay(days);
  const n = tidy(p.value).toLocaleString(lang.code, { style: 'unit', unit: p.unit, unitDisplay: 'long' });
  return t('about {time} of work', { time: n });
}

/** "Psalm 23:1": a place as people say it, where the book itself is called Psalms. */
export const placed = (ref: string, books: Book[]) => spoken(ref, books).replace(/^Psalms(?= )/, t('Psalm'));
