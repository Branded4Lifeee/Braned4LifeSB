// When a book has just been finished, and how many days it took.
import type { Book } from '../data';

/** Every chapter of [book] is in [read] (keys "book.chapter"). */
export function bookDone(read: Map<string, number>, book: Pick<Book, 'id' | 'chapters'>): boolean {
  for (let c = 1; c <= book.chapters; c++) if (!read.has(`${book.id}.${c}`)) return false;
  return true;
}

/** Days from the first chapter read to the last, both counted. */
export function bookDays(read: Map<string, number>, book: Pick<Book, 'id' | 'chapters'>): number {
  const at: number[] = [];
  for (let c = 1; c <= book.chapters; c++) {
    const when = read.get(`${book.id}.${c}`);
    if (when) at.push(new Date(when).setHours(12, 0, 0, 0));
  }
  return at.length ? Math.round((Math.max(...at) - Math.min(...at)) / 86_400_000) + 1 : 0;
}
