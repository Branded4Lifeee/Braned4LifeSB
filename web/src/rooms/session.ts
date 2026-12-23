// Start my day: what a session of five, ten or twenty minutes is made of. The
// page (pages/Begin.svelte) plays the beats one after another.
import { host, named, refAt, t, type Place } from './host';
import { deedsFor } from './deeds';
import { wordsIn, type House } from './house';

export type Kind = 'verse' | 'reading' | 'memory' | 'house' | 'teach' | 'prayer' | 'deed' | 'end';
export interface Beat {
  kind: Kind;
  title: string;
  /** What is on the screen. */
  text: string;
  /** Read aloud; the text itself when left out. */
  say?: string;
  /** English whatever the menus' language is. */
  english: boolean;
  /** Quiet seconds after the words. */
  rest: number;
  /** A verse from memory: hidden until its answer. */
  ask?: Place;
  answer?: Place;
  /** The photo of the memory house behind it. */
  photo?: { name: string; x: number; y: number };
  deed?: { ref: string; what: string };
  /** The chapter is finished with this one. */
  ends?: Place;
  /** Where the next session goes on after it. */
  next?: Place | null;
  place?: Place;
}
export interface BeginState {
  minutes: number;
  voice: boolean;
  /** How often a part was skipped and not made up for since. */
  skips: Partial<Record<Kind, number>>;
  sessions: number;
  /** The next verse, when a session ended inside a chapter. */
  from: Place | null;
}
export const FIRST: BeginState = { minutes: 5, voice: true, skips: {}, sessions: 0, from: null };

const words = (s: string) => s.split(/\s+/).length;
/** Seconds to read something out at an easy pace. */
export const long = (s: string) => words(s) / 2.4 + 1;
/** How much of each part fits. */
const SHAPE: Record<number, { read: number; verses: number; prayers: number; silence: number }> = {
  5: { read: 125, verses: 1, prayers: 1, silence: 20 },
  10: { read: 290, verses: 2, prayers: 2, silence: 25 },
  20: { read: 560, verses: 3, prayers: 3, silence: 35 },
};

/** Parts someone keeps skipping come back only every third time. */
export const wanted = (s: BeginState, kind: Kind) => (s.skips[kind] ?? 0) < 3 || s.sessions % 3 === 0;

/** Verses gathered into breaths of about forty words. */
export function breaths(verses: { n: number; text: string }[]): { from: number; to: number; text: string }[] {
  const out: { from: number; to: number; text: string }[] = [];
  for (const v of verses) {
    const last = out[out.length - 1];
    if (last && words(last.text) + words(v.text) <= 42) Object.assign(last, { to: v.n, text: `${last.text} ${v.text}` });
    else out.push({ from: v.n, to: v.n, text: v.text });
  }
  return out;
}

/** The first letter of each word, to help without telling. */
export const letters = (s: string) => s.replace(/[\p{L}\p{N}][\p{L}\p{N}’']*/gu, (w) => w[0]);

/** The start of the chapter that follows, or of the same one at a book's end. */
function after(p: Place): Place {
  const last = host.books.find((b) => b.id === p.book)!.chapters;
  return { book: p.book, chapter: p.chapter < last ? p.chapter + 1 : 1, verse: 1 };
}

async function verse(p: Place): Promise<string> {
  return (await host.verses(p.book, p.chapter)).find((v) => v.n === p.verse)?.text ?? '';
}

export async function build(s: BeginState, house: House | null): Promise<Beat[]> {
  const shape = SHAPE[s.minutes] ?? SHAPE[5];
  const beats: Beat[] = [];
  const [daily, reading, due, praying] = await Promise.all([host.verse(), host.reading(), host.due(), host.praying()]);
  if (daily) {
    const [code, at] = daily.split(' ');
    const [chapter, v] = at.split(':').map(Number);
    const place = { book: host.books.find((b) => b.code === code)!.id, chapter, verse: v };
    const text = await verse(place);
    beats.push({ kind: 'verse', title: named(daily), text, say: `${named(daily)}. ${text}`, english: true, rest: 3, place });
  }
  // The reading: from where the last session stopped, as far as the time goes.
  let left = shape.read;
  // Without a plan the sessions keep a reading of their own, from where the reader was.
  const chapters: Place[] = reading.plan || !s.from ? [...reading.chapters] : [{ book: s.from.book, chapter: s.from.chapter }];
  let at: Place = chapters[0];
  for (const chapter of chapters) {
    const from = s.from && s.from.book === chapter.book && s.from.chapter === chapter.chapter ? (s.from.verse ?? 1) : 1;
    const all = (await host.verses(chapter.book, chapter.chapter)).filter((v) => v.n >= from);
    const parts = breaths(all);
    for (const [i, b] of parts.entries()) {
      if (left <= 0) break;
      left -= long(b.text);
      at = { ...chapter, verse: b.from };
      const title = named(refAt({ ...chapter }));
      const last = i === parts.length - 1;
      beats.push({ kind: 'reading', title: `${title}:${b.from}${b.to > b.from ? `–${b.to}` : ''}`, text: b.text, say: i === 0 ? `${title}. ${b.text}` : undefined, english: true, rest: last ? 2 : 0.4, place: at, ends: last ? chapter : undefined, next: last ? (reading.plan ? null : after(chapter)) : { ...chapter, verse: b.to + 1 } });
    }
    if (left <= 0) break;
    const book = host.books.find((b) => b.id === chapter.book)!;
    // The time asked for is filled: when the day's part is short, it reads on.
    if (chapter === chapters.at(-1) && chapter.chapter < book.chapters) chapters.push({ book: book.id, chapter: chapter.chapter + 1 });
  }
  if (s.minutes === 20 && at && wanted(s, 'teach')) beats.push({ kind: 'teach', title: t('In your own words'), text: t('Say aloud what you just read, as if to a friend.'), english: false, rest: 60 });
  if (s.minutes === 20 && house?.rooms.length && wanted(s, 'house')) {
    for (const room of house.rooms) {
      const text = await wordsIn(room);
      beats.push({ kind: 'house', title: named(room.ref), text: '', say: '', english: true, rest: 3 + long(text) * 0.8, photo: { name: room.photo, x: room.x, y: room.y } });
      beats.push({ kind: 'house', title: named(room.ref), text, english: true, rest: 1, photo: { name: room.photo, x: room.x, y: room.y } });
    }
  } else if (wanted(s, 'memory')) {
    for (const p of due.slice(0, shape.verses)) {
      const text = await verse(p);
      if (!text) continue;
      const title = named(refAt(p));
      beats.push({ kind: 'memory', title, text: letters(text), say: `${t('Say it from memory')}. ${title}.`, english: true, rest: 3 + long(text), ask: p });
      beats.push({ kind: 'memory', title, text, english: true, rest: 3, answer: p });
    }
  }
  if (wanted(s, 'prayer')) {
    const asked = praying.slice(-shape.prayers).reverse();
    beats.push({ kind: 'prayer', title: t('Pray'), text: t('Thank God for one thing from yesterday.'), english: false, rest: shape.silence });
    if (asked.length) for (const p of asked) beats.push({ kind: 'prayer', title: t('Pray'), text: p, english: false, rest: shape.silence });
    else beats.push({ kind: 'prayer', title: t('Pray'), text: t('Name one person who needs God today.'), english: false, rest: shape.silence });
  }
  if (at) {
    // The day chooses among the chapter's own.
    const near = deedsFor(at);
    const deed = near[0];
    if (deed) beats.push({ kind: 'deed', title: t('One thing for today'), text: deed.what, english: true, rest: 5, deed, place: at });
  }
  return beats;
}
