// The books an answer used from outside the 66, with what kind of book each
// is, so nobody takes an old writing for Scripture (worker/siege/library.ts).
import type { Book } from '../../data';
import { msg } from '../../i18n/msg';
import { parseToken } from '../answer';

export function kindOfBook(b: Pick<Book, 'code' | 'section' | 'canons'>): string | null {
  if (b.section === 'Old Testament' || b.section === 'New Testament') return null;
  if (/^(1EN|JUB)$/.test(b.code)) return msg('An old Jewish writing. Only Ethiopian Orthodox Christians hold it as Scripture.');
  if (b.section === 'Apocrypha') return b.canons ? msg('Apocrypha: Scripture for Catholic or Orthodox Christians, not among the 66 books.') : msg('Apocrypha: kept beside some Bibles, not among the 66 books.');
  if (b.section === 'Josephus') return msg('History by Josephus, a Jewish writer of the first century. Not Scripture.');
  if (b.section === 'Apostolic Fathers') return msg('Written by the early church. Not Scripture.');
  if (b.section === 'Sayings & Gnostic') return msg('A later writing the churches did not receive. Not Scripture.');
  return msg('An old writing from outside the Bible. Not Scripture.');
}

export function fromOutside(refs: string[], byCode: Map<string, Book>): { kind: string; names: string[] }[] {
  const out = new Map<string, Set<string>>();
  for (const ref of refs) {
    const b = byCode.get(parseToken(ref)?.code ?? '');
    const kind = b && kindOfBook(b);
    if (!b || !kind) continue;
    if (!out.has(kind)) out.set(kind, new Set());
    out.get(kind)!.add(b.name);
  }
  return [...out].map(([kind, names]) => ({ kind, names: [...names] }));
}
