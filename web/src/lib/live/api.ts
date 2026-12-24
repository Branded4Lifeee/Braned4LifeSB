// Live together: calls to worker/things.ts and worker/rooms.ts, and what they
// answer (notes/LIVE.md).
import { at } from '../base';
import { msg } from '../i18n/msg';
import { getValue, setValue } from '../user/store';

export interface At { book: number; chapter: number; verse: number }
export interface MarkOf { slot: string; name: string; mine: boolean; at: number }
export interface Team { title: string; days: number; people: number; each: number; ours: boolean }
export interface Step { when: string; text: string; at: At | null }
export interface GroupThing {
  id: string;
  kind: 'need' | 'relay' | 'season' | 'mentor' | 'story' | 'checkin';
  mine: boolean;
  by: string;
  at: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any;
  marks: MarkOf[];
  mayRun?: boolean;
  until?: number;
  over?: boolean;
  teams?: Team[];
  today?: boolean;
}
export interface Candle { n: number; text: string; at: number; answered: number | null; voice: boolean; name: string | null; mine: boolean; praying: number; iPray: boolean }
export interface GroupPage { title: string; lead: boolean; direct: boolean; things: GroupThing[]; people: { id: string; name: string; colour: number }[]; candles: Candle[] }
export interface Recap { year: number; people: number; messages: number; prayers: number; answered: number; voices: number; prayed: number; chapters: number; served: number; marked: number }
export interface SharedMark { at: string; name: string; colour: number; mine: boolean; when: number; h: number | null; n: string }
export interface NightView { done: string[]; claimed: string[]; people: number; dots: [number, number, number][]; mine: string[] }
export interface Mine { id: string; kind: string; convo: string | null; at: number; data: Record<string, unknown> & { title?: string } }

// What the server can answer, so it is shown in the reader's language.
msg('This is not on yet.');
msg('Sign in first.');
msg('Not allowed.');
msg('Too many changes. Wait an hour and try again.');
msg('Fill in the missing parts first.');
msg('Only the group’s owner and admins can do that.');
msg('There are too many of these. Remove one first.');
msg('There is no season with this code.');
msg('This season is full.');
msg('This season is over.');
msg('Choose a date in the coming year.');
msg('There is nothing at this link any more.');
msg('Only the person who made this can do that.');
msg('Someone already has this one. Thank you!');
msg('That chapter is not open yet.');
msg('You ran the last leg. Let someone else take this one, or come back tomorrow.');
msg('It has not started yet.');
msg('The night is over. Thank you for reading!');
msg('Someone is reading that one. Choose another.');
msg('There is no room with this code.');
msg('Too many tries. Wait an hour and try again.');
msg('Live rooms are not on this copy of the site yet.');
msg('That recording cannot be sent.');
msg('Voice notes are not on yet.');
msg('Only the person who asked can mark this answered.');
msg('Notifications are not on yet.');
msg('Sign in to get notifications.');
msg('This browser cannot get notifications.');

/** This device's random token, for what needs no account; the same one group plans use. */
export async function token(): Promise<string> {
  let t = await getValue<string>('groupWho');
  if (!t) {
    t = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => (b % 36).toString(36)).join('');
    await setValue('groupWho', t);
  }
  return t;
}

export async function ask<T = { ok: true }>(method: string, path: string, body?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(at(`api/${path}`), {
      method,
      credentials: 'same-origin',
      headers: { 'x-b4l': '1', 'x-b4l-who': await token(), ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error(msg('This needs a connection. Try again when you are online.'));
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((data as { error?: string }).error ?? msg('That did not work. Try again.'));
  return data as T;
}

export const group = (convo: string) => ask<GroupPage>('GET', `live/convo/${convo}`);
export const make = (path: string, body: unknown) => ask<{ id: string }>('POST', `live/${path}`, body);
export const thing = <T>(id: string) => ask<T>('GET', `live/thing/${id}`);
export const drop = (id: string) => ask('DELETE', `live/thing/${id}`);
export const put = <T = { ok: true }>(id: string, slot: string, body: unknown = {}) => ask<T>('PUT', `live/thing/${id}/${slot}`, body);
export const unput = (id: string, slot: string) => ask('DELETE', `live/thing/${id}/${slot}`);
export const mine = () => ask<{ things: Mine[] }>('GET', 'live/mine').then((r) => r.things);

export const linkTo = (key: string) => `${location.origin}${at(`live/${key}`)}`;

/** Sends a link with the phone's own share sheet, or copies it. True when copied. */
export async function send(url: string, title: string): Promise<boolean> {
  if (inApp) return (tellApp('share', `${title}\n${url}`), false);
  if (navigator.share) {
    try {
      await navigator.share({ title, url });
      return false;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false;
    }
  }
  await navigator.clipboard.writeText(url);
  return true;
}

// In the Android app these pages run inside the app (lib/live/live_page.dart),
// which opens chapters, messages and sign-in in its own screens.
const channel = () => (globalThis as { B4L?: { postMessage(m: string): void } }).B4L;
export const inApp = !!channel();
/** False in apps before 2.1.0, which do not know what these pages ask of them: a prayer call, the prayer list, a voice call. */
export const appKnows = !inApp || 'B4LPray' in globalThis;
/** False in apps before 2.5.0, whose window for these pages has no microphone and saves no files. */
export const appHears = !inApp || 'B4LMic' in globalThis;
export const tellApp = (what: string, value: unknown = null) => channel()?.postMessage(JSON.stringify({ what, value }));

/** Hands over a file: the phone's share sheet, or a download. */
export async function give(file: Blob, name: string) {
  if (inApp) {
    const data = await new Promise<string>((ok, no) => {
      const r = new FileReader();
      r.onload = () => ok(String(r.result).split(',')[1] ?? '');
      r.onerror = () => no(r.error);
      r.readAsDataURL(file);
    });
    return tellApp('shareFile', { name, type: file.type, data });
  }
  const f = new File([file], name, { type: file.type });
  if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer: coarse)').matches) return void (await navigator.share({ files: [f] }).catch(() => {}));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}
/** "JHN.3.16-18", as Siege writes it, to "JHN 3:16-18". */
export const plainRef = (ref: string) => ref.replace(/^(\w+)\.(\d+)(?:\.(\d+))?/, (_, b, c, v) => `${b} ${c}${v ? `:${v}` : ''}`).replace(/-(\d+)\.(\d+)$/, '-$1:$2');
export const clock = (s: number) => { const n = Math.max(0, Math.floor(s)); const [h, m] = [Math.floor(n / 3600), Math.floor(n / 60) % 60]; return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(n % 60).padStart(2, '0')}`; };
