// Explore's six doors. Every page of the site stands behind one of them, in a
// short section. tests/doors.test.ts checks that no page is left out, and that
// no section grows past what fits on a screen or two.
import { msg } from './i18n/msg';
import { PAGES, type Page } from './menu';
import { MOMENT_PAGES, viewOf } from './moments/pages';
import { JOINED, ROOM_PAGES } from '../rooms/list';

export type DoorKey = 'study' | 'pray' | 'hard' | 'family' | 'church' | 'listen';

export interface Section {
  key: string;
  title: string;
  pages: string[];
}

export interface Door {
  key: DoorKey;
  title: string;
  under: string;
  /** Its engraving, by number. */
  art: string;
  /** How far to light it, for the darker ones. */
  lit?: number;
  /** Where to begin, for someone who has never been in. */
  first: string[];
  sections: Section[];
}

export const DOORS: Door[] = [
  {
    key: 'study',
    title: msg('Study'),
    under: msg('Every book, plans, words, maps and history'),
    art: '036',
    first: ['library', 'plans', 'guides'],
    sections: [
      { key: 'plans', title: msg('Books and plans'), pages: ['library', 'plans', 'paths', 'packs', 'life/first', 'guides', 'articles', 'shelf', 'studies', 'gallery', 'glance'] },
      { key: 'heart', title: msg('By heart'), pages: ['memory', 'heart/tracks', 'heart/drills', 'heart/twelve', 'heart/chapter', 'heart/meaning', 'heart/slips', 'heart/fade', 'heart/reciting', 'heart/myvoice', 'heart/helmet', 'daily/house'] },
      { key: 'words', title: msg('Words'), pages: ['dictionary', 'topics', 'discover/word', 'discover/names', 'page/untranslatable', 'page/families', 'page/puns', 'page/travel', 'discover/acrostics', 'learn', 'aramaic'] },
      { key: 'dig', title: msg('Dig deeper'), pages: ['kinds', 'connect', 'connections', 'quotes', 'page/thread', 'page/detective', 'page/witness', 'daily/around', 'daily/check', 'daily/teach', 'make/wall'] },
      { key: 'siege', title: msg('Let Siege help'), pages: ['daily/leadit', 'daily/visitprep', 'daily/mynotes', 'daily/asksermon', 'daily/hardnight', 'daily/seepicture', 'daily/seething', 'daily/writefor', 'daily/voicemsg', 'daily/handout'] },
      { key: 'compare', title: msg('Compare'), pages: ['compare', 'page/gospels', 'retold', 'page/chats', 'page/letters', 'page/canon', 'variants', 'page/claims', 'page/josephus', 'discover/lost', 'world/vault', 'world/descent'] },
      { key: 'places', title: msg('Places'), pages: ['maps', 'world/stand', 'world/road', 'world/ark', 'world/temples', 'world/battles', 'world/walk', 'world/found', 'sight/then', 'discover/city'] },
      { key: 'history', title: msg('History'), pages: ['timeline', 'charts', 'world/kings', 'world/tide', 'world/week', 'world/meanwhile', 'world/silent', 'world/prophecy', 'world/knew', 'discover/history'] },
      { key: 'then', title: msg('Life back then'), pages: ['world/day', 'world/kitchen', 'world/seasons', 'world/sky', 'discover/cost', 'listen/instruments'] },
    ],
  },
  {
    key: 'pray',
    title: msg('Pray'),
    under: msg('Morning, evening, and your own prayers'),
    art: '084',
    lit: 1.7,
    first: ['daily/begin', 'prayer', 'journal'],
    sections: [
      { key: 'day', title: msg('Every day'), pages: ['daily/begin', 'prayer', 'light', 'prayerbook', 'daily/deed', 'now/thanks', 'feasts', 'daily/onwatch'] },
      { key: 'mine', title: msg('Your prayers'), pages: ['journal', 'life/letters', 'life/answered', 'listen/pray', 'life/walkpray', 'life/fast', 'life/jericho'] },
      { key: 'slow', title: msg('Slow down'), pages: ['now/breathe', 'life/sabbath', 'life/swap', 'life/hand', 'life/mirror'] },
    ],
  },
  {
    key: 'hard',
    title: msg('Hard times'),
    under: msg('Staying clean, grief, fear, coming home'),
    art: '064',
    lit: 1.7,
    first: ['now/sos', 'sober/ride', 'guide'],
    sections: [
      { key: 'now', title: msg('Right now'), pages: ['now/sos', 'guide', 'now/night', 'listen/battle', 'now/burn', 'now/talk', 'now/rest', 'sober/calls', 'sober/sit', 'sober/pulse'] },
      { key: 'clean', title: msg('Staying clean'), pages: ['sober/ride', 'sober/partner', 'sober/slip', 'sober/meet', 'sober/log', 'sober/year', 'sober/miles', 'sober/strong', 'life/freedom', 'sober/loved', 'sober/chip'] },
      { key: 'ahead', title: msg('Before it comes'), pages: ['sober/hour', 'sober/payday', 'sober/places', 'sober/clear', 'sober/ninety', 'sober/lie'] },
      { key: 'loss', title: msg('Grief'), pages: ['life/grief', 'riders/remembered'] },
      { key: 'back', title: msg('Coming home'), pages: ['giveout/countdown', 'giveout/court', 'giveout/papers', 'giveout/job', 'giveout/opendoors', 'giveout/lift', 'giveout/firstpay', 'giveout/mailkept', 'giveout/firstweek', 'giveout/bymail', 'giveout/porch', 'giveout/jubilee'] },
      { key: 'home', title: msg('Starting over'), pages: ['giveout/homeagain', 'life/money', 'sober/scar', 'sober/stone'] },
    ],
  },
  {
    key: 'family',
    title: msg('Family'),
    under: msg('Bedtime, kids, marriage, easier reading'),
    art: '059',
    first: ['stories', 'dads/shelf', 'home/altar'],
    sections: [
      { key: 'night', title: msg('Bedtime'), pages: ['dads/shelf', 'home/tonight', 'listen/theater', 'dads/blessing', 'dads/away', 'dads/homes', 'home/voice'] },
      { key: 'kids', title: msg('Kids'), pages: ['stories', 'dads/firstbible', 'dads/truck', 'dads/builds', 'dads/jar', 'home/draw', 'discover/coloring', 'dads/growing', 'home/school', 'home/youth'] },
      { key: 'home', title: msg('At home'), pages: ['home/altar', 'life/marriage', 'dads/both', 'home/doors'] },
      { key: 'easy', title: msg('Easier reading'), pages: ['easy/onebutton', 'easy/pictures', 'easy/plain', 'easy/setup', 'easy/booklets'] },
      { key: 'tongues', title: msg('Two languages'), pages: ['tongues/leer', 'tongues/english', 'tongues/bridge', 'tongues/readjohn'] },
    ],
  },
  {
    key: 'church',
    title: msg('Church and road'),
    under: msg('Your church, your ride, things to give away'),
    art: '092',
    lit: 1.2,
    first: ['riders/findchurch', 'riders/rideday', 'parish/weekstudy'],
    sections: [
      { key: 'road', title: msg('On the road'), pages: ['riders/rideday', 'riders/gothome', 'riders/needhand', 'riders/near', 'riders/chain', 'riders/adopt', 'riders/sister', 'riders/marks', 'giveout/captain', 'giveout/bikes'] },
      { key: 'ride', title: msg('While you ride'), pages: ['riders/pack', 'riders/wayweather', 'riders/ridelog', 'riders/riderdown', 'riders/enginepsalm', 'riders/leftcard', 'riders/stones', 'riders/roadbible'] },
      { key: 'church', title: msg('Church'), pages: ['riders/findchurch', 'parish/weekstudy', 'parish/monday', 'parish/screens', 'church', 'sermons', 'live/sermon', 'parish/visitor', 'parish/serving', 'parish/prayerdesk', 'parish/homebound', 'parish/services'] },
      { key: 'group', title: msg('Your group'), pages: ['giveout/startgroup', 'home/kit', 'live/voices', 'parish/mentor', 'parish/beforementor', 'parish/fiveparts', 'parish/baptism', 'parish/breakfast', 'parish/womenstable', 'parish/carry', 'parish/secretgood'] },
      { key: 'gather', title: msg('At a gathering'), pages: ['parish/rally', 'parish/bikeday', 'parish/chords', 'parish/altarcard', 'parish/campnight', 'parish/bigscreen', 'parish/wristcards', 'parish/quizmaker', 'parish/ownrally', 'parish/chaplains', 'parish/goal', 'parish/roar'] },
      { key: 'give', title: msg('Hand it out'), pages: ['giveout/prints', 'giveout/flyer', 'giveout/streetcards', 'giveout/shelter', 'home/street', 'home/card', 'discover/stickers', 'make/tap', 'make/print'] },
      { key: 'wear', title: msg('Wear it'), pages: ['wear/shirt', 'wear/stickers', 'wear/coin', 'wear/crew', 'wear/story', 'wear/ink'] },
      { key: 'back', title: msg('Give back'), pages: ['giveback/openbooks', 'giveback/sendbible', 'giveback/lendvoice', 'giveback/inside', 'giveback/seen', 'giveback/nexttongue'] },
    ],
  },
  {
    key: 'listen',
    title: msg('Listen and play'),
    under: msg('The radio, quiet, films and games'),
    art: '063',
    first: ['radio', 'games', 'listen/sleep'],
    sections: [
      { key: 'radio', title: msg('Radio'), pages: ['radio', 'onair/missed', 'onair/whatwas', 'onair/dedicate', 'onair/prayerline', 'onair/roadstories', 'onair/sendsong', 'onair/golive'] },
      { key: 'quiet', title: msg('Quiet'), pages: ['listen/sleep', 'listen/whisper', 'listen/beats', 'sight/psalms'] },
      { key: 'go', title: msg('On the move'), pages: ['listen/drop', 'listen/commute', 'listen/workout', 'listen/minute'] },
      { key: 'aloud', title: msg('Say and sing'), pages: ['listen/echo', 'listen/hymns', 'listen/original'] },
      { key: 'live', title: msg('Live the story'), pages: ['world/manna', 'world/thecall', 'world/smallvoice', 'world/lifesize', 'world/realspeed', 'world/daybreak', 'world/nobible', 'world/inhand', 'world/livingfire', 'world/followvoice', 'world/campfire'] },
      { key: 'watch', title: msg('To watch'), pages: ['sight/whothen', 'games', 'sight/films', 'sight/scenes', 'sight/paintings', 'listen/clip', 'page/look', 'discover/iphone'] },
    ],
  },
];

/** Pages that are not behind a door: the tabs, and what the You tab holds. */
export const OUTSIDE = ['read', 'today', 'explore', 'study', 'search', 'together', 'mine', 'settings', 'notebook', 'recap', 'about', 'privacy', 'terms', 'easy/gone', 'easy/lock', 'easy/safe', 'easy/bells', 'easy/offline'];

export interface Leaf {
  view: string;
  title: string;
  under: string;
  icon: string;
}

const MORE: Record<string, string> = {
  library: msg('All 232, by tradition and age'),
  games: msg('Daily puzzle, sword drill, cards and the scribe’s desk'),
  stories: msg('Seven picture books'),
  guides: msg('Who wrote each book, and what to look for'),
  compare: msg('One story as different books tell it'),
  retold: msg('Stories told twice, or retold by Josephus'),
  quotes: msg('Where the New Testament uses the old words'),
  variants: msg('What the oldest manuscripts leave out'),
  dictionary: msg('People, places and words'),
  topics: msg('Every verse on a subject'),
  articles: msg('Study Bible articles to read'),
  kinds: msg('Parables, miracles, prayers and promises'),
  connect: msg('Follow how one verse leads to another'),
  packs: msg('A plan, a theme and verses to learn, in one tap'),
  plans: msg('A little each day, with no dates to fall behind'),
  paths: msg('Guided studies, a step at a time'),
  memory: msg('Keep verses in your memory'),
  learn: msg('The letters, then the words you will meet most'),
  aramaic: msg('The words Jesus spoke, and to hear them'),
  maps: msg('Every place, and the atlas in motion'),
  timeline: msg('Every book in the order it was written'),
  charts: msg('Kings, judges, journeys, family lines and more'),
  connections: msg('All the links between verses, at once'),
  glance: msg('Every chapter as a square, lit when read'),
  prayer: msg('Psalms, readings and the prayer book'),
  prayerbook: msg('The prayers of the church, for every day'),
  light: msg('A morning and an evening reading made of verses'),
  feasts: msg('Church and Jewish feasts, with readings'),
  guide: msg('Verses for what you are going through'),
  radio: msg('Stations for worship, gospel, hymns and more'),
  journal: msg('What you asked for, and what came of it'),
  shelf: msg('The books you have opened'),
  studies: msg('The ones you wrote or saved'),
  gallery: msg('Studies other people have shared'),
  church: msg('The order of service, on one screen'),
  sermons: msg('Write down what you heard'),
};

// A line icon for each page that has none of its own (24 by 24, strokes).
const ICON: Record<string, string> = {
  guides: 'M4 5h7a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4z M20 5h-7 M20 5v12h-7',
  compare: 'M4 5h6v14H4z M14 5h6v14h-6z',
  retold: 'M4 12a8 8 0 0 1 14-5.3 M20 4v4h-4 M20 12a8 8 0 0 1-14 5.3 M4 20v-4h4',
  quotes: 'M7 7h4v4c0 3-1.5 5-4 6 M15 7h4v4c0 3-1.5 5-4 6',
  variants: 'M6 4h9l4 4v12H6z M9 12h7 M9 16h4 M15 4v4h4',
  dictionary: 'M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z M5 18a2 2 0 0 1 2-2h12 M9 8h6',
  topics: 'M4 7h16 M4 12h16 M4 17h10',
  articles: 'M5 4h14v16H5z M8 8h8 M8 12h8 M8 16h5',
  kinds: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z',
  connect: 'M6 6a2 2 0 1 0 0 .1 M18 18a2 2 0 1 0 0 .1 M18 6a2 2 0 1 0 0 .1 M7.5 7.5l9 9 M8 6h8',
  packs: 'M4 8l8-4 8 4-8 4z M4 12l8 4 8-4 M4 16l8 4 8-4',
  plans: 'M5 5h14v15H5z M5 9h14 M9 3v4 M15 3v4 M8 13h3 M8 16h6',
  paths: 'M5 19c4 0 3-6 7-6s3-6 7-6 M5 19a1.5 1.5 0 1 0 0 .1 M19 7a1.5 1.5 0 1 0 0 .1',
  memory: 'M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z',
  learn: 'M3 9l9-5 9 5-9 5z M7 11v5c3 2 7 2 10 0v-5',
  aramaic: 'M4 6h16 M4 12h10 M4 18h16 M18 9l2 3-2 3',
  maps: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z M9 4v14 M15 6v14',
  timeline: 'M4 12h16 M7 8v8 M12 6v12 M17 9v6',
  charts: 'M12 4v4 M12 8l-6 5 M12 8l6 5 M6 13v4 M18 13v4 M4 17h4 M16 17h4',
  connections: 'M3 18c3-10 15-10 18 0 M7 18c2-5 8-5 10 0',
  glance: 'M4 4h4v4H4z M10 4h4v4h-4z M16 4h4v4h-4z M4 10h4v4H4z M10 10h4v4h-4z M4 16h4v4H4z',
  prayer: 'M12 3v6 M9 6h6 M6 21V11l6-3 6 3v10',
  prayerbook: 'M6 3h11a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M11 7v6 M9 9h4',
  light: 'M12 3v3 M12 18v3 M3 12h3 M18 12h3 M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  feasts: 'M5 5h14v15H5z M5 9h14 M12 12l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z',
  guide: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M8.5 14.5c1.8 2 5.2 2 7 0 M9 10h.01 M15 10h.01',
  radio: 'M4 9h16v11H4z M7 9l10-5 M15 14a2 2 0 1 0 0 .1 M7 13h4 M7 16h4',
  library: 'M5 4h4v16H5z M10 4h4v16h-4z M15 5l4-1 3 15-4 1z',
  games: 'M4 4h16v16H4z M8.5 8.5h.1 M15.5 8.5h.1 M12 12h.1 M8.5 15.5h.1 M15.5 15.5h.1',
  stories: 'M4 5h7a1 1 0 0 1 1 1 1 1 0 0 1 1-1h7v13h-7a1 1 0 0 0-1 1 1 1 0 0 0-1-1H4z M12 6v12',
  journal: 'M6 3h12v18H6z M9 8h6 M9 12h6 M9 16h3',
  shelf: 'M4 20h16 M6 5h3v15 M6 5v15 M11 8h3v12 M11 8v12 M16 6l3 1-1 13',
  studies: 'M5 4h10l4 4v12H5z M8 12h8 M8 16h5',
  gallery: 'M8 11a3 3 0 1 0 0-.1 M16 11a3 3 0 1 0 0-.1 M3 20c0-4 10-4 10 0 M13 17c2-2 8-1 8 3',
  church: 'M12 3v5 M10 5h4 M5 21V12l7-4 7 4v9z M10 21v-5h4v5',
  sermons: 'M5 4h14v12H5z M12 16v5 M8 21h8 M8 8h8 M8 12h5',
};

const leaves = new Map<string, Leaf>();
for (const p of PAGES) if (MORE[p.view]) leaves.set(p.view, { view: p.view, title: p.title, under: MORE[p.view], icon: ICON[p.view] ?? '' });
for (const p of MOMENT_PAGES) leaves.set(viewOf(p), { view: viewOf(p), title: p.title, under: p.under, icon: p.icon });
for (const p of ROOM_PAGES) leaves.set(`${p.wing}/${p.key}`, { view: `${p.wing}/${p.key}`, title: p.title, under: p.under, icon: p.icon });
leaves.set('live/sermon', { view: 'live/sermon', title: msg('Sermon pages'), under: msg('Record it, and it becomes a page to share'), icon: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z M6 11a6 6 0 0 0 12 0 M12 17v4 M8 21h8' });
leaves.set('live/voices', { view: 'live/voices', title: msg('Voices on the verse'), under: msg('Your group’s own voices, beside the words'), icon: 'M4 5h16v11h-8l-5 4v-4H4z M8 9v3 M11 8v5 M14 9v3 M17 10v1' });

/** What stands on a section's cards: pages that were joined share one. */
export function cardsOf(section: Section): Leaf[] {
  const out: Leaf[] = [];
  for (const view of section.pages) {
    const j = JOINED.find((x) => x.keys.includes(view.split('/')[1]));
    if (j && view.split('/')[1] !== j.keys[0]) continue;
    const own = leaves.get(view);
    if (own) out.push(j ? { ...own, title: j.title, under: j.under } : own);
  }
  return out;
}

export const leaf = (view: string): Leaf | undefined => leaves.get(view);
export type { Page };

const WHERE = new Map<string, [Door, Section]>();
for (const d of DOORS) for (const s of d.sections) for (const p of s.pages) WHERE.set(p, [d, s]);

/** The door and section a page stands in. */
export const whereIs = (view: string) => WHERE.get(view);

const OLD: Record<string, string> = { learn: 'learn', see: 'maps' };

/** "hard" or "hard.clean", as the address has it. */
export function openDoor(key: string | null): { door: Door; section: Section } | null {
  if (!key) return null;
  const [d, s] = key.split('.');
  const door = DOORS.find((x) => x.key === d);
  if (!door) {
    // An older address, by the room it used to be: "sober", "now", "learn".
    const old = OLD[key] ?? [...WHERE.keys()].find((v) => v.startsWith(`${key}/`));
    const at = old ? WHERE.get(old) : null;
    return at ? { door: at[0], section: at[1] } : null;
  }
  return door ? { door, section: door.sections.find((x) => x.key === s) ?? door.sections[0] } : null;
}
