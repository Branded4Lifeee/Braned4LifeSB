// Reading aloud (lib/voice/player.dart): the browser's own voice, people's
// recordings, or the computer voices, with the verse being read lit up as it
// goes. One reading at a time, for the whole site.
import { chapter as loadChapter, type Book, type Verse } from './data';
import { at } from './base';
import { msg, t } from './i18n/index.svelte';
import { settings, type Place } from './settings.svelte';
import { canSpeak, voiceFor } from './speech';
import { follow, rest } from './sound/cinema';
import { setBeds, setMusic, wake } from './sound/engine';
import type { Levels } from './sound/scenes';
import { secondsFor as seconds, type Part } from './sound/listen';

export type VoiceKind = 'phone' | 'person' | 'computer';
export interface Voice {
  id: string;
  name: string;
  kind: VoiceKind;
  about: string;
}

export const VOICES: Voice[] = [
  { id: 'hays', name: 'Barry Hays', kind: 'person', about: msg("A person's recording of the 66 books.") },
  { id: 'souer', name: 'Bob Souer', kind: 'person', about: msg("A person's recording of the 66 books.") },
  { id: 'gilbert', name: 'Jordan Gilbert', kind: 'person', about: msg("A person's recording of the 66 books.") },
  { id: 'cast', name: msg('Full cast'), kind: 'computer', about: msg('Computer voices, a different one for each person. Mark for now; Barry Hays reads the other books.') },
  { id: 'af_heart', name: 'Hannah', kind: 'computer', about: msg('A computer voice, American. Reads every book.') },
  { id: 'af_bella', name: 'Bella', kind: 'computer', about: msg('A computer voice, American. Reads every book.') },
  { id: 'bf_emma', name: 'Emma', kind: 'computer', about: msg('A computer voice, British. Reads every book.') },
  // Last, and only for who asks for it: it sounds like a machine.
  { id: 'phone', name: msg('This device'), kind: 'phone', about: msg('Your device reads every book, with nothing to download.') },
];
// Only for whisper mode, so it is not in the list.
const WHISPER: Voice = { id: 'af_nicole', name: msg('A whisper'), kind: 'computer', about: '' };
const MICHAEL: Voice = { id: 'am_michael', name: 'Michael', kind: 'computer', about: msg('A computer voice, American.') };

/** The books the cast reads (castBooks in the app). */
const CAST = new Set(['MRK']);

export const voiceById = (id: string) => VOICES.find((v) => v.id === id) ?? VOICES[0];

// The 66 books people recorded (recordedBooks in the app).
const RECORDED = new Set('GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(' '));

/** Books each computer voice has not recorded yet (unmade in lib/voice/voices.dart). */
const UNMADE: Record<string, Set<string>> = Object.fromEntries(Object.entries({
  am_michael: 'HERM DIOGN GTHOM GMARY GJUD SJAS STRAN GPET EGER2 P5575 SMARK PROTJ PSMAT NATMA JOSEP INFTA INFTB ATHOM CTHOM MBART ATHAD AJOHN AXANT VPAUL TAB1 TAB2 ZOSIM APMOS APETE AJ01 AJ02 AJ03 AJ04 AJ05 AJ07 AJ08 AJ09 AJ10 AJ11 AJ12 AJ13 AJ14 AJ15 AJ16 AJ19 AJ20 BJ00 BJ01 BJ02 BJ05 BJ06 BJ07 AP01 AP02 VITA',
  bf_emma: 'NATMA JOSEP INFTA INFTB APEPA ATHEC ABARN APHIL AANDR ATHOM CTHOM MBART ATHAD AJOHN AXANT TAB1 TAB2 ZOSIM APMOS AJNPK GHEB GEBI PISTI AJ02 AJ03 AJ04 AJ05 AJ07 AJ08 AJ09 AJ12 AJ13 AJ14 AJ15 AJ16 BJ02 BJ03 BJ04 BJ05 BJ06 VITA',
  af_bella: 'PSMAT NATMA JOSEP INFTA INFTB NJOSA AVENG APEPA ATHEC ABARN APHIL AANDR ATHOM CTHOM MBART ATHAD AJOHN AXANT EPAPO 3COR AJNPK GHEB GEBI PISTI AJ01 AJ02 AJ03 AJ04 AJ05 AJ06 AJ07 AJ08 AJ09 AJ10 AJ11 AJ12 AJ13 AJ14 AJ15 AJ16 AJ17 AJ18 BJ03 BJ04 BJ05 BJ06 BJ07 AP01 AP02 VITA',
  af_heart: 'PSMAT NATMA JOSEP INFTA INFTB DORMJ PASSM APILA APILB DESCG APILL AVENG APEPA ATHEC ABARN APHIL AANDR ATHOM CTHOM MBART ATHAD AJOHN AXANT VPAUL TAB1 TAB2 ZOSIM APMOS APETE PISTI AJ02 AJ03 AJ04 AJ05 AJ06 AJ07 AJ08 AJ09 AJ10 AJ11 AJ12 AJ13 AJ14 AJ15 AJ16 AJ17 AJ18 AJ19 AJ20 BJ00 BJ01 BJ02 BJ03 BJ07 AP01 AP02 VITA',
}).map(([id, codes]) => [id, new Set(codes.split(' '))]));

/** Who actually reads a book: where the cast has none, Barry Hays; a person's recording covers the 66 books; elsewhere the first computer voice that has it. */
export function readerFor(voice: Voice, book: Pick<Book, 'code'>): Voice {
  if (voice.kind === 'phone') return voice;
  if (voice.id === 'cast') {
    if (CAST.has(book.code)) return voice;
    voice = voiceById('hays');
  }
  if (voice.kind === 'person') {
    if (RECORDED.has(book.code)) return voice;
    voice = MICHAEL;
  }
  return [voice, MICHAEL, voiceById('bf_emma'), voiceById('af_bella'), voiceById('af_heart')].find((v) => !UNMADE[v.id]?.has(book.code) && (v !== MICHAEL || !RECORDED.has(book.code))) ?? voice;
}

export interface Timing {
  ord: number;
  times: Int32Array;
  end: number;
}

export const listen = $state({
  /** Whether the player bar is up. */
  open: false,
  playing: false,
  loading: false,
  problem: '',
  place: null as Place | null,
  /** The verse being read, by its place in the chapter, and how much of it (0 to 1). */
  ord: -1,
  fill: 0,
  reader: '' as string,
  /** What a page of the Listen room is playing ("Sleep psalms"), or ''. */
  session: '',
  /** The piece of music playing by itself: its sound and its name. */
  music: null as { id: string; name: string; playing: boolean } | null,
});

/** A list read through for one of the Listen room's pages. */
export interface Session {
  name: string;
  parts: Part[];
  /** Round and round, until it is stopped. */
  round?: boolean;
  /** What is heard under it instead of cinema audio; {} for nothing. */
  beds?: Levels;
  speed?: number;
  volume?: number;
  /** A voice asked for first; the chosen one reads if it cannot. */
  voice?: string;
  /** When to stop, in milliseconds; the sound dies away over the last minutes. */
  until?: number;
  /** When to have finished: the speed is kept to it. */
  arrive?: number;
}

let books: Book[] = [];
let navigate: (p: Place) => void = () => {};
let verses: Verse[] = [];
let audio: HTMLAudioElement | null = null;
let timings: Timing[] = [];
let frame = 0;
let turn = 0;
let code = '';
let session: Session | null = null;
let part = 0;
/** The last verse to read before going on, in a session. */
let last = Infinity;
let checked = 0;

const FADE = 180_000;
const speed = () => session?.speed ?? settings.speed;
/** How loud to be now, dying away as a sleep timer runs out. */
const loud = () => (session?.volume ?? 1) * (session?.until ? Math.min(1, Math.max(0, (session.until - Date.now()) / FADE)) : 1);

/** The sounds under a place: the session's own, or cinema audio. */
function under(at: number) {
  if (!session?.beds) return follow(code, listen.place!.chapter, at);
  const fade = session.until ? loud() / (session.volume ?? 1) : 1;
  setBeds(Object.fromEntries(Object.entries(session.beds).map(([n, l]) => [n, Math.round(l * fade * 200) / 200])));
}

/** Once a second or so: the sleep timer, and keeping to an arrival. */
function keepTime() {
  if (!session || Date.now() - checked < 1000) return;
  checked = Date.now();
  if (audio) audio.volume = loud();
  if (session.until && Date.now() >= session.until) return close();
  if (session.arrive && audio?.duration) {
    const rest = session.parts.slice(part + 1).reduce((n, p) => n + seconds(p), 0) + (audio.duration - audio.currentTime);
    const left = (session.arrive - Date.now()) / 1000;
    session.speed = left > 5 ? Math.min(1.15, Math.max(0.88, rest / left)) : 1.15;
    if (Math.abs(audio.playbackRate - session.speed) > 0.01) audio.playbackRate = session.speed;
  }
}

/** Reads a session's parts, one after another. */
export function startSession(next: Session) {
  wake();
  stopSound();
  session = next;
  listen.session = next.name;
  void playPart(0);
}

async function playPart(i: number) {
  const s = session;
  if (!s) return;
  part = i;
  const [c, chapter, from, to] = s.parts[i];
  const book = books.find((b) => b.code === c);
  if (!book) return;
  last = to ?? Infinity;
  await begin({ book: book.id, chapter }, from ?? 0, s.voice);
}

/** Plays a piece of music by itself; null ends it. */
export function playMusic(id: string | null, name = '') {
  if (id) wake();
  listen.music = id ? { id, name, playing: true } : null;
  setMusic(id, 0.8);
}

export function pauseMusic() {
  const m = listen.music;
  if (!m) return;
  m.playing = !m.playing;
  if (m.playing) wake();
  setMusic(m.playing ? m.id : null, 0.8);
}

/** Set once by the app: the books, and how to turn to a chapter. */
export function connectListen(all: Book[], go: (p: Place) => void) {
  books = all;
  navigate = go;
}

export async function decodeTimes(bytes: ArrayBuffer): Promise<Timing[]> {
  const text = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  const data = JSON.parse(text) as { v: number; verses: { o: number; s: number; d: number[]; e: number }[] };
  if (data.v !== 1) return [];
  return data.verses
    .filter((v) => v.d.length)
    .map((v) => {
      let t = v.s * 10;
      const times = new Int32Array(v.d.length);
      v.d.forEach((d, i) => (times[i] = t += d * 10));
      return { ord: v.o, times, end: v.e * 10 };
    });
}

/** How much of a verse has been said at [ms] (VerseTiming.filled). */
function filled(v: Timing, ms: number): number {
  const n = v.times.length;
  if (ms < v.times[0]) return 0;
  if (ms >= v.end) return 1;
  let low = 0;
  let high = n - 1;
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if (v.times[mid] <= ms) low = mid;
    else high = mid - 1;
  }
  const next = low + 1 < n ? v.times[low + 1] : v.end;
  const part = next > v.times[low] ? (ms - v.times[low]) / (next - v.times[low]) : 1;
  return Math.min(1, (low + part) / n);
}

/** Where the sound is in a chapter with no timings, going by the length of its verses. */
function guess(): number {
  const all = verses.reduce((n, v) => n + v.english.length, 0);
  let left = audio?.duration ? (audio.currentTime / audio.duration) * all : 0;
  for (const [i, v] of verses.entries()) {
    if (left < v.english.length) return i + left / v.english.length;
    left -= v.english.length;
  }
  return Math.max(0, verses.length - 0.01);
}

function tick() {
  look();
  if (listen.playing) frame = requestAnimationFrame(tick);
}

/** Takes note of where the recording has got to. */
function look() {
  if (!audio?.src || !listen.playing) return;
  const ms = audio.currentTime * 1000;
  let found: Timing | null = timings[0] ?? null;
  for (const v of timings) {
    if (v.times[0] > ms) break;
    found = v;
  }
  if (found) {
    listen.ord = found.ord;
    listen.fill = filled(found, ms);
  }
  if (listen.place && !listen.loading) under(found ? found.ord + Math.min(0.999, listen.fill) : guess());
  if (found && (found.ord > last || (found.ord === last && listen.fill >= 1))) return next();
  keepTime();
}

function stopSound() {
  turn++;
  cancelAnimationFrame(frame);
  if (audio) {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }
  if (canSpeak) speechSynthesis.cancel();
}

/** Starts reading [place] from its verse (or the top). */
export function play(place: Place, fromOrd?: number): Promise<void> {
  session = null;
  listen.session = '';
  last = Infinity;
  return begin(place, fromOrd);
}

async function begin(place: Place, fromOrd?: number, first?: string): Promise<void> {
  stopSound();
  if (settings.cinema !== 'off') wake();
  const mine = turn;
  const book = books.find((b) => b.id === place.book);
  if (!book) return;
  code = book.code;
  Object.assign(listen, { open: true, playing: true, loading: true, problem: '', place: { book: place.book, chapter: place.chapter }, ord: -1, fill: 0 });
  verses = await loadChapter(place.book, place.chapter).catch(() => []);
  if (mine !== turn) return;
  const start = fromOrd ?? (place.verse ? Math.max(0, verses.findIndex((v) => parseInt(v.label) === place.verse)) : 0);
  const voice = first ? WHISPER : readerFor(voiceById(settings.voice), book);
  listen.reader = t(voice.name);
  if (voice.kind === 'phone') return phone(start, mine);

  audio ??= new Audio();
  audio.preload = 'auto';
  const base = at(`api/voice/${voice.id}/${book.code}/${place.chapter}`);
  timings = [];
  const timed = fetch(`${base}.times`)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
    .then(decodeTimes)
    .then((t) => mine === turn && (timings = t))
    .catch(() => {});
  if (start > 0) {
    // The verse to begin at is known only from the timings.
    await Promise.race([timed, new Promise((r) => setTimeout(r, 5000))]);
    if (mine !== turn) return;
  }
  audio.src = `${base}.${voice.kind === 'person' ? 'mp3' : 'ogg'}`;
  audio.playbackRate = speed();
  audio.volume = loud();
  audio.onended = () => mine === turn && next();
  audio.onerror = () => {
    if (mine !== turn) return;
    // The whisper is not recorded for every book; the usual voice reads softly.
    if (first) {
      if (session) session.voice = undefined;
      return void begin(place, fromOrd);
    }
    rest();
    Object.assign(listen, { playing: false, loading: false, problem: t('{voice}\'s reading of this could not be played. Try again with a connection, or choose another voice.', { voice: t(voice.name) }) });
  };
  // Frames stop with the screen off; the sound's own clock does not.
  audio.ontimeupdate = () => mine === turn && document.hidden && look();
  audio.onplaying = () => mine === turn && (listen.loading = false);
  try {
    const verse = start > 0 && timings.find((v) => v.ord >= start);
    if (verse) audio.currentTime = verse.times[0] / 1000;
    await audio.play();
    if (mine !== turn) return;
    frame = requestAnimationFrame(tick);
  } catch {
    // A sound that failed to load is seen to by onerror.
    if (mine === turn && !audio.error) Object.assign(listen, { playing: false, loading: false });
  }
}

function phone(start: number, mine: number) {
  if (!canSpeak) {
    Object.assign(listen, { playing: false, loading: false, problem: t('This browser cannot read aloud. Choose a recorded voice instead.') });
    return;
  }
  listen.loading = false;
  const v = voiceFor('en');
  const sayFrom = (i: number) => {
    if (mine !== turn) return;
    while (i < verses.length && (!verses[i].english.trim() || verses[i].label === '0' && !verses[i].english)) i++;
    if (i >= verses.length || i > last) return next();
    keepTime();
    if (mine !== turn) return;
    const text = verses[i].english;
    listen.ord = i;
    listen.fill = 0;
    under(i);
    const u = new SpeechSynthesisUtterance(text);
    if (v) u.voice = v;
    u.lang = v?.lang ?? 'en';
    u.rate = speed();
    u.volume = loud();
    u.onboundary = (e) => {
      if (mine !== turn) return;
      listen.fill = Math.min(1, (e.charIndex + (e.charLength || 0)) / text.length);
      under(i + Math.min(0.999, listen.fill));
    };
    u.onend = () => mine === turn && listen.playing && sayFrom(i + 1);
    speechSynthesis.speak(u);
  };
  sayFrom(start);
}

/** On to the next chapter, as the app does, until the book's end. */
function next() {
  if (session) {
    if (part + 1 < session.parts.length) return void playPart(part + 1);
    if (session.round) return void playPart(0);
    return close();
  }
  const p = listen.place;
  const book = p && books.find((b) => b.id === p.book);
  if (!p || !book || p.chapter >= book.chapters) {
    Object.assign(listen, { playing: false, ord: -1, fill: 0 });
    rest();
    return;
  }
  const to = { book: p.book, chapter: p.chapter + 1 };
  navigate(to);
  void play(to);
}

export function pause() {
  listen.playing = false;
  rest();
  cancelAnimationFrame(frame);
  if (audio && audio.src) audio.pause();
  if (canSpeak) speechSynthesis.cancel();
}

export function resume() {
  if (!listen.place) return;
  if (settings.cinema !== 'off') wake();
  if (audio && audio.src && !audio.ended) {
    listen.playing = true;
    void audio.play();
    frame = requestAnimationFrame(tick);
  } else again();
}

/** Takes up the reading again from its verse, in the same session. */
function again() {
  if (listen.place) void begin(listen.place, Math.max(0, listen.ord));
}

export function close() {
  session = null;
  last = Infinity;
  stopSound();
  rest();
  Object.assign(listen, { open: false, playing: false, loading: false, ord: -1, fill: 0, problem: '', session: '' });
}

export function setSpeed(value: number) {
  settings.speed = value;
  if (session) session.speed = value;
  if (audio) audio.playbackRate = value;
  if (settings.voice === 'phone' && listen.playing) again();
}

export function setVoice(id: string) {
  settings.voice = id;
  if (session) session.voice = undefined;
  if (listen.open) again();
}
