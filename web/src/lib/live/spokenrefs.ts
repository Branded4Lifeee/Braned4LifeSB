// Finds the Bible in what a preacher says: "First Corinthians chapter thirteen,
// verse four", and a verse read aloud. The listener then gets the real words of
// a Bible in their language, not a computer's translation of them.
import type { Book } from '../data';
import type { Place } from '../settings.svelte';

const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };

/** "one hundred and nineteen" becomes "119"; "eight twenty eight" becomes "8 28". */
export function digits(text: string): string {
  const words = text.split(/(?<=\s)|(?=\s)|(?=[,.;:!?])|-/);
  const out: string[] = [];
  let n: number | null = null;
  let room = 0;
  let gap = '';
  const end = () => {
    if (n !== null) out.push(String(n));
    if (gap) out.push(gap);
    n = null;
    gap = '';
  };
  for (const w of words) {
    const low = w.toLowerCase();
    if (/^\s+$/.test(w)) {
      if (n === null) out.push(w);
      else gap += w;
      continue;
    }
    const one = ONES.indexOf(low);
    const ten = TENS[low];
    if (n !== null && low === 'hundred' && n < 10) [n, room, gap] = [n * 100, 100, ''];
    else if (n !== null && low === 'and' && room === 100) gap = ' ';
    else if (ten && n !== null && room === 100) [n, room, gap] = [n + ten, 10, ''];
    else if (one > 0 && n !== null && one < room) [n, room, gap] = [n + one, 0, ''];
    else if (ten || one > 0) {
      end();
      [n, room] = [ten ?? one, ten ? 10 : 0];
    } else {
      end();
      out.push(w);
    }
  }
  end();
  return out.join('');
}

const NTH: Record<string, string> = { '1': '(?:1|1st|first|one)', '2': '(?:2|2nd|second|two)', '3': '(?:3|3rd|third|three)' };
const ALSO: Record<string, string> = { Psalms: 'psalms?', Revelation: 'revelations?', 'Song of Solomon': 'song of (?:solomon|songs)', 'Song of Songs': 'song of (?:solomon|songs)', Proverbs: 'proverbs?', Acts: '(?:the )?acts' };

/** Places named aloud, in order. [last] is the chapter being read, for "verse nine" alone. */
export function named(text: string, books: Book[], last: Place | null = null): Place[] {
  const plain = digits(text);
  const found: { at: number; place: Place }[] = [];
  const taken: [number, number][] = [];
  for (const b of books) {
    if (b.id > 66 && found.length > 8) break;
    const m = /^([123]) (.+)$/.exec(b.name);
    const name = m ? `${NTH[m[1]]}\\s+${m[2]}` : (ALSO[b.name] ?? b.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    // "Mark 5" is a place and "mark five" is not, but the ears write names with capitals.
    const find = new RegExp(`(?<![A-Za-z])(${name}),?\\s+(?:chapter\\s+)?(\\d{1,3})(?:(?:\\s*[:.,]?\\s*(?:and\\s+)?(?:verses?|vs?\\.?)?\\s*)(\\d{1,3}))?(?!\\d)`, 'gi');
    for (const x of plain.matchAll(find)) {
      const word = x[1].replace(/^(?:the|first|second|third|one|two|three|1st|2nd|3rd|[123])\s+/i, '');
      if (!/^[A-Z]/.test(word) && !/^song/i.test(word)) continue;
      // "1 John 4" also holds "John 4".
      if (!m && /(?:1|1st|first|one|2|2nd|second|two|3|3rd|third|three)\s+$/i.test(plain.slice(0, x.index)) && books.some((o) => /^[123] /.test(o.name) && o.name.slice(2) === b.name)) continue;
      let chapter = Number(x[2]);
      let verse = x[3] ? Number(x[3]) : undefined;
      // "Jude 4": a book of one chapter.
      if (b.chapters === 1 && !verse) [chapter, verse] = [1, chapter];
      if (chapter < 1 || chapter > b.chapters) continue;
      found.push({ at: x.index, place: { book: b.id, chapter, verse } });
      taken.push([x.index, x.index + x[0].length]);
    }
  }
  found.sort((a, b) => a.at - b.at);
  for (const x of plain.matchAll(/(?<![A-Za-z])verses?\s+(\d{1,3})(?!\d)/gi)) {
    if (taken.some(([a, b]) => x.index >= a && x.index < b)) continue;
    const near = [...found].reverse().find((f) => f.at < x.index)?.place ?? last;
    if (near) found.push({ at: x.index, place: { book: near.book, chapter: near.chapter, verse: Number(x[1]) } });
  }
  return found.sort((a, b) => a.at - b.at).map((f) => f.place);
}

const wordsOf = (s: string) => s.toLowerCase().replace(/[’']/g, '').match(/[a-z]+/g) ?? [];
const pairs = (w: string[]) => w.slice(1).map((x, i) => `${w[i]} ${x}`);

/** The verse someone is reading aloud in [said], if it is one of these; each verse may be given in several English Bibles. */
export function readAloud(said: string, verses: { n: number; texts: string[] }[]): number | null {
  const mine = pairs(wordsOf(said));
  if (mine.length < 4) return null;
  let best = { n: 0, part: 0 };
  for (const v of verses)
    for (const text of v.texts) {
      const theirs = new Set(pairs(wordsOf(text)));
      const part = mine.filter((p) => theirs.has(p)).length / mine.length;
      if (part > best.part) best = { n: v.n, part };
    }
  return best.part >= 0.55 ? best.n : null;
}

export const sentencesOf = (text: string) => text.match(/[^.!?]+[.!?]*["”’)]*\s*/g)?.map((s) => s.trim()).filter(Boolean) ?? [];
