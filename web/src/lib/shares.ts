// Share links on branded4life.net (/s/<id>, worker/shares.ts). Making one needs
// no account: the edit key that comes back is kept on this device, so the
// person who shared can change or delete it later.
import { at } from './base';
import { getValue, setValue } from './user/store';
import { msg } from './i18n/msg';

export type ShareKind = 'study' | 'plan' | 'verse' | 'pack' | 'sermon' | 'friend' | 'list' | 'notes' | 'service' | 'check' | 'wall' | 'prayer';
export interface Share<B = unknown> {
  id: string;
  kind: ShareKind;
  title: string;
  body: B;
  made: number;
  changed: number;
}
export interface Made {
  id: string;
  url: string;
  editKey: string;
}

const api = (path = '') => at(`api/shares${path}`);
const KEYS = 'shareKeys';

async function problem(r: Response, fallback: string): Promise<never> {
  const said = ((await r.json().catch(() => null)) as { error?: string } | null)?.error;
  throw new Error(said ?? fallback);
}

/** Puts something up under a new /s/ link. */
export async function makeShare(kind: ShareKind, title: string, body: unknown): Promise<Made> {
  let r: Response;
  try {
    r = await fetch(api(), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind, title, body }) });
  } catch {
    throw new Error(msg('Could not make the link. Check the connection and try again.'));
  }
  if (!r.ok) await problem(r, msg('Could not make the link. Check the connection and try again.'));
  const made = (await r.json()) as Made;
  const keys = (await getValue<Record<string, string>>(KEYS)) ?? {};
  await setValue(KEYS, { ...keys, [made.id]: made.editKey });
  return made;
}

export async function fetchShare<B = unknown>(id: string): Promise<Share<B>> {
  let r: Response;
  try {
    r = await fetch(api(`/${id}`));
  } catch {
    throw new Error(msg('Could not open the link. Check the connection and try again.'));
  }
  if (r.status === 404) throw new Error(msg('There is nothing shared at this link.'));
  if (!r.ok || !r.headers.get('content-type')?.includes('json')) throw new Error(msg('Could not open the link. Check the connection and try again.'));
  return (await r.json()) as Share<B>;
}

/** Whether this device made the share, and so can change or delete it. */
export const canEdit = async (id: string) => !!((await getValue<Record<string, string>>(KEYS)) ?? {})[id];

async function edit(id: string, method: 'PUT' | 'DELETE', body?: unknown) {
  const key = ((await getValue<Record<string, string>>(KEYS)) ?? {})[id];
  if (!key) throw new Error(msg('Only the person who shared this can change it.'));
  const r = await fetch(api(`/${id}`), {
    method,
    headers: { authorization: `Bearer ${key}`, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok && r.status !== 404) await problem(r, msg('Could not change the link. Check the connection and try again.'));
}

export const updateShare = (id: string, kind: ShareKind, title: string, body: unknown) => edit(id, 'PUT', { kind, title, body });

export async function deleteShare(id: string) {
  await edit(id, 'DELETE');
  const keys = (await getValue<Record<string, string>>(KEYS)) ?? {};
  delete keys[id];
  await setValue(KEYS, keys);
}

/** The /s/ id in a pasted link, or null. */
export const shareIdFrom = (text: string) => /\/s\/([a-z0-9]{10})\b/.exec(text)?.[1] ?? (/^\s*([a-z0-9]{10})\s*$/.exec(text)?.[1] ?? null);

// The public gallery (worker/public.ts): a study shared by link can also be
// listed there for anyone to find. Which links this device listed is kept in kv.
export interface Listed {
  id: string;
  title: string;
  intro: string;
  steps: number;
  books: string;
  published: number;
  follows: number;
}
const LISTED = 'publicListed';
const gallery = (path = '') => at(`api/public${path}`);

export async function listPublic(q = '', sort: 'new' | 'popular' = 'new', from = 0): Promise<{ studies: Listed[]; more: boolean }> {
  const query = new URLSearchParams({ sort, from: String(from), ...(q.trim() ? { q: q.trim() } : {}) });
  let r: Response;
  try {
    r = await fetch(gallery(`?${query}`));
  } catch {
    throw new Error(msg('Could not open the gallery. Check the connection and try again.'));
  }
  if (!r.ok || !r.headers.get('content-type')?.includes('json')) await problem(r, msg('Could not open the gallery. Check the connection and try again.'));
  return (await r.json()) as { studies: Listed[]; more: boolean };
}

export const isListed = async (id: string) => !!((await getValue<Record<string, boolean>>(LISTED)) ?? {})[id];

/** Lists a study's link in the public gallery, or takes it off. */
export async function setListed(id: string, on: boolean) {
  const key = ((await getValue<Record<string, string>>(KEYS)) ?? {})[id];
  if (!key) throw new Error(msg('Only the person who shared this can change it.'));
  let r: Response;
  try {
    r = await fetch(gallery(`/${id}`), { method: on ? 'POST' : 'DELETE', headers: { authorization: `Bearer ${key}` } });
  } catch {
    throw new Error(msg('Could not change the link. Check the connection and try again.'));
  }
  if (!r.ok && !(r.status === 404 && !on)) await problem(r, msg('Could not change the link. Check the connection and try again.'));
  const listed = (await getValue<Record<string, boolean>>(LISTED)) ?? {};
  if (on) listed[id] = true;
  else delete listed[id];
  await setValue(LISTED, listed);
}

/** Counts a follow, or a report, of a listed study. Quiet if it fails. */
export const markPublic = (id: string, what: 'follow' | 'report') => fetch(gallery(`/${id}/${what}`), { method: 'POST' }).then((r) => r.ok, () => false);
