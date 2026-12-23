// The games inside the app: this page is one file, assets/games/index.html,
// shown by lib/games/games_page.dart, which answers through `B4L`.
import { mountGames, type Mounted } from './hub';
import type { Host } from './host';
import { silence, still } from './sound';
import lists from 'virtual:game-words';

declare global {
  interface Window {
    B4L: { postMessage(text: string): void };
    b4lStart(from: { lang: string; state: string | null; read: Record<string, number>; prayed: boolean; learned: boolean; calm: boolean; look: string | null; key: string | null }): void;
    b4lBack(): boolean;
    b4lSaid(): void;
    b4lSound(name: string, mp3: string): void;
    b4lStill(on: boolean): void;
    b4lEnd(): void;
    b4lApi(id: number, status: number, data: unknown): void;
  }
}
const tell = (what: string, value: unknown = null) => window.B4L?.postMessage(JSON.stringify({ what, value }));
let games: Mounted | null = null;
let said: (() => void) | null = null;
/** Recordings asked of the app: a page in a file may not read other files. */
const waiting = new Map<string, (mp3: ArrayBuffer) => void>();
/** Questions to the site's server, which the app asks with its account. */
const asked = new Map<number, (r: { status: number; data: unknown }) => void>();
let asks = 0;

window.b4lStart = (from) => {
  if (games) return;
  const list = lists[from.lang] ?? {};
  const host: Host = {
    ...from,
    t(text, vars) {
      const out = list[text] ?? text;
      return vars ? out.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : out;
    },
    // Only the pictures and sounds the app carries.
    art: (n, large) => `../art/${large && HERO.has(n) ? 'hero' : 'thumb'}/${String(n).padStart(3, '0')}.webp`,
    sound: (name) => new Promise((give) => {
      waiting.set(name, give);
      tell('sound', name);
    }),
    save: (state) => tell('save', state),
    open: (place) => tell('open', place),
    close: () => tell('close'),
    went: () => {},
    say: (text, lang, rate) => new Promise((r) => {
      said?.();
      said = r;
      tell('say', { text, lang, rate });
    }),
    hush: () => tell('hush'),
    share: async (text) => (tell('share', text), false),
    buzz: (ms) => tell('buzz', ms),
    api: (method, path, body) => new Promise((give) => {
      asked.set(++asks, give);
      tell('api', { id: asks, method, path, body: body === undefined ? null : JSON.stringify(body) });
    }),
    signIn: () => tell('signIn'),
    wear: (code) => tell('wear', code),
  };
  document.documentElement.lang = from.lang;
  games = mountGames(document.body, host, from.key);
};
window.b4lBack = () => games?.back() ?? false;
window.b4lSaid = () => {
  said?.();
  said = null;
};
window.b4lSound = (name, mp3) => {
  waiting.get(name)?.(Uint8Array.from(atob(mp3), (x) => x.charCodeAt(0)).buffer);
  waiting.delete(name);
};
window.b4lApi = (id, status, data) => {
  asked.get(id)?.({ status, data });
  asked.delete(id);
};
window.b4lStill = still;
window.b4lEnd = silence;
const HERO = new Set([6, 15, 31, 36, 38, 44, 46, 52, 57, 58, 59, 61, 63, 64, 68, 69, 75, 78, 82, 84, 88, 91, 92, 93]);
tell('ready');
