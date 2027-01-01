// One open room as this device sees it (notes/OPENROOMS.md): what was written,
// what is waiting to be sent, and the line that says at once when something
// changes. Without that line it asks again every 15 seconds.
import { at } from '../base';
import { msg } from '../i18n/msg';
import { accountState } from '../user/account.svelte';
import { ask } from './api';
import { isDay, shift, type STANDING } from './openrooms';
import type { Post } from '../../../worker/open';

export type { Post };
export interface RoomLine { room: string; posts: number; top: number; last: { text: string; at: number; name: string } | null }

// What the server can answer (worker/open.ts).
msg('The open rooms are not on yet.');
msg('There is no such room.');
msg('Sign in to write here.');
msg('You can no longer write in the open rooms.');
msg('To keep everyone safe, leave out links, email addresses and phone numbers here.');

export const NAMES: Record<(typeof STANDING)[number], [string, string]> = {
  prayer: [msg('Pray for each other'), msg('Ask for prayer, or pray for someone who asked')],
  questions: [msg('Questions and answers'), msg('Ask what puzzles you, answer what you can')],
};
/** One for each day, in turn. */
export const PROMPTS = [
  msg('Which verse stayed with you, and why?'),
  msg('What does this chapter show you about God?'),
  msg('What was hard to understand?'),
  msg('What will you do differently today because of it?'),
  msg('Who would you have been in this chapter?'),
  msg('What would you like to thank God for after reading it?'),
  msg('Which words would you send to a friend today?'),
];

const read = <T>(key: string, none: T): T => {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? 'null') as T) ?? none;
  } catch {
    return none;
  }
};
const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode */
  }
};

const SEEN = 'b4l.openSeen';
/** The newest post this device has shown in a room. */
export const seenIn = (room: string) => read<Record<string, number>>(SEEN, {})[room] ?? 0;
function saw(room: string, n: number) {
  const all = read<Record<string, number>>(SEEN, {});
  if (n <= (all[room] ?? 0)) return;
  all[room] = n;
  // Days more than two months old need no mark.
  const days = Object.keys(all).filter(isDay).sort();
  const old = days.length ? shift(days.at(-1)!, -60) : '';
  write(SEEN, Object.fromEntries(Object.entries(all).filter(([k]) => !isDay(k) || k >= old)));
}

export const openRooms = (day: string) => ask<{ rooms: RoomLine[]; read: number }>('GET', `open?day=${day}`);

interface Waiting { key: string; text: string; re: { n: number; name: string; text: string } | null; at: number; failed: string }

export class OpenTalk {
  posts: Post[] = $state([]);
  waiting: Waiting[] = $state([]);
  loaded = $state(false);
  more = $state(false);
  admin = $state(false);
  read = $state(0);
  iRead = $state(false);
  here = $state(1);
  live = $state(false);
  online = $state(navigator.onLine);
  problem = $state('');
  /** Posts that came while the room was open. */
  fresh: Set<number> = $state.raw(new Set<number>());
  /** What had been read here before this visit. */
  readonly before: number;

  private ws: WebSocket | null = null;
  private tries = 0;
  /** The newest post the server has listed; one's own newest may be further on. */
  private last = 0;
  private asking: Promise<void> | null = null;
  private again = false;
  private sending = false;
  private closed = false;
  private retry: ReturnType<typeof setTimeout> | undefined;
  private timer: ReturnType<typeof setInterval>;
  private readonly box: string;

  constructor(readonly room: string, private arrived: (many: number) => void) {
    // Each account's own: someone else may have used this browser.
    this.box = `b4l.openOut.${accountState.info?.account.id ?? ''}.${room}`;
    this.before = seenIn(room);
    this.waiting = read<Waiting[]>(this.box, []);
    this.timer = setInterval(() => {
      if (this.live) this.ws?.send('ping');
      else if (!document.hidden) void this.pull();
      if (this.waiting.some((w) => !w.failed)) void this.flush();
    }, 15_000);
    document.addEventListener('visibilitychange', this.woke);
    addEventListener('online', this.woke);
    addEventListener('offline', this.cut);
    this.connect();
    void this.pull(true).then(() => this.flush());
  }

  close() {
    this.closed = true;
    clearInterval(this.timer);
    clearTimeout(this.retry);
    document.removeEventListener('visibilitychange', this.woke);
    removeEventListener('online', this.woke);
    removeEventListener('offline', this.cut);
    this.ws?.close();
  }

  private cut = () => (this.online = false);
  private woke = () => {
    this.online = navigator.onLine;
    if (document.hidden) return;
    if (this.posts.length) saw(this.room, this.posts.at(-1)!.n);
    if (!this.live) {
      clearTimeout(this.retry);
      this.tries = 0;
      this.connect();
    }
    void this.pull(true);
    void this.flush();
  };

  private connect() {
    if (this.closed || (this.ws && this.ws.readyState <= 1)) return;
    const ws = new WebSocket(`${location.origin.replace(/^http/, 'ws')}${at(`api/open/${this.room}/live`)}`);
    this.ws = ws;
    ws.onopen = () => {
      if (this.tries) void this.pull(true);
      this.tries = 0;
      this.live = true;
    };
    ws.onmessage = (e) => {
      if (e.data === 'pong') return;
      const m = JSON.parse(String(e.data)) as { t: string; n?: number; here?: number; amens?: number; user?: string };
      if (m.t === 'here') this.here = m.here ?? 1;
      else if (m.t === 'new') void this.pull();
      else if (m.t === 'gone') this.posts = this.posts.filter((p) => p.n !== m.n && p.from.id !== m.user);
      else if (m.t === 'amen') {
        const p = this.posts.find((x) => x.n === m.n);
        if (p) p.amens = m.amens ?? p.amens;
      }
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.live = false;
      this.here = 1;
      if (!this.closed) this.retry = setTimeout(() => this.connect(), Math.min(30_000, 1000 * 2 ** this.tries++) + Math.random() * 1000);
    };
  }

  /** What is new; [whole]: the newest page again, so what was taken back goes too. */
  pull(whole = false): Promise<void> {
    if (this.asking) {
      this.again = true;
      return this.asking;
    }
    this.asking = this.get(whole || !this.loaded).finally(() => {
      this.asking = null;
      if (this.again && !this.closed) {
        this.again = false;
        void this.pull();
      }
    });
    return this.asking;
  }

  private async get(whole: boolean) {
    try {
      const got = await ask<{ posts: Post[]; more: boolean; read?: number; iRead?: boolean; admin?: boolean }>('GET', `open/${this.room}${whole ? '' : `?after=${this.last}`}`);
      if (this.closed) return;
      const first = !this.loaded;
      const had = new Set(this.posts.map((p) => p.n));
      const come = got.posts.filter((p) => !had.has(p.n));
      if (whole) {
        this.read = got.read ?? 0;
        this.iRead = got.iRead ?? false;
        this.admin = got.admin ?? false;
        // Earlier pages already opened stay, unless there is a gap between them and the newest.
        const from = got.posts[0]?.n ?? Infinity;
        const older = this.posts.filter((p) => p.n < from);
        const joined = !got.more || got.posts.some((p) => had.has(p.n));
        if (first || !joined || !older.length) this.more = got.more;
        this.posts = [...(got.more && joined ? older : []), ...got.posts];
      } else {
        if (got.more) this.again = true;
        this.posts = [...this.posts.filter((p) => !got.posts.some((x) => x.n === p.n)), ...got.posts].sort((a, b) => a.n - b.n);
      }
      // Mine that arrived, though the answer has not come back yet, no longer wait.
      const arrived = new Set(got.posts.map((p) => p.key));
      if (this.waiting.some((w) => arrived.has(w.key))) {
        this.waiting = this.waiting.filter((w) => !arrived.has(w.key));
        this.keep();
      }
      this.last = Math.max(this.last, got.posts.at(-1)?.n ?? 0);
      this.loaded = true;
      this.problem = '';
      if (!document.hidden && this.posts.length) saw(this.room, this.posts.at(-1)!.n);
      const others = come.filter((p) => !p.mine);
      if (!first && come.length) this.fresh = new Set(come.map((p) => p.n));
      this.arrived(first ? -1 : others.length);
    } catch (e) {
      if (!this.loaded) this.problem = (e as Error).message;
    }
  }

  async earlier() {
    const from = this.posts[0]?.n;
    if (!from) return;
    try {
      const got = await ask<{ posts: Post[]; more: boolean }>('GET', `open/${this.room}?before=${from}`);
      this.posts = [...got.posts.filter((p) => p.n < from), ...this.posts];
      this.more = got.more;
    } catch (e) {
      this.problem = (e as Error).message;
    }
  }

  private keep() {
    write(this.box, this.waiting);
  }

  /** Shows it at once and sends it; without a connection it goes when there is one. */
  send(text: string, re: Post | null) {
    const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => (b % 36).toString(36)).join('');
    this.waiting.push({ key, text, re: re && { n: re.n, name: re.from.name, text: re.text.slice(0, 120) }, at: Date.now(), failed: '' });
    this.keep();
    void this.flush();
  }
  retryOne(key: string) {
    const w = this.waiting.find((x) => x.key === key);
    if (w) w.failed = '';
    void this.flush();
  }
  dropOne(key: string) {
    this.waiting = this.waiting.filter((x) => x.key !== key);
    this.keep();
  }

  /** One after another, so they arrive in the order they were written. */
  private async flush() {
    if (this.sending) return;
    this.sending = true;
    try {
      for (let w = this.next(); w && !this.closed; w = this.next()) {
        const { key, text, re } = w;
        let answer: Response;
        try {
          answer = await fetch(at(`api/open/${this.room}`), { method: 'POST', credentials: 'same-origin', headers: { 'x-b4l': '1', 'content-type': 'application/json' }, body: JSON.stringify({ key, text, re: re?.n }) });
        } catch {
          return; // No connection: it stays, and goes later.
        }
        const data = (await answer.json().catch(() => ({}))) as { post?: Post; error?: string };
        if (data.post) {
          const post = data.post;
          this.waiting = this.waiting.filter((x) => x.key !== key);
          if (!this.posts.some((p) => p.n === post.n)) this.posts = [...this.posts, post].sort((a, b) => a.n - b.n);
        } else if (answer.status >= 500) return;
        else {
          const mine = this.waiting.find((x) => x.key === key);
          if (mine) mine.failed = data.error ?? msg('That did not work. Try again.');
        }
        this.keep();
      }
    } finally {
      this.sending = false;
    }
  }
  private next = () => this.waiting.find((w) => !w.failed);

  async amen(p: Post) {
    const was = { amens: p.amens, iAmen: p.iAmen };
    p.iAmen = !p.iAmen;
    p.amens += p.iAmen ? 1 : -1;
    try {
      Object.assign(p, await ask('POST', `open/${this.room}/${p.n}/amen`));
    } catch (e) {
      Object.assign(p, was);
      this.problem = (e as Error).message;
    }
  }
  async remove(p: Post) {
    await ask('DELETE', `open/${this.room}/${p.n}`);
    this.posts = this.posts.filter((x) => x.n !== p.n);
  }
  report = (p: Post, reason: string) => ask('POST', `open/${this.room}/${p.n}/report`, { reason });
  async block(p: Post) {
    await ask('PUT', `messages/blocked/${p.from.id}`);
    this.posts = this.posts.filter((x) => x.from.id !== p.from.id);
  }
  async stop(p: Post) {
    await ask('POST', `open/stop/${p.from.id}`);
    this.posts = this.posts.filter((x) => x.from.id !== p.from.id);
  }
  async readIt() {
    try {
      const got = await ask<{ read: number; iRead: boolean }>('POST', `open/${this.room}/read`);
      this.read = got.read;
      this.iRead = got.iRead;
    } catch (e) {
      this.problem = (e as Error).message;
    }
  }
}
