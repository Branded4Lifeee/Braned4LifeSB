// What was studied with Siege comes back: each answer may leave one question,
// asked again after a day, then three, a week, and so on, as long as it is
// remembered. The card lives with its answer, so it follows the account and
// goes when the conversation is deleted.
import type { Conversation, Said } from '../siege.svelte';

export interface Card {
  q: string;
  a: string;
  ref: string | null;
  /** When it is asked next. */
  due: number;
  /** How many times in a row it was known. */
  step: number;
}

export const DAY = 86_400_000;
const WAITS = [1, 3, 7, 16, 35, 90, 180];

export const newCard = (c: { q: string; a: string; ref?: string | null }, now: number): Card => ({ q: c.q, a: c.a, ref: c.ref ?? null, due: now + DAY, step: 0 });

export function marked(c: Card, knew: boolean, now: number): Card {
  const step = knew ? Math.min(c.step + 1, WAITS.length - 1) : 0;
  return { ...c, step, due: now + WAITS[step] * DAY };
}

export interface Waiting {
  said: Said;
  of: Conversation;
  card: Card;
}

/** Every card, the longest waiting first. Cards fall due by the day, not the minute. */
export function cardsOf(list: Conversation[]): Waiting[] {
  return list.flatMap((of) => of.said.flatMap((said) => (said.card ? [{ said, of, card: said.card }] : []))).sort((a, b) => a.card.due - b.card.due);
}
export function dueNow(list: Conversation[], now: number): Waiting[] {
  const end = new Date(now).setHours(23, 59, 59, 999);
  return cardsOf(list).filter((x) => x.card.due <= end);
}
