// Sync between devices. Each device keeps its own work in IndexedDB as always;
// sync fetches the copy on the server, joins it with the work here
// (merge.ts), sends the joined copy back if it differs, and saves the joined
// copy here. It runs when the app opens, a few seconds after each change, when
// the tab comes back into view and every few minutes while it is open. Only
// one tab syncs at a time. With no connection it waits and tries again later:
// everything keeps being saved on the device as usual.
//
// The copy is kept one of two ways: in the reader's account (signed in), or,
// without an account, locked with a sync code typed on each device.

import { msg } from '../i18n/msg';
import { readBackup, writeBackup, BackupError } from './backup';
import { mergeSync, sameWork, EMPTY } from './merge';
import { deriveKeys, lock, unlock, newCode, parseCode, formatCode, SyncCodeError, type SyncKeys } from './synccode';
import { getValue, setQuiet as setValue, makeBackup, applySynced, onChange, snapshot, restoreBackup } from './store';
import { at } from '../base';

export type SyncState = 'off' | 'syncing' | 'done' | 'offline' | 'failed';

export const syncState = $state({
  state: 'off' as SyncState,
  /** Where the copy is kept: in the account, with a sync code, or nowhere. */
  mode: 'off' as 'off' | 'account' | 'code',
  code: '',
  /** When the last sync finished. */
  last: 0,
  message: '',
  /** Notes changed on both devices since the last sync, kept both ways. */
  joined: 0,
});

const API = () => at('api/sync/');
const EVERY = 5 * 60 * 1000;
const AFTER_CHANGE = 4000;

/** Where the copy on the server is kept, and how to reach it. */
interface Remote {
  fetch(): Promise<{ text: string | null; etag: string | null }>;
  /** Sends [text]; false when another device saved first. */
  send(text: string, etag: string | null): Promise<boolean>;
  old(): Promise<{ at: number; size: number }[]>;
  oldCopy(when: number): Promise<string>;
}

let remote: Remote | null = null;
let keys: SyncKeys | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let running: Promise<void> | null = null;
let again = false;
let applying = false;
let started = false;

export class SyncError extends Error {}
class Gone extends Error {}

function headers(k: SyncKeys, extra: Record<string, string> = {}) {
  return { authorization: `Bearer ${k.auth}`, ...extra };
}

async function fetchCopy(k: SyncKeys): Promise<{ text: string | null; etag: string | null }> {
  const r = await fetch(`${API()}${k.id}`, { headers: headers(k), cache: 'no-store' });
  if (r.status === 404) return { text: null, etag: null };
  if (r.status === 410) throw new Gone();
  if (r.status === 401 || r.status === 403) throw new SyncError(msg('This sync code is not accepted any more. Sync may have been turned off on another device.'));
  if (!r.ok) throw new SyncError(msg('The sync server could not be reached.'));
  const env = await unlock(k, new Uint8Array(await r.arrayBuffer()));
  return { text: env.backup, etag: r.headers.get('etag') };
}

/** Sends [text]; false when another device saved first. */
async function sendCopy(k: SyncKeys, text: string, etag: string | null): Promise<boolean> {
  const body = await lock(k, text);
  const r = await fetch(`${API()}${k.id}`, {
    method: 'PUT',
    headers: headers(k, etag ? { 'if-match': etag } : { 'if-none-match': '*' }),
    body: body as BodyInit,
  });
  if (r.status === 412) return false;
  if (r.status === 410) throw new Gone();
  if (r.status === 413) throw new SyncError(msg('There is too much to sync. Save a backup file instead.'));
  if (r.status === 401 || r.status === 403) throw new SyncError(msg('This sync code is not accepted any more. Sync may have been turned off on another device.'));
  if (!r.ok) throw new SyncError(msg('The sync server could not be reached.'));
  return true;
}

function codeRemote(k: SyncKeys): Remote {
  return {
    fetch: () => fetchCopy(k),
    send: (text, etag) => sendCopy(k, text, etag),
    async old() {
      const r = await fetch(`${API()}${k.id}/old`, { headers: headers(k), cache: 'no-store' });
      if (!r.ok) return [];
      return ((await r.json()) as { copies: { at: number; size: number }[] }).copies;
    },
    async oldCopy(when) {
      const r = await fetch(`${API()}${k.id}/old/${String(when).padStart(13, '0')}`, { headers: headers(k), cache: 'no-store' });
      if (!r.ok) throw new SyncError(msg('That copy could not be fetched.'));
      return (await unlock(k, new Uint8Array(await r.arrayBuffer()))).backup;
    },
  };
}

// Notes kept in the account: sent gzipped, with the account's session cookie.
const NOTES = () => at('api/account/notes');

async function gzip(text: string): Promise<Uint8Array> {
  return new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
}
async function gunzip(bytes: ArrayBuffer): Promise<string> {
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}

/** The account was signed out elsewhere: sync stops here and the account page asks to sign in. */
export class SignedOut extends Error {}

async function notesCall(path: string, init: RequestInit = {}): Promise<Response> {
  const r = await fetch(`${NOTES()}${path}`, { credentials: 'same-origin', cache: 'no-store', ...init, headers: { 'x-b4l': '1', ...(init.headers ?? {}) } });
  if (r.status === 401) throw new SignedOut(msg('Sign in again to keep your notes in your account.'));
  return r;
}

const accountRemote: Remote = {
  async fetch() {
    const r = await notesCall('');
    if (r.status === 404) return { text: null, etag: null };
    if (!r.ok) throw new SyncError(msg('The sync server could not be reached.'));
    return { text: await gunzip(await r.arrayBuffer()), etag: r.headers.get('etag') };
  },
  async send(text, etag) {
    const r = await notesCall('', { method: 'PUT', headers: etag ? { 'if-match': etag } : { 'if-none-match': '*' }, body: (await gzip(text)) as BodyInit });
    if (r.status === 412) return false;
    if (r.status === 413) throw new SyncError(msg('There is too much to sync. Save a backup file instead.'));
    if (!r.ok) throw new SyncError(msg('The sync server could not be reached.'));
    return true;
  },
  async old() {
    const r = await notesCall('/old');
    if (!r.ok) return [];
    return ((await r.json()) as { copies: { at: number; size: number }[] }).copies;
  },
  async oldCopy(when) {
    const r = await notesCall(`/old/${String(when).padStart(13, '0')}`);
    if (!r.ok) throw new SyncError(msg('That copy could not be fetched.'));
    return gunzip(await r.arrayBuffer());
  },
};

/** One full sync: fetch, join, send, save here. Tries again if another device or tab got in first. */
async function syncOnce(k: Remote): Promise<number> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const localText = await makeBackup();
    const baseText = await getValue<string>('sync.base');
    const remote = await k.fetch();
    const local = readBackup(localText);
    const base = baseText ? readBackup(baseText) : EMPTY;
    const theirs = remote.text ? readBackup(remote.text) : EMPTY;
    const { data, conflicts } = mergeSync(base, local, theirs);
    const mergedText = writeBackup(data);
    if (!remote.text || !sameWork(data, theirs)) {
      if (!(await k.send(mergedText, remote.etag))) continue;
    }
    if (!sameWork(data, local)) await snapshot('Before syncing').catch(() => {});
    applying = true;
    let saved: boolean;
    try {
      saved = await applySynced(localText, data, remote.text && sameWork(data, theirs) ? remote.text : mergedText);
    } finally {
      applying = false;
    }
    if (saved) return conflicts;
    // Something was changed here while the network was busy. What was read
    // here is now part of the server's copy, so it is the right base for
    // joining that change in.
    await setValue('sync.base', localText);
  }
  throw new SyncError(msg('Sync was busy. It will try again soon.'));
}

async function withLock(fn: () => Promise<void>) {
  const locks = (navigator as Navigator & { locks?: LockManager }).locks;
  if (locks) await locks.request('b4l-sync', fn);
  else await fn();
}

/** Syncs now (or right after the sync already running). */
export function syncNow(): Promise<void> {
  if (!remote) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      const k = remote;
      if (!k) break;
      syncState.state = 'syncing';
      try {
        await withLock(async () => {
          const joined = await syncOnce(k);
          if (joined) syncState.joined += joined;
        });
        syncState.state = 'done';
        syncState.last = Date.now();
        syncState.message = '';
        await setValue('sync.last', syncState.last);
      } catch (e) {
        if (e instanceof SignedOut) {
          await stopAccountNotes();
          syncState.message = e.message;
          onSignedOut?.();
          break;
        }
        if (e instanceof Gone) {
          await turnOffHere();
          syncState.message = msg('Sync was turned off on another device. Everything here is kept on this device.');
          break;
        }
        if (!navigator.onLine || e instanceof TypeError) {
          syncState.state = 'offline';
          syncState.message = msg('No connection. Your work is saved here and syncs when you are back online.');
        } else {
          syncState.state = 'failed';
          syncState.message = e instanceof SyncError || e instanceof SyncCodeError || e instanceof BackupError ? e.message : msg('Sync failed. It will try again soon.');
        }
      }
    } while (again && remote);
    running = null;
    schedule(EVERY);
  })();
  return running;
}

function schedule(ms: number) {
  if (timer) clearTimeout(timer);
  if (remote) timer = setTimeout(() => void syncNow(), ms);
}

function startLoop() {
  if (started) return;
  started = true;
  if (typeof document === 'undefined') return;
  onChange(() => {
    if (applying || !remote) return;
    if (running) again = true;
    else schedule(AFTER_CHANGE);
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && remote && Date.now() - syncState.last > 30_000) void syncNow();
  });
  addEventListener('online', () => remote && void syncNow());
}

/** Starts sync on this device if it was set up. Call once when the app opens. */
export async function startSync() {
  const code = await getValue<string>('sync.code');
  syncState.last = (await getValue<number>('sync.last')) ?? 0;
  if (!code) return;
  try {
    keys = await deriveKeys(code);
  } catch {
    return;
  }
  syncState.code = code;
  syncState.mode = 'code';
  remote = codeRemote(keys);
  startLoop();
  await syncNow();
}

/** Turns sync on with a new code (first device) or a code from another device. */
export async function turnOn(typed?: string) {
  const code = typed ? formatCode(parseCode(typed)) : newCode();
  const k = await deriveKeys(code);
  // Joining: check the code finds a copy before saving it, so a typo is caught.
  if (typed) {
    const r = await fetch(`${API()}${k.id}`, { method: 'HEAD', headers: headers(k), cache: 'no-store' }).catch(() => null);
    if (!r) throw new SyncError(msg('No connection. Connect to the internet to join.'));
    if (r.status === 410) throw new SyncError(msg('Sync with that code was turned off. Make a new code on the other device.'));
    if (r.status === 404) throw new SyncError(msg('Nothing is synced with that code yet. Check it, or turn sync on on the other device first.'));
    if (!r.ok) throw new SyncError(msg('That code is not accepted.'));
  }
  await snapshot('Before turning sync on', true);
  // A new pairing starts from nothing agreed, so nothing here is lost.
  await setValue('sync.base', '');
  await setValue('sync.code', code);
  await setValue('sync.account', '');
  keys = k;
  remote = codeRemote(k);
  syncState.mode = 'code';
  syncState.code = code;
  syncState.joined = 0;
  startLoop();
  await syncNow();
}

/** Stops syncing on this device. Work here and on other devices stays. */
export async function turnOffHere() {
  if (syncState.mode !== 'code') return;
  keys = null;
  remote = null;
  if (timer) clearTimeout(timer);
  await setValue('sync.code', '');
  await setValue('sync.base', '');
  syncState.code = '';
  syncState.mode = 'off';
  syncState.state = 'off';
  syncState.message = '';
}

/** Told when the account turns out to be signed out while syncing. */
let onSignedOut: (() => void) | null = null;
export const whenSignedOut = (fn: () => void) => (onSignedOut = fn);

/**
 * Keeps this device's notes in the signed-in account [user]. A sync code in
 * use here is synced one last time first, so everything it brought is joined
 * in, then stops here. Nothing on the device is lost: the first sync joins
 * the device's work with the account's.
 */
export async function startAccountNotes(user: string) {
  if (syncState.mode === 'account' && remote) return syncNow();
  if (syncState.mode === 'code') {
    await syncNow();
    await turnOffHere();
  }
  // A different account (or none before) starts from nothing agreed, so
  // nothing here is lost.
  if ((await getValue<string>('sync.account')) !== user) {
    await snapshot('Before keeping notes in the account', true).catch(() => {});
    await setValue('sync.base', '');
    await setValue('sync.account', user);
  }
  remote = accountRemote;
  syncState.mode = 'account';
  syncState.joined = 0;
  syncState.message = '';
  startLoop();
  await syncNow();
}

/** Stops keeping notes in the account on this device (signed out, or turned off here). Notes here stay. */
export async function stopAccountNotes() {
  if (syncState.mode !== 'account') return;
  remote = null;
  if (timer) clearTimeout(timer);
  await setValue('sync.account', '');
  await setValue('sync.base', '');
  syncState.mode = 'off';
  syncState.state = 'off';
}

/** Deletes the server's copy, so no device syncs with this code again. */
export async function turnOffEverywhere() {
  if (keys) {
    const r = await fetch(`${API()}${keys.id}`, { method: 'DELETE', headers: headers(keys) });
    if (!r.ok) throw new SyncError(msg('The copy on the server could not be deleted. Try again with a connection.'));
  }
  await turnOffHere();
}

/** The earlier copies the server keeps, newest first. */
export async function earlierCopies(): Promise<{ at: number; size: number }[]> {
  return remote ? remote.old() : [];
}

/** Adds what an earlier copy holds back in, as restoring a backup does (nothing here is removed). */
export async function bringBack(when: number) {
  if (!remote) return null;
  return restoreBackup(await remote.oldCopy(when));
}

/** The link that opens sync on another device, with the code after # (never sent to the server). */
export function syncLink(code: string): string {
  return `${location.origin}${at('mine')}#sync=${code}`;
}
