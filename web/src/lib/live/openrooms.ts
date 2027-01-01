// The open rooms (notes/OPENROOMS.md): which there are, and which chapter each
// day reads. Shared by the page and the server (worker/open.ts); no browser or
// Cloudflare in it.

/** The first day there is a reading. */
export const FIRST_DAY = '2027-01-01';
const DAY = 86_400_000;

// A chapter a day: the New Testament, then Psalms, Proverbs and Genesis, then
// from the start again.
const COURSE: [string, number][] = [
  ['MAT', 28], ['MRK', 16], ['LUK', 24], ['JHN', 21], ['ACT', 28], ['ROM', 16], ['1CO', 16], ['2CO', 13], ['GAL', 6], ['EPH', 6], ['PHP', 4], ['COL', 4],
  ['1TH', 5], ['2TH', 3], ['1TI', 6], ['2TI', 4], ['TIT', 3], ['PHM', 1], ['HEB', 13], ['JAS', 5], ['1PE', 5], ['2PE', 3], ['1JN', 5], ['2JN', 1], ['3JN', 1], ['JUD', 1], ['REV', 22],
  ['PSA', 150], ['PRO', 31], ['GEN', 50],
];
export const COURSE_DAYS = COURSE.reduce((n, [, c]) => n + c, 0);

const utc = (day: string) => Date.parse(`${day}T00:00:00Z`);
export const isDay = (s: string) => /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(utc(s)) && new Date(utc(s)).toISOString().slice(0, 10) === s;
export const shift = (day: string, by: number) => new Date(utc(day) + by * DAY).toISOString().slice(0, 10);
/** The reader's own date. */
export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function chapterOf(day: string): { code: string; chapter: number } {
  let i = Math.max(0, Math.round((utc(day) - utc(FIRST_DAY)) / DAY)) % COURSE_DAYS;
  for (const [code, chapters] of COURSE) {
    if (i < chapters) return { code, chapter: i + 1 };
    i -= chapters;
  }
  return { code: 'MAT', chapter: 1 };
}

/** The rooms that are always the same. Each day's reading is one more. */
export const STANDING = ['prayer', 'questions'] as const;

/** Whether there is such a room now. A day opens when it begins somewhere on earth, and stays. */
export const isRoom = (room: string, now: number) =>
  (STANDING as readonly string[]).includes(room) || (isDay(room) && room >= FIRST_DAY && room <= new Date(now + 14 * 3_600_000).toISOString().slice(0, 10));

export const LONGEST = 1000;

/** What stays out of a public room: web and email addresses, and phone numbers. Verses like 1 John 1:1-10 pass. */
export function isPrivate(text: string): boolean {
  if (/https?:\/\/|www\.|[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(text)) return true;
  if (/\b[a-z0-9-]{2,}\.(com|net|org|info|biz|io|co|me|ly|gg|tv|xyz|site|online|shop|app|ru|uk|de|fr|es|it)\b/i.test(text)) return true;
  return [...text.matchAll(/\+?\(?\d[\d\s().-]{6,}\d/g)].some((m) => !m[0].includes('..') && m[0].replace(/\D/g, '').length >= 9);
}
