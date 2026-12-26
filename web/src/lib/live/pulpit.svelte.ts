// The sermon being made on this device: recorded or opened from a file,
// written down here, and made into an outline. It stays here until the pastor
// puts it up (worker/pulpit.ts), and a recording is kept as it grows, so a
// phone that dies in the pulpit loses ten seconds.
import { lang } from '../i18n/index.svelte';
import { at } from '../base';
import { msg } from '../i18n/msg';
import { follow, hasEars, openEars, readyTap } from '../siege/sermon/hearing';
import { RATE, Stretches } from '../siege/sermon/stretch';
import { dropFile, keepFile, keptFile } from '../user/files';
import { getValue, setValue } from '../user/store';
import { tellApp } from './api';
import { moments, placePoints, type Moment, type Said } from './align';
import { mended } from './webm';

export interface Point { title: string; says: string; ref: string | null; at: number }
export interface TalkForm {
  title: string;
  by: string;
  date: string;
  idea: string;
  passage: string | null;
  points: Point[];
  verses: { ref: string; why: string }[];
  clips: Moment[];
  /** The week's study, once made. */
  week?: { sum: string[]; ask: string[]; pray: string };
  secs: number;
  church: string | null;
}
export interface TalkBrief { id: string; title: string; by: string; date: string; secs: number; open: boolean; sound: boolean; church: string | null }
export interface TalkPage extends Omit<TalkForm, 'church'> { id: string; mine: boolean; open: boolean; sound: boolean; church: { id: string; name: string } | null }

const day = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
const blank = (): TalkForm => ({ title: '', by: '', date: day(), idea: '', passage: null, points: [], verses: [], clips: [], secs: 0, church: null });

/** What is kept between visits. */
interface Kept { parts: number; type: string; secs: number; said: Said[]; form: TalkForm | null; id: string | null }
const none = (): Kept => ({ parts: 0, type: '', secs: 0, said: [], form: null, id: null });
const KEY = 'pulpit';

export const pulpit = $state({
  loaded: false,
  state: 'off' as 'off' | 'recording' | 'paused' | 'writing' | 'reading',
  ears: 'off' as 'off' | 'fetching' | 'waking' | 'on' | 'none',
  got: 0,
  level: 0,
  behind: 0,
  busy: false,
  sent: 0,
  problem: '',
  kept: none(),
});
const save = () => setValue(KEY, $state.snapshot(pulpit.kept));

export async function loadPulpit() {
  if (pulpit.loaded) return;
  pulpit.loaded = true;
  const was = await getValue<Kept>(KEY).catch(() => undefined);
  if (was) pulpit.kept = { ...none(), ...was };
}

let worker: Worker | null = null;
let over: (() => void) | null = null;
/** Speech heard before the ears were awake. */
let early: { sound: Float32Array; from: number; to: number }[] = [];
let asked: { from: number; to: number }[] = [];

function writeDown(sound: Float32Array, from: number, to: number) {
  pulpit.behind++;
  if (!worker) return void early.push({ sound, from, to });
  asked.push({ from, to });
  worker.postMessage({ type: 'write', sound, lang: lang.code }, [sound.buffer]);
}
function deaf() {
  worker?.terminate();
  worker = null;
  early = [];
  asked = [];
  pulpit.behind = 0;
  pulpit.ears = 'none';
  over?.();
}
async function wake() {
  if (worker) return;
  pulpit.ears = (await hasEars()) ? 'waking' : 'fetching';
  try {
    const w = await openEars((n) => (pulpit.got = n), () => (pulpit.ears = 'waking'));
    w.onmessage = (e) => {
      const was = asked.shift();
      const text = String(e.data.text ?? '').trim();
      if (was && text) {
        pulpit.kept.said.push({ ...was, text });
        void save();
      }
      pulpit.behind = Math.max(0, pulpit.behind - 1);
      if (!pulpit.behind) over?.();
    };
    w.onerror = deaf;
    worker = w;
    pulpit.ears = 'on';
    const waited = early;
    early = [];
    pulpit.behind -= waited.length;
    for (const s of waited) writeDown(s.sound, s.from, s.to);
  } catch {
    deaf();
  }
}

export const canRecord = () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof AudioWorkletNode !== 'undefined';
let recorder: MediaRecorder | null = null;
let end: (() => void) | null = null;
let finish: (() => Promise<void>) | null = null;

export async function record() {
  if (pulpit.state !== 'off') return;
  await throwAway();
  pulpit.problem = '';
  let mic: MediaStream;
  try {
    mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true, channelCount: 1 } });
  } catch {
    pulpit.problem = msg('The microphone is not allowed. Allow it for this site and try again.');
    return;
  }
  const ctx = new AudioContext();
  await readyTap(ctx);
  void wake();
  const stretches = new Stretches(writeDown);
  const type = ['audio/webm;codecs=opus', 'audio/mp4'].find((x) => MediaRecorder.isTypeSupported(x));
  const r = new MediaRecorder(mic, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32_000 });
  recorder = r;
  pulpit.kept.type = r.mimeType.split(';')[0] || 'audio/webm';
  let writing: Promise<unknown> = Promise.resolve();
  r.ondataavailable = (e) => {
    if (!e.data.size) return;
    const n = pulpit.kept.parts++;
    writing = writing.then(() => keepFile(`pulpit-${n}`, e.data)).then(save).catch(() => (pulpit.problem = msg('This device is out of room, so the recording stops here.')));
  };
  // Another app, or a call, took the microphone.
  mic.getTracks()[0].onended = () => void stopRecord();
  end = await follow(ctx, mic, (sound, seconds) => {
    if (r.state !== 'recording') return void (pulpit.level = 0);
    pulpit.kept.secs += seconds;
    pulpit.level = Math.min(1, stretches.hear(sound) * 12);
  });
  finish = async () => {
    const done = new Promise((ok) => (r.onstop = ok));
    if (r.state !== 'inactive') r.stop();
    else r.onstop?.(new Event('stop'));
    end?.();
    end = null;
    await done;
    await writing;
    stretches.end();
  };
  r.start(10_000);
  pulpit.state = 'recording';
}
/** Keeps the screen on, and with it the recording; gives back how to stop. */
export function stayAwake() {
  let lock: WakeLockSentinel | null = null;
  const hold = () => void (document.hidden || navigator.wakeLock?.request('screen').then((l) => (lock = l), () => {}));
  hold();
  document.addEventListener('visibilitychange', hold);
  tellApp('awake', true);
  return () => {
    document.removeEventListener('visibilitychange', hold);
    void lock?.release();
    tellApp('awake', false);
  };
}
export function pause() {
  if (pulpit.state === 'recording') {
    recorder?.pause();
    pulpit.state = 'paused';
  } else if (pulpit.state === 'paused') {
    recorder?.resume();
    pulpit.state = 'recording';
  }
}
export async function stopRecord() {
  if (pulpit.state !== 'recording' && pulpit.state !== 'paused') return;
  pulpit.state = 'writing';
  pulpit.level = 0;
  await finish?.();
  finish = recorder = null;
  await rest();
}
/** Waits until all that was heard is written down. */
async function rest() {
  if (pulpit.behind && pulpit.ears !== 'none') await new Promise<void>((done) => (over = done));
  over = null;
  worker?.terminate();
  worker = null;
  if (pulpit.ears === 'on') pulpit.ears = 'off';
  pulpit.state = 'off';
  await save();
}

const KINDS: Record<string, string> = { mp3: 'audio/mpeg', m4a: 'audio/mp4', mp4: 'audio/mp4', webm: 'audio/webm' };
export const MOST_BYTES = 60_000_000;
/** A recording made elsewhere. */
export async function openFile(file: File) {
  if (pulpit.state !== 'off') return;
  pulpit.problem = '';
  // In the app a file may come without the end of its name.
  const type = KINDS[file.name.split('.').pop()?.toLowerCase() ?? ''] ?? KINDS[file.type.replace(/^\w+\/(x-)?/, '').replace('mpeg', 'mp3')];
  if (!type) return void (pulpit.problem = msg('Choose an MP3 or an M4A file.'));
  if (file.size > MOST_BYTES) return void (pulpit.problem = msg('That file is larger than 60 MB. Save it smaller, as an MP3 for speech.'));
  await throwAway();
  pulpit.state = 'reading';
  let sound: AudioBuffer;
  try {
    await keepFile('pulpit-0', new Blob([file], { type }));
    // Opened at the ears' own rate, so an hour of it fits.
    sound = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await file.arrayBuffer());
  } catch {
    await throwAway();
    pulpit.state = 'off';
    pulpit.problem = msg('That file could not be opened on this device.');
    return;
  }
  Object.assign(pulpit.kept, { parts: 1, type, secs: sound.duration });
  void wake();
  const stretches = new Stretches(writeDown);
  const one = sound.getChannelData(0);
  for (let i = 0; i < one.length; i += RATE * 30) {
    stretches.hear(one.slice(i, i + RATE * 30));
    // The page stays awake, and the ears are never far behind.
    await new Promise((r) => setTimeout(r));
    while (pulpit.behind > 6 && (pulpit.ears as string) !== 'none') await new Promise((r) => setTimeout(r, 400));
  }
  stretches.end();
  pulpit.state = 'writing';
  await rest();
}

/** The whole recording, made so that one can move about in it. */
export async function recording(): Promise<Blob | null> {
  const { parts, type, secs } = pulpit.kept;
  const all: Blob[] = [];
  for (let i = 0; i < parts; i++) {
    const b = await keptFile(`pulpit-${i}`);
    if (b) all.push(b);
  }
  if (!all.length) return null;
  const whole = new Blob(all, { type });
  return type === 'audio/webm' ? mended(whole, secs) : whole;
}
export async function throwAway() {
  for (let i = 0; i < pulpit.kept.parts; i++) await dropFile(`pulpit-${i}`).catch(() => {});
  pulpit.kept = none();
  pulpit.problem = '';
  await save();
}

const WHY: Record<string, string> = {
  limit: msg('Siege has answered all it can for today. Fill in the page yourself, or try again tomorrow.'),
  resting: msg('Siege is resting. Fill in the page yourself, or try again later.'),
};
/** Makes the page out of the words; without Siege it opens empty, to fill in by hand. */
export async function outline(own = false) {
  if (pulpit.busy) return;
  pulpit.problem = '';
  const k = pulpit.kept;
  const form: TalkForm = { ...blank(), secs: Math.round(k.secs), by: (await getValue<string>('pulpitBy')) ?? '' };
  const said = $state.snapshot(k.said);
  const words = said.map((s) => s.text).join(' ');
  if (!own && words.length >= 300) {
    pulpit.busy = true;
    try {
      const r = await fetch(at('api/siege/outline'), { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ words, lang: lang.code }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        const when = placePoints(d.points, said);
        Object.assign(form, { title: d.title, idea: d.idea, passage: d.passage, points: d.points.map((p: Omit<Point, 'at'>, i: number) => ({ ...p, at: when[i] })), verses: d.verses, clips: moments(d.points, d.idea, said) });
      } else pulpit.problem = WHY[d.error] ?? msg('The outline could not be made. Try again, or fill in the page yourself.');
    } catch {
      pulpit.problem = msg('This needs a connection. Try again when you are online.');
    }
    pulpit.busy = false;
    if (pulpit.problem) return;
  }
  k.form = form;
  await save();
}
export const keepForm = () => void save();

async function call<T>(method: string, path: string, body?: unknown): Promise<{ status: number; data: T & { error?: string } }> {
  const r = await fetch(at(`api/pulpit${path}`), { method, credentials: 'same-origin', headers: { 'x-b4l': '1', ...(body === undefined ? {} : { 'content-type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) }).catch(() => {
    throw new Error(msg('This needs a connection. Try again when you are online.'));
  });
  return { status: r.status, data: await r.json().catch(() => ({})) };
}
async function sure<T>(method: string, path: string, body?: unknown): Promise<T> {
  const { status, data } = await call<T>(method, path, body);
  if (status >= 400) throw new Error(data.error ?? msg('That did not work. Try again.'));
  return data;
}
export const talks = () => sure<{ talks: TalkBrief[]; churches: { id: string; name: string }[] }>('GET', '');
export const churchTalks = (id: string) => sure<{ talks: TalkBrief[] }>('GET', `/church/${id}`).then((r) => r.talks);
export const talk = (id: string) => sure<TalkPage>('GET', `/${id}`);
export const dropTalk = (id: string) => sure('DELETE', `/${id}`);
export const reportTalk = (id: string) => sure('POST', `/${id}/report`, {});
export const soundOf = (id: string) => at(`api/pulpit/${id}/sound`);

/** Saves a page that is on the server. Gives back the oldest one when there is no room for another. */
export async function change(id: string, form: TalkForm, open: boolean, instead?: string): Promise<TalkBrief | null> {
  const { status, data } = await call<{ oldest?: TalkBrief }>('PUT', `/${id}`, { ...form, open, instead });
  if (status === 409 && data.oldest) return data.oldest;
  if (status >= 400) throw new Error(data.error ?? msg('That did not work. Try again.'));
  return null;
}

/** Puts the page made here up. The oldest comes back when there is no room, to be asked about. */
export async function putUp(instead?: string): Promise<{ id: string; oldest: TalkBrief | null }> {
  const k = pulpit.kept;
  const form = $state.snapshot(k.form)!;
  pulpit.busy = true;
  pulpit.sent = 0;
  try {
    void setValue('pulpitBy', form.by);
    if (!k.id) {
      k.id = (await sure<{ id: string }>('POST', '', form)).id;
      await save();
    }
    const id = k.id;
    if (!instead) {
      const sound = await recording();
      if (!sound) throw new Error(msg('The recording is not on this device any more.'));
      await send(id, sound);
    }
    const oldest = await change(id, form, true, instead);
    if (!oldest) await throwAway();
    return { id, oldest };
  } finally {
    pulpit.busy = false;
  }
}
/** A request that says how far it is, which fetch cannot. */
const send = (id: string, sound: Blob) =>
  new Promise<void>((ok, no) => {
    const x = new XMLHttpRequest();
    x.open('PUT', soundOf(id));
    x.setRequestHeader('x-b4l', '1');
    x.setRequestHeader('content-type', sound.type);
    x.upload.onprogress = (e) => (pulpit.sent = e.loaded / Math.max(1, e.total));
    x.onerror = () => no(new Error(msg('This needs a connection. Try again when you are online.')));
    x.onload = () => {
      if (x.status < 300) return ok();
      let why = '';
      try {
        why = JSON.parse(x.responseText).error;
      } catch {
        /* Not the site's own answer. */
      }
      no(new Error(why || msg('That did not work. Try again.')));
    };
    x.send(sound);
  });
// What the server can say.
msg('That recording is too long. Try a shorter one.');
msg('That recording did not arrive whole. Try again.');
msg('Take the page down before you change its recording.');
msg('Send the recording first.');
