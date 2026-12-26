// "Something's wrong": what a problem report holds, and sending it
// (worker/problems.ts, notes/BESIDE.md). The last few errors are kept on this
// device only, without anything someone wrote, and go nowhere until the person
// has seen them and taps Send.
import { at } from './base';
import { msg } from './i18n/msg';
import { ask, inApp } from './live/api';

const KEY = 'b4l.errors';
const MOST = 5;

export const report = $state({ open: false, page: '', /** A page or part that did not load. */ stuck: false, /** The connection went; the page opens by itself when it is back. */ waits: false });

/** An error as kept: its first lines, with quoted words and addresses taken out. */
export function plainError(e: unknown): string {
  // What could not be read as data can be the reader's own words.
  if (e instanceof SyntaxError) return 'SyntaxError: unreadable data';
  const words = e instanceof Error ? `${e.name}: ${e.message}\n${(e.stack ?? '').split('\n').slice(0, 5).join('\n')}` : String(e);
  return words
    .replace(/(["“‘`]).{12,}?["”’`]/g, '“…”')
    .replace(/https?:\/\/[^\s)]*\/([\w.-]+)/g, '$1')
    .replace(/\?[^\s:)]*/g, '')
    .slice(0, 500);
}

export function lastErrors(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(-MOST) : [];
  } catch {
    return [];
  }
}

function keep(e: unknown) {
  const line = plainError(e);
  // Closing a request or a share sheet is no problem.
  if (!line || /AbortError|NotAllowedError|ResizeObserver/.test(line)) return;
  const all = lastErrors().filter((x) => x !== line);
  try {
    localStorage.setItem(KEY, JSON.stringify([...all, line].slice(-MOST)));
  } catch {
    /* No storage. */
  }
}

const PART = /dynamically imported module|Importing a module script failed|error loading dynamically/i;

export function watchErrors() {
  addEventListener('error', (e) => e.error && keep(e.error));
  addEventListener('unhandledrejection', (e) => {
    keep(e.reason);
    if (!PART.test(String((e.reason as Error)?.message ?? e.reason))) return;
    if (navigator.onLine) report.stuck = true;
    else report.waits = true;
  });
  addEventListener('online', () => report.waits && location.reload());
}

/** The page's address without what is private in it: which conversation, group, link or search. */
export function plainPage(path: string): string {
  const rest = path.replace(at(''), '').replace(/^\//, '');
  const [first, second = ''] = rest.split('/');
  if (['messages', 'group', 'shared', 's'].includes(first)) return first;
  if (first === 'live') return second ? `live/${second.split('-')[0]}` : 'live';
  return rest.slice(0, 80) || 'today';
}

export function openReport() {
  report.page = plainPage(location.pathname);
  report.stuck = false;
  report.open = true;
}

/** Which build this is, from the name of its main file. */
export const version = () => /index-([\w-]+)\.js/.exec([...document.scripts].map((s) => s.src).join(' '))?.[1] ?? 'web';
export const phone = () => `${navigator.userAgent.slice(0, 160)} · ${innerWidth}×${innerHeight}${inApp ? ' · in the app' : ''}`;

/** A picture made small enough to send, as base64 JPEG. */
export async function smallShot(file: Blob): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bitmap.width * scale);
  c.height = Math.round(bitmap.height * scale);
  c.getContext('2d')!.drawImage(bitmap, 0, 0, c.width, c.height);
  bitmap.close();
  return c.toDataURL('image/jpeg', 0.8).split(',')[1];
}

msg('Thank you. That is all we can take from here today.');
msg('That picture is too big. Send it without the picture.');

export const sendReport = (words: string, errors: string[], shot: string) => ask('POST', 'problems', { app: 'web', version: version(), page: report.page, phone: phone(), words, errors, shot });
