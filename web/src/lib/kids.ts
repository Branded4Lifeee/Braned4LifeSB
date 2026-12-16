// Kids mode (lib/kids/kids.dart in the app): a story a day from the picture
// story books, a short verse to remember, questions to ask Siege, and a
// grown-up check before kids mode is turned off.
import { msg } from './i18n/msg';

/** Short verses children can learn, as [book id, chapter, verse]. */
export const KID_VERSES: [number, number, number][] = [
  [19, 56, 3],
  [58, 3, 16],
  [65, 4, 13],
  [6, 1, 9],
  [19, 118, 24],
  [77, 4, 19],
  [64, 4, 32],
  [20, 3, 5],
  [19, 23, 1],
  [55, 19, 14],
  [1, 1, 1],
  [75, 5, 7],
  [19, 119, 105],
  [58, 8, 12],
  [57, 6, 31],
  [23, 41, 10],
];

/** Questions a child might ask, to start Siege off. */
export const KID_QUESTIONS = [
  msg('Who made the stars?'),
  msg('Why did Jesus tell stories?'),
  msg('What is prayer?'),
  msg('Is God with me when I am scared?'),
  msg('Who was David?'),
  msg('Why do we go to church?'),
];

/** Days since 1 January 2000 in local time, so the pick changes at midnight. */
export function dayNumber(now = new Date()): number {
  return Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(2000, 0, 1)) / 86_400_000);
}

/** Today's story, 0 to count - 1, a new one each day. */
export const storyOfDay = (count: number, now = new Date()) => (count ? dayNumber(now) % count : 0);

/** Today's verse to remember, the same all day. */
export const verseOfDay = (now = new Date()) => KID_VERSES[dayNumber(now) % KID_VERSES.length];

/** A sum a grown-up can do at once and a young child probably cannot. */
export function grownUpSum(random = Math.random): { a: number; b: number; answer: number } {
  const a = 6 + Math.floor(random() * 7);
  const b = 6 + Math.floor(random() * 7);
  return { a, b, answer: a * b };
}
