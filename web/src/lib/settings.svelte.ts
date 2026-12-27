// Reading settings. Kept in localStorage (small, read before the first paint).
// The reader's own work (notes, marks, plans) is kept in IndexedDB instead.
import { isThemeName, type ThemeName } from './themes';
import type { Recipe } from './page/look';
import { power } from './power.svelte';

export interface Place {
  book: number;
  chapter: number;
  /** A verse to bring into view, when one was asked for. */
  verse?: number;
}

interface Stored {
  theme: ThemeName;
  /** The screening room, an optional look (lib/room): the key of its theme, or '' for the classic look. */
  room: string;
  /** The offer to try the screening room was answered. */
  roomAsked: boolean;
  textSize: number;
  lineSpacing: number;
  font: 'classic' | 'clear';
  /** Wider letters and words, for easier reading. */
  airy: boolean;
  /** A band that follows the finger or pointer along the line being read. */
  ruler: boolean;
  showOriginal: boolean;
  showArt: boolean;
  showNotes: boolean;
  translation: string | null;
  focus: boolean;
  /** The smarter page (lib/page): each voice in its own colour. */
  voices: boolean;
  /** Promises, commands, questions and warnings tinted. */
  kinds: boolean;
  /** Tap "he" to see who. */
  who: boolean;
  /** The background follows the scene. */
  sky: boolean;
  /** The line of how strongly the chapter feels. */
  heart: boolean;
  /** Small lights where people often have a question. */
  lights: boolean;
  /** Puns, echoes, Josephus and last year's notes beside the verses. */
  margins: boolean;
  /** Whose Bible the library is arranged as: J, P, C, O or E. */
  canon: string | null;
  /** A look made from the reader's own picture, for the theme "mine". */
  own: Recipe | null;
  place: Place;
  /** Daily prayer in the traditional wording (Rite One). */
  prayerTraditional: boolean;
  /** Who reads aloud (lib/voice/voices.dart ids), and how fast. */
  voice: string;
  /** False in what was kept before the recordings read by default: the device's voice was not a choice then. */
  voiceAsked: boolean;
  speed: number;
  /** Cinema audio: the sounds of the place under the reading. */
  cinema: 'off' | 'subtle' | 'dramatic';
  /** Accessibility: easier reading for dyslexia (clear letters, more space), everywhere. */
  easy: boolean;
  /** Accessibility: no moving light, sparks or animation. */
  calm: boolean;
  /** Accessibility: larger text and buttons everywhere. */
  big: boolean;
  /** Accessibility: stronger contrast for text and edges. */
  contrast: boolean;
  /** The room the site opens in instead of Today: 'onebutton', 'pictures' or ''. */
  start: string;
  /** The reading goes on by itself, or with one tap, when the site is opened. */
  goOn: boolean;
  /** Kids mode: a brighter, simpler home of picture stories, and Siege answering for children. */
  kids: boolean;
  /** What brought them here (assets/guide/tours.json): 'new', 'sober', 'ride', 'parent', 'lead' or ''. */
  why: string;
  /** Rooms turned off, as "church.wear" (lib/doors.ts). */
  hide: string[];
  /** No pictures or sound unless asked for. */
  lowData: boolean;
  /** Still and true black while the battery is low (power.svelte.ts). */
  saver: boolean;
  /** Until when the site rests (rooms/pages/Sabbath.svelte); 0 when it does not. */
  sabbath: number;
  /** Until when the Bible page is "taken away" (rooms/pages/Nobible.svelte). */
  taken: number;
}

const KEY = 'b4l.settings';
export const MIN_TEXT = 14;
export const MAX_TEXT = 40;
export const LINE_SPACINGS = [1, 1.15, 1.3];

const defaults: Stored = {
  room: '',
  start: '',
  goOn: false,
  roomAsked: false,
  theme: 'dark',
  textSize: 19,
  lineSpacing: 1,
  font: 'classic',
  airy: false,
  ruler: false,
  showOriginal: true,
  showArt: true,
  showNotes: true,
  translation: null,
  focus: false,
  voices: false,
  kinds: false,
  who: false,
  sky: false,
  heart: false,
  lights: false,
  margins: true,
  canon: null,
  own: null,
  place: { book: 1, chapter: 1 },
  prayerTraditional: false,
  voice: 'hays',
  voiceAsked: true,
  speed: 1,
  cinema: 'off',
  easy: false,
  calm: false,
  big: false,
  contrast: false,
  kids: false,
  why: '',
  hide: [],
  lowData: false,
  saver: true,
  sabbath: 0,
  taken: 0,
};

/** Puts the accessibility choices on <html>, where app.css reads them. */
export function applyAccess(s: Pick<Stored, 'easy' | 'calm' | 'big' | 'contrast' | 'kids' | 'lowData' | 'saver'>) {
  const d = document.documentElement.dataset;
  for (const k of ['easy', 'calm', 'big', 'contrast', 'kids', 'lowData'] as const) {
    if (s[k] || (k === 'calm' && s.saver && power.low)) d[k] = '1';
    else delete d[k];
  }
}

function read(): Stored {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    const s = { ...defaults, ...raw };
    if (raw.voice === 'phone' && !raw.voiceAsked) s.voice = defaults.voice;
    s.voiceAsked = true;
    if (!isThemeName(s.theme) || (s.theme === 'mine' && !s.own)) s.theme = defaults.theme;
    s.textSize = Math.min(MAX_TEXT, Math.max(MIN_TEXT, Number(s.textSize) || defaults.textSize));
    if (!Array.isArray(s.hide)) s.hide = [];
    if (!LINE_SPACINGS.includes(s.lineSpacing)) s.lineSpacing = 1;
    return s;
  } catch {
    return { ...defaults };
  }
}

export const settings: Stored = $state(read());

export function persistSettings() {
  $effect.root(() => {
    $effect(() => {
      const snapshot = JSON.stringify(settings);
      applyAccess(settings);
      try {
        localStorage.setItem(KEY, snapshot);
        localStorage.setItem('b4l.theme', settings.theme);
      } catch {}
    });
  });
}
