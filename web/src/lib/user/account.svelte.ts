// The optional account, on the site's side: sign up or in with a passkey, and
// see or change what the account holds. Nothing is asked of the server until
// the reader opens the Account section or has signed in before, so readers
// without an account send nothing. The session is an HttpOnly cookie that
// scripts here cannot read.
import { at } from '../base';
import { msg } from '../i18n/index.svelte';
import { syncState, turnOn } from './sync.svelte';
import { PRF_SALT, fromB64url, lockCode, unlockCode, codeCheck } from './syncwrap';

export interface AccountInfo {
  account: { id: string; name: string; colour: number; created: number; email?: string | null };
  syncLinked: boolean;
  passkeys: { id: string; label: string; created: number; used: number }[];
  sessions: { id: string; label: string; created: number; seen: number; current: boolean }[];
}

/** The colours of the circle behind an account's initial. */
export const COLOURS = ['#c8a24a', '#7fa7c9', '#9cc08a', '#d48a7b', '#b49bd1', '#e0b872', '#7cc4b8', '#c98fae'];

/** Remembers only that this browser signed in, so the next visit asks the server. */
const FLAG = 'b4l.account';

export const accountState = $state<{ status: 'unknown' | 'out' | 'in' | 'unavailable'; info: AccountInfo | null }>({
  status: 'unknown',
  info: null,
});

/**
 * Sync carried by the account, as seen from this device: 'linked' (this device
 * syncs with the account's code), 'needCode' (the account has a code this
 * passkey cannot open: type it once), 'off' (the account carries no sync yet).
 */
export const accountSync = $state<{ state: 'unknown' | 'linked' | 'needCode' | 'off'; busy: boolean }>({ state: 'unknown', busy: false });

/** The passkey's sync secret from this visit's sign-in, kept only in memory. */
let secret: { passkey: string; value: Uint8Array } | null = null;

export const passkeysWork = () => typeof window !== 'undefined' && typeof window.PublicKeyCredential === 'function';

// The passkey helpers load only when someone signs up or in.
const webauthn = () => import('@simplewebauthn/browser');

export class AccountError extends Error {}

// What the server can answer (worker/account.ts), so the reader sees it in their language.
msg('Too many tries. Wait an hour and try again.');
msg('Too many changes. Wait an hour and try again.');
msg('Choose a name of 2 to 40 letters.');
msg('Accounts are for people aged 13 and over.');
msg('This account has as many passkeys as it can have.');
msg('That took too long. Try again.');
msg('Sign in again first.');
msg('The passkey could not be checked. Try again.');
msg('That passkey is already in use.');
msg('This passkey is not linked to an account here. It may have been removed.');
msg('This is the only way into your account, so it cannot be removed. Delete the account instead.');
msg('Email codes are not ready yet. Use a passkey for now.');
msg('Type a whole email address, such as name@example.com.');
msg('Too many codes. Wait an hour and try again.');
msg('The email could not be sent. Check the address and try again.');
msg('That code has run out. Ask for a new one.');
msg('Too many wrong codes. Ask for a new one.');
msg('That code is not right. Check it and try again.');
msg('That email is already used by another account.');
msg('This is the only way into your account, so it cannot be removed. Add a passkey first, or delete the account.');

async function call(method: string, path: string, body?: unknown): Promise<any> {
  let r: Response;
  try {
    r = await fetch(at(`api/account${path}`), {
      method,
      credentials: 'same-origin',
      headers: { 'x-b4l': '1', ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new AccountError(msg('This needs a connection. Try again when you are online.'));
  }
  const data = await r.json().catch(() => ({}));
  if (r.status === 401) {
    signedOutHere();
    throw new AccountError(data.error ?? msg('Not signed in.'));
  }
  if (r.status === 503) {
    accountState.status = 'unavailable';
    throw new AccountError(msg('Accounts are not ready yet.'));
  }
  if (!r.ok) throw new AccountError(data.error ?? msg('That did not work. Try again.'));
  return data;
}

function signedIn(info: AccountInfo) {
  accountState.info = info;
  accountState.status = 'in';
  try {
    localStorage.setItem(FLAG, '1');
  } catch {
    /* Private mode: fine. */
  }
}

function signedOutHere() {
  secret = null;
  accountSync.state = 'unknown';
  accountState.info = null;
  accountState.status = 'out';
  try {
    localStorage.removeItem(FLAG);
  } catch {
    /* Nothing to remove. */
  }
}

/** A name for this device in the list of signed-in devices. */
export function deviceLabel(ua = navigator.userAgent): string {
  const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'A browser';
  const system = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone or iPad' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'Mac' : /CrOS/.test(ua) ? 'Chromebook' : /Linux/.test(ua) ? 'Linux' : '';
  return system ? `${browser} on ${system}` : browser;
}

/** Asks the server who is signed in, if this browser signed in before (or [force]). */
export async function loadAccount(force = false) {
  let flagged = false;
  try {
    flagged = localStorage.getItem(FLAG) === '1';
  } catch {
    /* No storage. */
  }
  if (!flagged && !force) {
    accountState.status = 'out';
    return;
  }
  try {
    signedIn(await call('GET', ''));
    await syncAfterSignIn();
  } catch {
    if (accountState.status === 'unknown') accountState.status = 'out';
  }
}

/** Asks the passkey for its sync secret as well (PRF), in the browser's own form. */
function withPrf<T extends { publicKey?: { extensions?: Record<string, unknown> } }>(o: T): T {
  if (o.publicKey) o.publicKey.extensions = { ...(o.publicKey.extensions ?? {}), prf: { eval: { first: fromB64url(PRF_SALT) } } };
  return o;
}

/** Takes the sync secret out of a passkey's answer, so it is never sent anywhere. */
function takeSecret(response: { id: string; clientExtensionResults?: Record<string, any> }) {
  const prf = response.clientExtensionResults?.prf;
  const first = prf?.results?.first;
  if (first) secret = { passkey: response.id, value: ArrayBuffer.isView(first) ? new Uint8Array(first.buffer, first.byteOffset, first.byteLength).slice() : new Uint8Array(first) };
  if (prf) delete response.clientExtensionResults!.prf;
}

function passkeyError(e: unknown): never {
  if (e instanceof AccountError) throw e;
  const name = (e as { name?: string })?.name;
  if (name === 'NotAllowedError' || name === 'AbortError') throw new AccountError(msg('Cancelled.'));
  if (name === 'InvalidStateError') throw new AccountError(msg('This device already has a passkey for this account.'));
  throw new AccountError(msg('The passkey did not work here. Try again, or try another device.'));
}

export async function signUp(name: string, adult: boolean) {
  const o = await call('POST', '/register/options', { name, adult });
  let response;
  try {
    response = await (await webauthn()).startRegistration({ optionsJSON: o.options, overrideCreateOptions: withPrf as never });
  } catch (e) {
    passkeyError(e);
  }
  takeSecret(response as never);
  signedIn(await call('POST', '/register/verify', { id: o.id, response, label: deviceLabel() }));
  await syncAfterSignIn();
}

export async function signIn() {
  const o = await call('POST', '/login/options', {});
  let response;
  try {
    response = await (await webauthn()).startAuthentication({ optionsJSON: o.options, overrideGetOptions: withPrf as never });
  } catch (e) {
    passkeyError(e);
  }
  takeSecret(response as never);
  signedIn(await call('POST', '/login/verify', { id: o.id, response, label: deviceLabel() }));
  await syncAfterSignIn();
}

export async function addPasskey() {
  const o = await call('POST', '/register/options', {});
  let response;
  try {
    response = await (await webauthn()).startRegistration({ optionsJSON: o.options, overrideCreateOptions: withPrf as never });
  } catch (e) {
    passkeyError(e);
  }
  takeSecret(response as never);
  signedIn(await call('POST', '/register/verify', { id: o.id, response, label: deviceLabel() }));
  // The new passkey carries sync too, if this device syncs.
  if (accountSync.state === 'linked') await saveLink().catch(() => undefined);
}

/** Asks a passkey for its sync secret alone, when this visit has none yet. */
async function askSecret(): Promise<void> {
  const o = await call('POST', '/login/options', {});
  let response;
  try {
    response = await (await webauthn()).startAuthentication({ optionsJSON: o.options, overrideGetOptions: withPrf as never });
  } catch (e) {
    passkeyError(e);
  }
  takeSecret(response as never);
  if (!secret) throw new AccountError(msg('This passkey cannot carry sync. Type the sync code on each device instead, or add a passkey from another phone or computer.'));
}

/** Locks this device's sync code with the passkey's secret and keeps it with the account. */
async function saveLink() {
  if (!secret || !syncState.code) return;
  await call('PUT', '/sync', {
    passkey: secret.passkey,
    locked: await lockCode(secret.value, secret.passkey, syncState.code),
    check: await codeCheck(syncState.code),
  });
  accountSync.state = 'linked';
}

/** Works out where sync stands for this device and account, and joins up what it can by itself. */
export async function syncAfterSignIn() {
  if (accountState.status !== 'in') return;
  accountSync.busy = true;
  try {
    const { wraps } = (await call('GET', '/sync')) as { wraps: { passkey: string; locked: string; check: string }[] };
    const here = syncState.code ? await codeCheck(syncState.code) : null;
    if (!wraps.length) {
      // The account carries no sync yet: this device's sync becomes the
      // account's, turned on here first if need be, so signing in is all it takes.
      if (secret) {
        if (!syncState.code) await turnOn();
        await saveLink();
      } else accountSync.state = 'off';
      return;
    }
    if (here && wraps.some((w) => w.check === here)) {
      accountSync.state = 'linked';
      // This passkey has no copy yet: add one, so it can open sync elsewhere.
      if (secret && !wraps.some((w) => w.passkey === secret!.passkey)) await saveLink();
      return;
    }
    const mine = secret && wraps.find((w) => w.passkey === secret!.passkey);
    const code = mine && secret ? await unlockCode(secret.value, secret.passkey, mine.locked) : null;
    if (code) {
      // Join the account's sync. Everything on this device is kept and joined in.
      await turnOn(code);
      accountSync.state = 'linked';
    } else {
      accountSync.state = 'needCode';
    }
  } finally {
    accountSync.busy = false;
  }
}

/** Turns sync on for the account from this device (making a code if this device has none). */
export async function linkSync() {
  accountSync.busy = true;
  try {
    if (!secret) await askSecret();
    if (!syncState.code) await turnOn();
    await saveLink();
  } finally {
    accountSync.busy = false;
  }
}

/** Joins the account's sync with a code typed once, and lets this passkey open it next time. */
export async function joinAccountSync(typed: string) {
  accountSync.busy = true;
  try {
    await turnOn(typed);
    if (!secret) await askSecret().catch(() => undefined);
    if (secret) await saveLink();
    else accountSync.state = 'linked';
  } finally {
    accountSync.busy = false;
  }
}

/** Opens the account's sync with a passkey, when this visit's sign-in was from before. */
export async function unlockWithPasskey() {
  await askSecret();
  await syncAfterSignIn();
}

/** Sync was turned off on every device: the account stops carrying it. */
export async function syncTurnedOffEverywhere() {
  if (accountState.status !== 'in') return;
  await call('DELETE', '/sync').catch(() => undefined);
  accountSync.state = 'off';
}

export const rename = async (name: string) => signedIn(await call('PATCH', '', { name }));
export const setColour = async (colour: number) => signedIn(await call('PATCH', '', { colour }));
export const removePasskey = async (id: string) => signedIn(await call('DELETE', `/passkeys/${encodeURIComponent(id)}`));

export async function signOutDevice(id: string) {
  const current = accountState.info?.sessions.find((s) => s.current)?.id === id;
  const info = await call('DELETE', `/sessions/${encodeURIComponent(id)}`);
  if (current) signedOutHere();
  else signedIn(info);
}

export async function signOut() {
  await call('POST', '/logout', {}).catch(() => undefined);
  signedOutHere();
}

export async function downloadAccount() {
  const data = await call('GET', '/export');
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'branded-4-life-account.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

export async function deleteAccount() {
  await call('DELETE', '', { confirm: 'delete' });
  signedOutHere();
}

// Email codes: for people without a passkey, or to get back in after losing a
// phone. The address is kept only to send codes.

/** Whether the site can send email codes (it needs the email service's key). */
export const emailState = $state<{ ready: boolean }>({ ready: false });

export async function loadEmailReady() {
  try {
    emailState.ready = !!(await call('GET', '/email')).ready;
  } catch {
    emailState.ready = false;
  }
}

/** Sends a 6-digit code to [email]; gives the id to check it with. */
export async function sendEmailCode(email: string, language: string): Promise<string> {
  return (await call('POST', '/email/start', { email, lang: language })).id;
}

/**
 * Signs in (or, with [name], makes the account) with the code from the email.
 * 'needName' when no account has this address yet.
 */
export async function signInWithCode(id: string, code: string, name?: string, adult?: boolean): Promise<'in' | 'needName'> {
  const body = await call('POST', '/email/verify', { id, code, label: deviceLabel(), ...(name === undefined ? {} : { name, adult }) });
  if (body.needName) return 'needName';
  signedIn(body);
  await syncAfterSignIn();
  return 'in';
}

/** Adds the address the code was sent to, to the account signed in here. */
export const addEmail = async (id: string, code: string) => signedIn(await call('POST', '/email/verify', { id, code }));
export const removeEmail = async () => signedIn(await call('DELETE', '/email'));
