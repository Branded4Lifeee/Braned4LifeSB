// Radio Branded on this site: one stream, joined where the world is, and what
// is on (worker/station). It plays on while the reader moves around the site.
import { at } from '../base';
import { t } from '../i18n/index.svelte';
import { listen, pause as pauseReading } from '../listen.svelte';

export interface Told { start: number; secs: number; show: string; what: 'opening' | 'reading' | 'own' | 'weekly' | 'live'; title: string; ref: string }
export interface OnAir {
  time: number;
  on: Told[];
  shows: { id: string; from: number; name: string; under: string }[];
  weekly: { name: string; under: string; on: { day: number; hour: number }[]; latest: string | null };
}

export const radio = $state({
  state: 'off' as 'off' | 'joining' | 'on' | 'lost',
  told: null as OnAir | null,
  problem: '',
  /** Seconds since 1970 by the station's clock. */
  now: 0,
});

/** Station time is seven hours behind UTC all year. */
export const hourThere = (secs: number) => (((secs / 3600 - 7) % 24) + 24) % 24;

let audio: HTMLAudioElement | null = null;
let ahead = 0;
let asked = 0;
let tries = 0;
let retry: ReturnType<typeof setTimeout> | undefined;
let clock: ReturnType<typeof setInterval> | undefined;
let watchers = 0;

export async function ask(): Promise<void> {
  asked = Date.now();
  try {
    const r = await fetch(at('api/station'));
    const got = await r.json();
    if (!r.ok) throw new Error(got.error);
    radio.told = got as OnAir;
    ahead = got.time - Date.now() / 1000;
    radio.problem = '';
  } catch {
    if (!radio.told) radio.problem = t('Radio Branded is not on the air right now. Try again in a little while.');
  }
  tick();
}

function tick() {
  radio.now = Date.now() / 1000 + ahead;
  const next = radio.told?.on.find((p) => p.start > radio.now);
  // Ask again when little is known of what comes next.
  if (radio.told && Date.now() - asked > 60_000 && (!next || Date.now() - asked > 20 * 60_000)) void ask();
  if (radio.state !== 'off') label();
}

/** Keeps "now playing" fresh; call what it returns when nobody looks any more. */
export function watch(): () => void {
  watchers++;
  void ask();
  clock ??= setInterval(tick, 1000);
  return () => {
    watchers--;
    rest();
  };
}
function rest() {
  if (watchers || radio.state !== 'off') return;
  clearInterval(clock);
  clock = undefined;
}

export const current = (): Told | null => radio.told?.on.filter((p) => p.start <= radio.now).at(-1) ?? null;

let shown = '';
function label() {
  if (!('mediaSession' in navigator)) return;
  const on = current();
  const title = on ? on.title : 'Radio Branded';
  if (title === shown) return;
  shown = title;
  navigator.mediaSession.metadata = new MediaMetadata({ title, artist: on?.show ?? '', album: 'Radio Branded' });
}

function join() {
  clearTimeout(retry);
  radio.state = 'joining';
  if (!audio) {
    audio = new Audio();
    audio.preload = 'none';
    audio.addEventListener('playing', () => {
      tries = 0;
      radio.state = 'on';
    });
    for (const event of ['ended', 'error']) audio.addEventListener(event, () => radio.state !== 'off' && lost());
  }
  // A new address each time, or the browser goes on where it stopped.
  audio.src = at(`api/station/live.mp3?t=${Date.now()}`);
  audio.play().catch((e) => {
    if ((e as Error).name === 'NotAllowedError') stop();
  });
}

function lost() {
  clearTimeout(retry);
  if (tries++ < 5) {
    radio.state = 'joining';
    retry = setTimeout(join, 1500 * tries);
  } else radio.state = 'lost';
}

export function play() {
  if (listen.playing) pauseReading();
  tries = 0;
  join();
  void ask();
  clock ??= setInterval(tick, 1000);
  if ('mediaSession' in navigator) {
    navigator.mediaSession.setActionHandler('play', play);
    navigator.mediaSession.setActionHandler('pause', stop);
    navigator.mediaSession.setActionHandler('stop', stop);
  }
}

/** A broadcast can't be held, so stopping hangs up and playing joins again. */
export function stop() {
  clearTimeout(retry);
  radio.state = 'off';
  shown = '';
  if (audio) {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
  rest();
}
