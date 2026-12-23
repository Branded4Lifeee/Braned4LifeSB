// Messages between accounts: groups and private conversations
// (worker/messages.ts, notes/MESSAGING.md). Needs the account's session
// cookie. New messages come by asking every few seconds.
import { at } from './base';
import { msg } from './i18n/msg';
import { accountState } from './user/account.svelte';

export type Role = 'owner' | 'admin' | 'member';
export interface Person {
  id: string;
  name: string;
  colour: number;
}
export interface Member extends Person {
  role: Role;
  you: boolean;
}
export interface Message {
  n: number;
  from: Person;
  text: string;
  prayer: boolean;
  at: number;
  mine: boolean;
  praying: number;
  iPray: boolean;
  /** Seconds of speech, for a voice note. */
  voice?: number | null;
  answered?: boolean;
  /** A photo, GIF or video, fetched from /c/<id>/m/<n>/media. */
  media?: { kind: 'image' | 'gif' | 'video'; w: number | null; h: number | null } | null;
  /** A card for the first link in the words. */
  link?: { url: string; title: string; about: string; site: string; image: boolean } | null;
  /** A call that has ended, said in the conversation. */
  call?: { video: boolean; seconds: number | null; missed: boolean } | null;
  /** A Siege answer someone wants a person's word on. */
  ask?: Ask | null;
  /** The Siege answer this replies to, and the quick reply chosen. */
  re?: { n: number; kind: ReKind | null } | null;
}
export type ReKind = 'agree' | 'add' | 'talk';
export interface Ask { key: string; q: string; a: string; refs: string[] }
/** A Siege answer I sent, and what people said (GET /asks). */
export interface Asked { key: string; convo: string; at: number; replies: { from: string; kind: ReKind | null; text: string; at: number }[] }
export const RE_NAMES: Record<ReKind, string> = { agree: msg('I agree'), add: msg('I’d add'), talk: msg('Let’s talk') };
/** A call someone is ringing you with now. */
export interface Ringing {
  /** Someone is ringing their prayer circle (live/Pray.svelte). */
  pray?: boolean;
  convo: string;
  title: string;
  group: boolean;
  video: boolean;
  started: number;
  from: Person;
}
export interface Summary {
  id: string;
  kind: 'group' | 'direct';
  title: string;
  about: string;
  with: Person | null;
  members: number;
  role: Role;
  muted: boolean;
  unread: number;
  last: { text: string; prayer: boolean; at: number; from: string; mine: boolean } | null;
  at: number;
  blocked: boolean;
}
export interface Opened {
  messages: Message[];
  members?: Member[];
  convo?: { id: string; kind: 'group' | 'direct'; title: string; about: string; role: Role; muted: boolean; invite: string | null; blocked: boolean; with: Member | null; /** A prayer circle's call: the private conversation to go to afterwards. */ circle?: string };
}

// What the server can answer, so the reader sees it in their language.
msg('Sign in to use messages.');
msg('Messages are not on yet.');
msg('This invite link does not work any more.');
msg('This message link does not work any more. Ask them for a new one.');
msg('This message link does not work any more.');
msg('You can message someone from a group you are both in, or with their message link.');
msg('That is your own message link.');
msg('This group is full.');
msg('Give the group a name.');
msg('Write something first.');
msg('You cannot message this person.');
msg('Too many messages. Wait a while and try again.');
msg('Too many new groups. Wait an hour and try again.');
msg('Too many groups joined. Wait an hour and try again.');
msg('Only the group’s owner and admins can change it.');
msg('Only the group’s owner and admins can change the invite link.');
msg('Only the group’s owner and admins can remove people.');
msg('Only the owner can remove an admin.');
msg('Only the group’s owner can do that.');
msg('Only the person who wrote this can take it back.');
msg('That message is gone.');
msg('That is your own message.');
msg('This conversation is not open to you.');
msg('They are not in this conversation.');
msg('Photos and videos are not on yet.');
msg('Too many photos and videos. Wait a while and try again.');
msg('That file is empty.');
msg('That kind of file cannot be sent. Send a photo, a GIF or a video.');
msg('That video is too big. Send one under 60 MB.');
msg('That picture is too big. Send one under 12 MB.');
msg('That file is too big. Photos and GIFs can be 12 MB, videos 60 MB.');
msg('Calls are not on yet.');
msg('Too many calls. Wait a while and try again.');
msg('This call has ended.');
msg('Calls are for groups of up to 50 members, with 8 on a call at once.');

export class MessagesError extends Error {
  constructor(message: string, readonly status = 0) {
    super(message);
  }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(at(`api/messages${path}`), {
      method,
      credentials: 'same-origin',
      headers: { 'x-b4l': '1', ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new MessagesError(msg('This needs a connection. Try again when you are online.'));
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new MessagesError(data.error ?? msg('That did not work. Try again.'), r.status);
  return data as T;
}

export const inbox = () => call<{ convos: Summary[]; unread: number }>('GET', '');
export const openConvo = (id: string, after = 0) => call<Opened>('GET', `/c/${id}${after ? `?after=${after}` : ''}`);
export const send = (id: string, text: string, prayer: boolean, more: { ask?: Ask; re?: number; kind?: ReKind } = {}) => call<{ message: Message }>('POST', `/c/${id}`, { text, prayer, ...more });
export const myAsks = () => call<{ asks: Asked[] }>('GET', '/asks');
export const takeBack = (id: string, n: number) => call('DELETE', `/c/${id}/m/${n}`);
export const praying = (id: string, n: number) => call<{ praying: number; iPray: boolean }>('POST', `/c/${id}/m/${n}/praying`);
export const report = (id: string, n: number, reason: string) => call('POST', `/c/${id}/m/${n}/report`, { reason });
export const change = (id: string, what: { title?: string; about?: string; muted?: boolean }) => call<{ convo: Summary }>('PATCH', `/c/${id}`, what);
export const newInvite = (id: string) => call<{ invite: string }>('POST', `/c/${id}/invite`);
export const stopInvite = (id: string) => call<{ invite: null }>('DELETE', `/c/${id}/invite`);
export const setRole = (id: string, user: string, role: Role) => call<{ members: Member[] }>('PUT', `/c/${id}/members/${user}`, { role });
export const removeMember = (id: string, user: string) => call('DELETE', `/c/${id}/members/${user}`);
export const makeGroup = (title: string, about: string) => call<{ convo: Summary; invite: string }>('POST', '/groups', { title, about });
export const peekInvite = (code: string) => call<{ id: string; title: string; about: string; members: number; member: boolean }>('GET', `/join/${code}`);
export const joinGroup = (code: string) => call<{ convo: Summary }>('POST', `/join/${code}`);
export const directByCode = (code: string) => call<{ convo: Summary }>('POST', '/direct', { code });
export const directTo = (user: string) => call<{ convo: Summary }>('POST', '/direct', { user });
export const myLink = (fresh = false) => call<{ code: string }>(fresh ? 'POST' : 'GET', '/me');
export const blockedList = () => call<{ blocked: Person[] }>('GET', '/blocked');
export const block = (user: string) => call('PUT', `/blocked/${user}`);
export const unblock = (user: string) => call('DELETE', `/blocked/${user}`);
export const mediaUrl = (id: string, n: number) => at(`api/messages/c/${id}/m/${n}/media`);
export const linkImageUrl = (id: string, n: number) => at(`api/messages/c/${id}/m/${n}/link-image`);
export const startCall = (id: string, video: boolean) => call<{ call: { by: string; video: boolean; started: number; mine: boolean } }>('POST', `/c/${id}/call`, { video });
export const declineCall = (id: string) => call('DELETE', `/c/${id}/call`);
export const iceServers = () => call<{ iceServers: RTCIceServer[] }>('GET', '/ice');
export const callSocketUrl = (id: string, video: boolean) => `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${at(`api/messages/c/${id}/call`)}${video ? '?video=1' : ''}`;

/** Sends a photo, GIF or video, telling how far it has gone (0 to 1). */
export function sendMedia(id: string, file: Blob, opts: { w?: number; h?: number; text?: string; prayer?: boolean }, progress: (done: number) => void): Promise<{ message: Message }> {
  const q = new URLSearchParams();
  if (opts.w && opts.h) q.set('w', String(Math.round(opts.w))), q.set('h', String(Math.round(opts.h)));
  if (opts.text) q.set('text', opts.text);
  if (opts.prayer) q.set('prayer', '1');
  return new Promise((done, fail) => {
    const x = new XMLHttpRequest();
    x.open('POST', at(`api/messages/c/${id}/media?${q}`));
    x.withCredentials = true;
    x.setRequestHeader('x-b4l', '1');
    x.setRequestHeader('content-type', file.type || 'application/octet-stream');
    x.upload.onprogress = (e) => e.lengthComputable && progress(e.loaded / e.total);
    x.onload = () => {
      let data: { error?: string; message?: Message } = {};
      try {
        data = JSON.parse(x.responseText);
      } catch {
        /* Not JSON. */
      }
      if (x.status >= 200 && x.status < 300 && data.message) done({ message: data.message });
      else fail(new MessagesError(data.error ?? (x.status === 413 ? msg('That file is too big. Photos and GIFs can be 12 MB, videos 60 MB.') : msg('That did not work. Try again.')), x.status));
    };
    x.onerror = () => fail(new MessagesError(msg('This needs a connection. Try again when you are online.')));
    x.send(file);
  });
}

/** Makes a photo smaller before it is sent: the long side at most 2048, as JPEG. GIFs and videos go as they are. */
export async function preparePhoto(file: File): Promise<{ blob: Blob; w: number; h: number }> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return { blob: file, w: 0, h: 0 };
  const scale = Math.min(1, 2048 / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  if (scale === 1 && file.type === 'image/jpeg' && file.size < 3_000_000) return { blob: file, w, h };
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
  return { blob: blob ?? file, w, h };
}

/** A video's size, read before it is sent. */
export function videoSize(file: Blob): Promise<{ w: number; h: number }> {
  return new Promise((done) => {
    const v = document.createElement('video');
    const url = URL.createObjectURL(file);
    const end = (w = 0, h = 0) => (URL.revokeObjectURL(url), done({ w, h }));
    v.preload = 'metadata';
    v.onloadedmetadata = () => end(v.videoWidth, v.videoHeight);
    v.onerror = () => end();
    v.src = url;
    setTimeout(() => end(), 4000);
  });
}

/** Splits words into plain text and web addresses, so links can be tapped. */
export function linkify(text: string): { text: string; href?: string }[] {
  const out: { text: string; href?: string }[] = [];
  const re = /\b((?:https?:\/\/|www\.)[^\s<>"']+[^\s<>"'.,;:!?)\]}])/gi;
  let at = 0;
  for (const m of text.matchAll(re)) {
    if (m.index! > at) out.push({ text: text.slice(at, m.index) });
    out.push({ text: m[1], href: /^https?:/i.test(m[1]) ? m[1] : `https://${m[1]}` });
    at = m.index! + m[1].length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

export const inviteLink = (code: string) => `${location.origin}${at(`messages/join/${code}`)}`;
export const messageLink = (code: string) => `${location.origin}${at(`messages/u/${code}`)}`;
/** The code in a pasted invite or message link, or a bare code. */
export const codeFrom = (text: string) => (/([a-z0-9]{10})\s*\/?\s*$/.exec(text.trim().toLowerCase())?.[1] ?? null);

/** Unread messages, for the badge on Together, and calls ringing now. Asked every 15 seconds while the page is in view. */
export const unread = $state({ count: 0, calls: [] as Ringing[] });

export async function refreshUnread() {
  if (accountState.status !== 'in') {
    unread.count = 0;
    unread.calls = [];
    return;
  }
  try {
    const got = await call<{ unread: number; calls?: Ringing[] }>('GET', '/unread');
    unread.count = got.unread;
    unread.calls = got.calls ?? [];
  } catch {
    /* Offline or messages not on: keep the last count. */
  }
}

let timer: ReturnType<typeof setInterval> | null = null;
export function watchUnread() {
  if (timer || typeof window === 'undefined') return;
  void refreshUnread();
  timer = setInterval(() => {
    if (document.visibilityState === 'visible') void refreshUnread();
  }, 15_000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void refreshUnread();
  });
}

/** A short time for a message: the hour today, otherwise the day. */
export function when(at: number, now = Date.now()) {
  const d = new Date(at);
  const today = new Date(now).toDateString() === d.toDateString();
  return today ? d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
