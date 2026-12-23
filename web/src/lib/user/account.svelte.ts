// The optional account, on the site's side: sign up or in with a passkey or an
// email code, see or change what the account holds, and keep this device's
// notes in it. Nothing is asked of the server until
// the reader opens the Account section or has signed in before, so readers
// without an account send nothing. The session is an HttpOnly cookie that
// scripts here cannot read.
import { at } from '../base';
import { msg } from '../i18n/index.svelte';
import { syncState, syncNow, startAccountNotes, stopAccountNotes, turnOffEverywhere, whenSignedOut } from './sync.svelte';
import { codeCheck } from './syncwrap';

export interface AccountInfo {
  account: { id: string; name: string; colour: number; created: number; email?: string | null };
  syncLinked: boolean;
  passkeys: { id: string; label: string; created: number; used: number }[];
  /** Other sites that sign in to this account (Google for now). */
  identities?: { provider: string; subject: string; email: string | null; created: number; used: number }[];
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

/** Whether this device keeps its notes in the account (on unless turned off here). */
export const accountNotes = $state<{ on: boolean; busy: boolean }>({ on: true, busy: false });
const NOTES_OFF = 'b4l.notesOff';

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
msg('That way of signing in is not ready yet.');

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
  void stopAccountNotes();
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
    // In the app's own window the app has signed it in.
    flagged = localStorage.getItem(FLAG) === '1' || 'B4L' in globalThis;
  } catch {
    /* No storage. */
  }
  if (!flagged && !force) {
    accountState.status = 'out';
    return;
  }
  try {
    signedIn(await call('GET', ''));
    await notesAfterSignIn();
  } catch {
    if (accountState.status === 'unknown') accountState.status = 'out';
  }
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
    response = await (await webauthn()).startRegistration({ optionsJSON: o.options });
  } catch (e) {
    passkeyError(e);
  }
  signedIn(await call('POST', '/register/verify', { id: o.id, response, label: deviceLabel() }));
  await notesAfterSignIn();
}

export async function signIn() {
  const o = await call('POST', '/login/options', {});
  let response;
  try {
    response = await (await webauthn()).startAuthentication({ optionsJSON: o.options });
  } catch (e) {
    passkeyError(e);
  }
  signedIn(await call('POST', '/login/verify', { id: o.id, response, label: deviceLabel() }));
  await notesAfterSignIn();
}

export async function addPasskey() {
  const o = await call('POST', '/register/options', {});
  let response;
  try {
    response = await (await webauthn()).startRegistration({ optionsJSON: o.options });
  } catch (e) {
    passkeyError(e);
  }
  signedIn(await call('POST', '/register/verify', { id: o.id, response, label: deviceLabel() }));
}

/**
 * Keeps this device's notes in the account, unless turned off here. A sync
 * code this account carried before (the old locked sync) is synced one last
 * time and retired, since the account now keeps the notes itself.
 */
export async function notesAfterSignIn() {
  if (accountState.status !== 'in' || !accountState.info) return;
  try {
    accountNotes.on = localStorage.getItem(NOTES_OFF) !== '1';
  } catch {
    accountNotes.on = true;
  }
  if (!accountNotes.on) return;
  accountNotes.busy = true;
  try {
    if (syncState.mode === 'code' && accountState.info.syncLinked) {
      const { wraps } = (await call('GET', '/sync')) as { wraps: { check: string }[] };
      const here = await codeCheck(syncState.code);
      if (wraps.some((w) => w.check === here)) {
        await syncNow();
        if (syncState.state === 'done') {
          await turnOffEverywhere().catch(() => undefined);
          await call('DELETE', '/sync').catch(() => undefined);
        }
      }
    }
    await startAccountNotes(accountState.info.account.id);
  } finally {
    accountNotes.busy = false;
  }
}

/** Turns keeping notes in the account on or off for this device. Notes here stay either way. */
export async function setAccountNotes(on: boolean) {
  try {
    if (on) localStorage.removeItem(NOTES_OFF);
    else localStorage.setItem(NOTES_OFF, '1');
  } catch {
    /* Private mode: only for this visit. */
  }
  accountNotes.on = on;
  if (on) await notesAfterSignIn();
  else await stopAccountNotes();
}

whenSignedOut(() => signedOutHere());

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
  // This browser must not go on getting the account's notifications.
  await import('../live/notify.svelte').then((n) => n.stopPush()).catch(() => undefined);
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
  await notesAfterSignIn();
  return 'in';
}

/** Adds the address the code was sent to, to the account signed in here. */
export const addEmail = async (id: string, code: string) => signedIn(await call('POST', '/email/verify', { id, code }));
export const removeEmail = async () => signedIn(await call('DELETE', '/email'));

// Signing in with another site (worker/oauth.ts): the browser goes there and
// comes back to the Account page with what happened after the #.

/** The sites that can sign in here now, such as 'google'. */
export const otherSites = $state<{ ready: string[] }>({ ready: [] });

export const SITE_NAMES: Record<string, string> = { google: 'Google', facebook: 'Facebook', apple: 'Apple' };

export async function loadOtherSites() {
  try {
    otherSites.ready = ((await call('GET', '/oauth')).providers as string[]) ?? [];
  } catch {
    otherSites.ready = [];
  }
}

/** Goes to [site] to sign in, or (signed in) to add it as a way in. */
export async function signInWith(site: string, link = false) {
  const { url } = await call('POST', `/oauth/${site}/start`, { label: deviceLabel(), link });
  location.assign(url);
}

const RETURN_ERRORS: Record<string, string> = {
  cancelled: msg('Signing in was cancelled.'),
  expired: msg('That took too long. Try again.'),
  failed: msg('Signing in did not work. Try again.'),
  taken: msg('That account is already used to sign in to another account here.'),
};

/**
 * Reads what a return from another site left after the # and tidies it away:
 * signed in, a way in added, a new account that needs a name, or an error.
 */
export async function takeReturn(): Promise<{ finish?: { code: string; name: string }; error?: string; linked?: string } | null> {
  const hash = location.hash.slice(1);
  const m = hash.match(/^(signedin|linked|finish|signin)(?:=([A-Za-z0-9_-]{1,64}))?$/);
  if (!m) return null;
  history.replaceState(history.state, '', location.pathname + location.search);
  if (m[1] === 'signin') return { error: RETURN_ERRORS[m[2] ?? ''] ?? RETURN_ERRORS.failed };
  if (m[1] === 'finish' && m[2]) {
    const body = await call('POST', '/oauth/finish', { code: m[2] });
    if (!body.needName) {
      signedIn(body);
      await notesAfterSignIn();
      return {};
    }
    return { finish: { code: m[2], name: body.name ?? '' } };
  }
  await loadAccount(true);
  return m[1] === 'linked' ? { linked: SITE_NAMES[m[2] ?? ''] ?? '' } : {};
}

/** Makes the new account after signing in with another site. */
export async function finishWithSite(code: string, name: string, adult: boolean) {
  signedIn(await call('POST', '/oauth/finish', { code, name, adult, label: deviceLabel() }));
  await notesAfterSignIn();
}

export const removeSite = async (provider: string, subject: string) =>
  signedIn(await call('DELETE', `/identities/${encodeURIComponent(provider)}/${encodeURIComponent(subject)}`));
