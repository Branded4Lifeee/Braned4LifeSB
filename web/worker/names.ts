// What each page of the app is called for search engines, and which pages they
// may show (worker/seo.ts). The names are the app's own.
import { DOORS, leaf, openDoor } from '../src/lib/doors';
import { PAGES } from '../src/lib/menu';

// Pages that hold only the reader's own things, or are made for one person or group.
const OWN = ['mine', 'settings', 'search', 'messages', 'journal', 'notebook', 'recap', 'shelf', 'studies', 'sermons', 'group', 'shared', 'today'];
export const kept = (view: string) => OWN.includes(view.split('/')[0]) || (view.startsWith('live/') && !leaf(view));

const UNDER: Record<string, string> = {
  library: '232 books: the Bible, the Apocrypha, and the older writings around them',
  about: 'Where the texts, notes and pictures come from, and their licences',
  privacy: 'What is kept, where, and how to delete it',
  terms: 'The terms for using the study Bible',
  explore: 'Every page of the study Bible, by subject',
  study: 'Tools for studying a passage',
  together: 'Read and pray with friends',
};

const NAMED: Record<string, string> = { live: 'Live together', devotional: 'Today’s devotional' };

/** The one address of a page: Explore's older addresses count as the door they open. */
export function addressOf(view: string): string {
  const [first, sub] = view.split('/');
  const door = first === 'explore' && sub ? openDoor(sub)?.door : null;
  return door ? `explore/${door.key}` : view;
}

/** A page's name and a line about it, from the app's own lists. */
export function about(view: string): { title: string; under: string } {
  const [first, sub] = view.split('/');
  const door = first === 'explore' && sub ? openDoor(sub)?.door : null;
  if (door) return { title: door.title, under: door.under };
  const own = leaf(view);
  if (own) return { title: own.title, under: UNDER[view] ?? own.under };
  const page = PAGES.find((p) => p.view === first);
  const general = leaf(first);
  return { title: page?.title ?? NAMED[first] ?? '', under: UNDER[first] ?? general?.under ?? '' };
}

/** Every page worth finding in a search, without the readers' own. */
export function openPages(): string[] {
  const views = [...PAGES.map((p) => p.view), ...DOORS.map((d) => `explore/${d.key}`)];
  return [...new Set(views)].filter((v) => v !== 'read' && !kept(v));
}
