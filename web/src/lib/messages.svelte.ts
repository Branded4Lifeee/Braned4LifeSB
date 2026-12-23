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
  convo?: { id: string; kind: 'group' | 'direct'; title: string; about: string; role: Role; muted: boolean; invite: string | null; blocked: boolean; with: Member | null };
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
export const send = (id: string, text: string, prayer: boolean) => call<{ message: Message }>('POST', `/c/${id}`, { text, prayer });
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

export const inviteLink = (code: string) => `${location.origin}${at(`messages/join/${code}`)}`;
export const messageLink = (code: string) => `${location.origin}${at(`messages/u/${code}`)}`;
/** The code in a pasted invite or message link, or a bare code. */
export const codeFrom = (text: string) => (/([a-z0-9]{10})\s*\/?\s*$/.exec(text.trim().toLowerCase())?.[1] ?? null);

/** Unread messages, for the badge on Together. Asked once a minute while signed in. */
export const unread = $state({ count: 0 });

export async function refreshUnread() {
  if (accountState.status !== 'in') {
    unread.count = 0;
    return;
  }
  try {
    unread.count = (await call<{ unread: number }>('GET', '/unread')).unread;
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
  }, 60_000);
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
