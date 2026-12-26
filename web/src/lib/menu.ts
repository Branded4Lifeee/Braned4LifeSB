// Every page the site has, for the jump-to-anything menu (Command.svelte): its
// name, the part of the site it belongs to, and a few other words people may
// type for it. The names are the pages' own titles, so they are translated.
import { msg } from './i18n/msg';
import { MOMENT_PAGES, viewOf } from './moments/pages';
import { ROOM_PAGES } from '../rooms/list';

export type Part = 'bible' | 'study' | 'library' | 'together' | 'you';

export const PARTS: Record<Part, string> = {
  bible: msg('Bible'),
  study: msg('Study'),
  library: msg('Library'),
  together: msg('Together'),
  you: msg('You'),
};

export interface Page {
  view: string;
  title: string;
  part: Part;
  /** Other words for it, in English; the translated title is searched too. */
  also?: string;
}

export const PAGES: Page[] = [
  { view: 'read', title: msg('Bible'), part: 'bible', also: 'read chapter text' },
  { view: 'today', title: msg('Today'), part: 'bible', also: 'home start verse of the day' },
  { view: 'plans', title: msg('Reading plans'), part: 'bible', also: 'schedule year' },
  { view: 'paths', title: msg('Study paths'), part: 'bible', also: 'course lessons' },
  { view: 'memory', title: msg('Learn by heart'), part: 'bible', also: 'memorize memory verses' },
  { view: 'light', title: msg('Daily Light'), part: 'bible', also: 'devotional morning evening' },
  { view: 'feasts', title: msg('Feasts and seasons'), part: 'bible', also: 'calendar holidays easter passover' },
  { view: 'guide', title: msg('How are you?'), part: 'bible', also: 'feelings anxious sad help' },
  { view: 'prayer', title: msg('Daily prayer'), part: 'bible', also: 'pray office' },
  { view: 'prayerbook', title: msg('Prayer book'), part: 'bible', also: 'pray prayers' },
  { view: 'journal', title: msg('Prayer journal'), part: 'bible', also: 'pray requests answered' },
  { view: 'radio', title: msg('Christian radio'), part: 'bible', also: 'music worship stations' },
  { view: 'explore', title: msg('Explore'), part: 'study', also: 'browse discover' },
  { view: 'games', title: msg('Games'), part: 'study', also: 'play puzzle daily drill cards engraving scribe aramaic coins shop themes looks fun' },
  { view: 'study', title: msg('Study'), part: 'study' },
  { view: 'search', title: msg('Search'), part: 'study', also: 'find words' },
  { view: 'guides', title: msg('Book guides'), part: 'study', also: 'introduction author' },
  { view: 'topics', title: msg('Topics'), part: 'study', also: 'themes subjects' },
  { view: 'dictionary', title: msg('Dictionary'), part: 'study', also: 'words meaning' },
  { view: 'articles', title: msg('Themes and people'), part: 'study', also: 'characters encyclopedia' },
  { view: 'learn', title: msg('Learn Hebrew and Greek'), part: 'study', also: 'original language alphabet' },
  { view: 'aramaic', title: msg('Aramaic'), part: 'study', also: 'syriac peshitta' },
  { view: 'kinds', title: msg('Browse by kind'), part: 'study', also: 'genre parables psalms' },
  { view: 'compare', title: msg('Side by side'), part: 'study', also: 'parallel gospels' },
  { view: 'retold', title: msg('Told again'), part: 'study', also: 'josephus retold' },
  { view: 'variants', title: msg('Where the copies differ'), part: 'study', also: 'manuscripts textual' },
  { view: 'quotes', title: msg('The Old Testament in the New'), part: 'study', also: 'quotations' },
  { view: 'connect', title: msg('Connections'), part: 'study', also: 'cross references links' },
  { view: 'connections', title: msg('Every connection'), part: 'study', also: 'cross references arcs' },
  { view: 'maps', title: msg('Maps'), part: 'study', also: 'places geography journeys exodus abraham paul travels animated' },
  { view: 'timeline', title: msg('Timeline'), part: 'study', also: 'dates history' },
  { view: 'charts', title: msg('Charts and family trees'), part: 'study', also: 'genealogy' },
  { view: 'glance', title: msg('Your Bible at a glance'), part: 'study', also: 'overview' },
  { view: 'packs', title: msg('Study packs'), part: 'study', also: 'bundles' },
  { view: 'library', title: msg('Library'), part: 'library', also: 'books' },
  { view: 'shelf', title: msg('Your bookshelf'), part: 'library', also: 'progress read' },
  { view: 'stories', title: msg('Story books'), part: 'library', also: 'children pictures' },
  { view: 'together', title: msg('Together'), part: 'together', also: 'friends group share room' },
  { view: 'mine', title: msg('You'), part: 'you', also: 'notes highlights bookmarks' },
  { view: 'settings', title: msg('Settings'), part: 'you', also: 'account preferences options sync text size letters bigger language dark light look' },
  { view: 'studies', title: msg('Your studies'), part: 'you' },
  { view: 'gallery', title: msg('Public studies'), part: 'together', also: 'gallery community shared studies follow' },
  { view: 'sermons', title: msg('Sermon notes'), part: 'you', also: 'preach' },
  { view: 'church', title: msg('Church mode'), part: 'you', also: 'order of service projector worship songs' },
  { view: 'notebook', title: msg('Your notes as a book'), part: 'you', also: 'print export' },
  { view: 'recap', title: msg('Your year'), part: 'you', also: 'stats summary' },
  { view: 'about', title: msg('Sources and credits'), part: 'you', also: 'about licenses' },
  { view: 'privacy', title: msg('Privacy'), part: 'you' },
  { view: 'terms', title: msg('Terms of use'), part: 'you' },
  ...MOMENT_PAGES.map((p): Page => ({ view: viewOf(p), title: p.title, part: p.key === 'iphone' ? 'you' : p.room === 'now' ? 'bible' : 'study', also: p.also })),
  ...ROOM_PAGES.map((p): Page => ({ view: `${p.wing}/${p.key}`, title: p.title, part: 'study', also: p.also })),
];

/** Lower case, without accents, so "génesis" finds "Genesis". */
export const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();

/**
 * How well a name fits what was typed: 0 is not at all. The start of the name
 * beats the start of a word, which beats anywhere inside, which beats the
 * letters in order with others between.
 */
export function fit(name: string, typed: string): number {
  const n = plain(name);
  const q = plain(typed).trim();
  if (!q) return 0;
  if (n === q) return 10;
  if (n.startsWith(q)) return 8;
  if (new RegExp(`(^|[\\s\\-/(])${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(n)) return 6;
  if (n.includes(q)) return 4;
  let i = 0;
  for (const c of n) if (c === q[i]) i++;
  return i === q.length && q.length >= 3 ? 1 : 0;
}
