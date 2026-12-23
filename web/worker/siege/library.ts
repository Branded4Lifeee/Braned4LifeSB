// How much of the library Siege may use for a person: the 66 books, those and
// the Apocrypha, or every old writing this Bible holds (232 books). Whatever
// is chosen, a book from outside the 66 always carries what kind of book it is.
import type { Book } from './tools';

export const LIBRARIES = ['bible', 'apocrypha', 'all'] as const;
export type Library = (typeof LIBRARIES)[number];
export const libraryOf = (v: unknown): Library => ((LIBRARIES as readonly unknown[]).includes(v) ? (v as Library) : 'bible');

const KINDS: Record<string, string> = {
  Apocrypha: 'Apocrypha: Scripture for Catholic or Orthodox Christians, not among the 66 books',
  Josephus: 'History by Josephus, a Jewish writer of the first century; not Scripture',
  'Apostolic Fathers': 'A letter or teaching from the early church; not Scripture',
  'Sayings & Gnostic': 'A later gospel or saying collection the churches did not receive; not Scripture',
  'Twelve Patriarchs': 'An old Jewish or Christian testament; not Scripture',
  'Sibylline Oracles': 'Old poems in the voice of a prophetess; not Scripture',
};
/** What a book outside the 66 is, in a few words; null for the 66. */
export function kindOf(b: Book): string | null {
  if (b.canon === 'protestant') return null;
  if (/^(1EN|JUB)$/.test(b.code)) return 'An old Jewish writing: Scripture only for Ethiopian Orthodox Christians';
  // Not every book of the section is in a Bible (4 Maccabees).
  if (b.section === 'Apocrypha') return b.canon === 'deutero' ? KINDS.Apocrypha : 'Apocrypha: old writing kept beside some Bibles, not among the 66 books';
  return KINDS[b.section] ?? 'An old writing from outside the Bible; not Scripture';
}

/** What Siege is told about the person's choice. */
export function libraryNote(library: Library, books: Book[]): string {
  if (library === 'bible') return 'The person keeps to the 66 books: do not use or cite any other book unless they ask about one by name.';
  if (library === 'apocrypha') return 'The person’s library is the 66 books and the Apocrypha: when the research holds a passage of it that speaks to the question, bring it in (search with scope "apocrypha" for it alone), and say which it is each time.';
  const codes = books.filter((b) => b.canon === 'other').map((b) => `${b.code}=${b.name}`).join(', ');
  return `The person’s library is every old writing here, not only the Bible: early church letters, Josephus, Enoch, later gospels. They chose this to hear from these books, so when the research holds one that speaks to the question, bring in one or two (search with scope "apocrypha" or "outside" for them alone) and say in the same sentence what kind of book it is and that it is not Scripture, unless a church holds it so. Build the answer itself on the Bible. Codes of these books: ${codes}.`;
}
