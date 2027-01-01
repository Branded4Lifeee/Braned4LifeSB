// Notifications in this browser: asking for them, choosing which, and stopping
// them (worker/push.ts; shown by sw/sw.js). In the app, the app does this.
import { at } from '../base';
import { msg } from '../i18n/msg';
import { ask } from './api';

export interface Prefs { messages: boolean; groups: boolean; nudges: boolean; hour: boolean; admin: boolean }
export const push = $state({ on: false, blocked: false, admin: false, prefs: { messages: true, groups: true, nudges: true, hour: false, admin: true } as Prefs });

export const canPush = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const worker = async () => (await navigator.serviceWorker.getRegistration(at(''))) ?? null;

export async function loadPush() {
  const got = await ask<{ prefs: Prefs; admin?: boolean }>('GET', 'push');
  push.admin = !!got.admin;
  push.prefs = got.prefs;
  if (!canPush()) return;
  push.blocked = Notification.permission === 'denied';
  push.on = Notification.permission === 'granted' && !!(await (await worker())?.pushManager.getSubscription());
}

/** Call this in the tap: browsers ask for permission only then. */
export async function startPush() {
  if ((await Notification.requestPermission()) !== 'granted') {
    push.blocked = Notification.permission === 'denied';
    return;
  }
  const reg = await worker();
  if (!reg) throw new Error(msg('This browser cannot get notifications.'));
  const { key } = await ask<{ key: string }>('GET', 'push');
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }));
  const { endpoint, keys } = sub.toJSON();
  await ask('PUT', 'push/device', { kind: 'web', address: endpoint, p256dh: keys?.p256dh, auth: keys?.auth });
  await savePrefs({});
  push.on = true;
}

export async function stopPush() {
  if (!canPush()) return;
  const sub = await (await worker())?.pushManager.getSubscription();
  if (sub) {
    await ask('DELETE', 'push/device', { address: sub.endpoint }).catch(() => {});
    await sub.unsubscribe();
  }
  push.on = false;
}

export async function savePrefs(change: Partial<Prefs>) {
  push.prefs = (await ask<{ prefs: Prefs }>('PATCH', 'push', { ...change, zone: -new Date().getTimezoneOffset() })).prefs;
}

/** Sends a test notification to every device of yours, and says what each push service answered. */
export const testPush = () => ask<{ phone: boolean; results: { kind: 'web' | 'fcm'; answer: string }[] }>('POST', 'push/test', {});
