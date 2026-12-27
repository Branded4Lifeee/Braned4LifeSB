// The rooms inside the app: this page is assets/rooms/index.html, with a small
// file for each room beside it (scripts/rooms.mjs), shown by lib/rooms/rooms_page.dart, which answers through `B4L`.
import { mount } from 'svelte';
import Rooms from './Rooms.svelte';
import { artPath, flush, setHost, type BookName, type Given, type Host, type Place, type Story } from './host';
import { setWords } from 'virtual:room-words';
import { themeOf, type ThemeName } from '../lib/themes';
import type { Recipe } from '../lib/page/look';

interface From {
  page: string;
  lang: string;
  state: string | null;
  books: BookName[];
  country: string | null;
  kids: boolean;
  /** What came after # in the link that opened the room. */
  link?: string | null;
  resting: number;
  help?: Record<string, string[]>;
  theme: ThemeName;
  own: Recipe | null;
  /** Which of easier reading, calm motion, bigger text and strong contrast are on. */
  access: ('easy' | 'calm' | 'big' | 'contrast')[];
  /** The bigger letters the phone itself is set to, 1 for none. */
  scale: number;
  given: (Omit<Given, 'picture'> & { picture?: { type: string; data: string } }) | null;
}
declare global {
  interface Window {
    b4lRooms(from: From): void;
    b4lInside(): boolean;
    b4lAnswer(id: number, value: unknown): void;
    b4lFlush(): void;
  }
}
const send = (what: string, value: unknown, id: number | null) => (window as unknown as { B4L?: { postMessage(text: string): void } }).B4L?.postMessage(JSON.stringify({ what, value, id }));
const tell = (what: string, value: unknown = null) => send(what, value, null);
const waiting = new Map<number, (value: any) => void>();
let asks = 0;
/** Asks the app for something, and waits for what it says. */
const ask = <T>(what: string, value: unknown = null) => new Promise<T>((give) => {
  waiting.set(++asks, give);
  send(what, value, asks);
});
const packed = (file: Blob) => new Promise<{ type: string; data: string }>((give, fail) => {
  const reader = new FileReader();
  reader.onload = () => give({ type: file.type, data: String(reader.result).split(',')[1] ?? '' });
  reader.onerror = () => fail(reader.error);
  reader.readAsDataURL(file);
});
const unpacked = (got: { type: string; data: string } | null) => (got ? new Blob([Uint8Array.from(atob(got.data), (x) => x.charCodeAt(0))], { type: got.type }) : null);

let begun = false;
window.b4lRooms = (from) => {
  if (begun) return;
  begun = true;
  const root = document.documentElement;
  root.lang = from.lang;
  const words = setWords(from.lang).catch(() => {});
  for (const [k, v] of Object.entries(themeOf(from.theme, from.own))) if (typeof v === 'string' && k !== 'label') root.style.setProperty(`--${k === 'headingFont' ? 'heading-font' : k}`, v);
  root.style.colorScheme = themeOf(from.theme, from.own).dark ? 'dark' : 'light';
  for (const k of from.access) root.dataset[k] = '1';
  if (from.scale > 1) root.style.fontSize = `${Math.min(1.6, from.scale) * (from.access.includes('big') ? 118 : 100)}%`;
  const host: Host = {
    app: true,
    calm: from.access.includes('calm') || matchMedia('(prefers-reduced-motion: reduce)').matches,
    kids: from.kids,
    link: from.link ?? null,
    country: from.country,
    books: from.books,
    verses: (book, chapter, lang) => ask('verses', { book, chapter, lang: lang ?? 'en' }),
    open: (place) => tell('open', place),
    visit: (view) => tell('visit', view),
    state: from.state,
    save: (state) => tell('save', state),
    async keep(name, file) {
      if (!(await ask<boolean>('keep', { name, ...(await packed(file)) }))) throw new Error('Not kept');
    },
    kept: async (name) => unpacked(await ask('kept', name)),
    drop: (name) => ask('drop', name),
    keptNames: async () => (await ask<string[] | null>('keptNames')) ?? [],
    gone: async () => (await ask<Awaited<ReturnType<Host['gone']>> | null>('gone')) ?? [],
    bringBack: async (id) => (await ask('bringBack', id ?? '')) === true,
    unlock: (title) => ask('unlock', title),
    daily: (to) => ask('daily', to === undefined ? null : { to }),
    takes: async () => (await ask<Awaited<ReturnType<Host['takes']>> | null>('takes')) ?? [],
    take: (id) => ask('take', id),
    art: (n, large) => `../${artPath(n, large)}`,
    storyArt: (id) => `../stories/story-${id}.webp`,
    stories: () => ask<Story[]>('stories'),
    answered: () => ask('answered'),
    share: async (text) => (tell('share', text), false),
    shareFile: async (file, name) => tell('shareFile', { name, ...(await packed(file)) }),
    ease: (change) => ask('ease', change ?? {}),
    say: (text, lang, rate) => ask('say', { text, lang: lang ?? 'en', rate: rate ?? 1 }),
    hush: () => tell('hush'),
    here: () => ask('here'),
    steps: () => ask('steps'),
    apps: () => ask('apps'),
    launch: (id) => tell('launch', id),
    remind: (key, at, title, words, every) => ask('remind', { key, at, title, words, every: every ?? 0 }),
    porch: async (on, name, add) => (await ask<boolean | null>('porch', { on, name, add })) === true,
    callButton: async (name, phone, add) => (await ask<boolean | null>('callButton', { name, phone, add })) === true,
    nearby: async (places, say, kind) => (await ask<boolean | null>('nearby', { places, ...say, kind })) === true,
    async api(method, path, body) {
      const file = body instanceof Blob ? await packed(body) : null;
      return ask('api', { method, path, body: file || body === undefined ? null : JSON.stringify(body), file });
    },
    async sight(name) {
      const file = unpacked(await ask('sight', name));
      return file && URL.createObjectURL(file);
    },
    fetchFile: async (path) => unpacked(await ask('file', path)),
    sabbath: (until) => tell('sabbath', until),
    resting: from.resting,
    taken: async (until) => (await ask<number | null>('taken', { until: until ?? null })) ?? 0,
    chapters: async () => (await ask<number | null>('chapters')) ?? 0,
    help: from.help,
    given: from.given && { ...from.given, picture: unpacked(from.given.picture ?? null) ?? undefined },
    verse: () => ask('verse'),
    reading: () => ask('reading'),
    read: (place) => ask('read', place),
    due: () => ask('due'),
    learning: async () => (await ask<Place[] | null>('learning')) ?? [],
    ride: async (what, place) => (await ask<boolean | null>('ride', { what, place })) === true,
    practised: (place, knew) => ask('practised', { ...place, knew }),
    learn: (places) => ask('learn', places),
    praying: () => ask('praying'),
    streak: () => ask('streak'),
    remember: (title, cards) => ask('remember', { title, cards }),
    photo: async (where) => unpacked(await ask('photo', where)),
    awake: (on) => tell('awake', on),
    marks: (book) => ask('marks', book),
    asset: async (name) => unpacked(await ask('asset', name)),
    sermons: async () => (await ask<Awaited<ReturnType<Host['sermons']>> | null>('sermons')) ?? [],
    recorded: async (words) => unpacked(await ask('recorded', words)),
    engravings: () => ask('engravings'),
    links: (place) => ask('links', place),
    original: async (place) => (await ask<Awaited<ReturnType<Host['original']>> | null>('original', place)) ?? [],
    names: (like) => ask('names', like),
    walls: () => ask('walls'),
    saveWall: (wall) => ask('saveWall', wall),
    dropWall: (id) => ask('dropWall', id),
    tag: async (url) => (await ask<Awaited<ReturnType<Host['tag']>> | null>('tag', url)) ?? 'failed',
    tagStop: () => tell('tagStop'),
    site: 'https://branded4life.net/StudyBible/',
  };
  void words.then(() => setHost(host, from.lang)).then(() => mount(Rooms, { target: document.body, props: { page: from.page, back: () => tell('close') } }));
};
/** Closes whatever covers the room; false when nothing does. */
window.b4lInside = () => {
  const shut = [...document.querySelectorAll<HTMLElement>('.full .shut')].pop();
  shut?.click();
  return !!shut;
};
window.b4lAnswer = (id, value) => {
  waiting.get(id)?.(value);
  waiting.delete(id);
};
window.b4lFlush = flush;
tell('ready');
