// This device's place in a live room (worker/liveroom.ts): one connection that
// comes back by itself, and the room as the server last showed it.
import { at } from '../base';
import type { Line, RoomView, TvPress } from '../../../worker/roomstate';
import { ask, token } from './api';

export type { RoomView };
export const live = $state({
  code: '',
  status: 'off' as 'off' | 'joining' | 'on' | 'lost' | 'full' | 'none' | 'over',
  room: null as RoomView | null,
  /** How far the server's clock is ahead of this device's. */
  ahead: 0,
  amens: [] as { id: number; name: string }[],
  /** What the preacher said, in English, as it was heard. */
  lines: [] as Line[],
});

let ws: WebSocket | null = null;
let ping: ReturnType<typeof setInterval> | undefined;
let retry: ReturnType<typeof setTimeout> | undefined;
let tries = 0;
let amen = 0;
let screen = false;

/** Set by the TV page: what to do when a phone presses something. */
let pressed: ((m: TvPress) => void) | null = null;
export const onPress = (act: typeof pressed) => (pressed = act);

const KEYS = 'b4l.roomKeys';
const NAME = 'b4l.togetherName';
const read = (k: string) => {
  try {
    return localStorage.getItem(k) ?? '';
  } catch {
    return '';
  }
};
export const myName = () => read(NAME);
export function setName(name: string) {
  try {
    localStorage.setItem(NAME, name.trim().slice(0, 24));
  } catch {
    /* private mode */
  }
}
function keyOf(code: string): string {
  try {
    return (JSON.parse(read(KEYS) || '{}') as Record<string, string>)[code] ?? '';
  } catch {
    return '';
  }
}
export const leads = (code: string) => !!keyOf(code);

export async function startRoom(mode: string, title = '', convo?: string): Promise<string> {
  const { code, key } = await ask<{ code: string; key: string }>('POST', 'rooms', { mode, title, convo });
  try {
    const had = Object.entries(JSON.parse(read(KEYS) || '{}') as Record<string, string>).slice(-9);
    localStorage.setItem(KEYS, JSON.stringify({ ...Object.fromEntries(had), [code]: key }));
  } catch {
    /* private mode: leading lasts as long as the page */
  }
  return code;
}

export const peek = (code: string) => ask<{ title: string; mode: string; people: number }>('GET', `rooms/${code}`);

export function enter(code: string, asScreen = false) {
  leave();
  live.code = code;
  live.status = 'joining';
  screen = asScreen;
  tries = 0;
  void connect();
}

export function leave() {
  clearTimeout(retry);
  clearInterval(ping);
  const old = ws;
  ws = null;
  old?.close(1000);
  live.code = '';
  live.status = 'off';
  live.room = null;
  live.amens = [];
  live.lines = [];
}

async function connect() {
  const code = live.code;
  const url = new URL(at(`api/rooms/${code}/ws`), location.href);
  url.protocol = url.protocol === 'http:' ? 'ws:' : 'wss:';
  // A screen is a guest of its own beside the phone that leads.
  url.searchParams.set('id', (screen ? 'screen' : '') + (await token()));
  if (!screen) {
    url.searchParams.set('name', myName());
    url.searchParams.set('key', keyOf(code));
  }
  if (live.code !== code) return;
  const sock = new WebSocket(url);
  ws = sock;
  sock.onopen = () => {
    if (ws !== sock) return;
    tries = 0;
    clearInterval(ping);
    ping = setInterval(() => sock.readyState === WebSocket.OPEN && sock.send('ping'), 30_000);
  };
  sock.onmessage = (e) => {
    if (ws !== sock || e.data === 'pong') return;
    const m = JSON.parse(e.data as string) as RoomView | { t: 'amen'; name: string } | ({ t: 'said' } & Line) | { t: 'lines'; lines: Line[] } | TvPress;
    if (m.t === 'amen') {
      const id = ++amen;
      live.amens = [...live.amens.slice(-19), { id, name: m.name }];
      setTimeout(() => (live.amens = live.amens.filter((a) => a.id !== id)), 2600);
      return;
    }
    if (m.t === 'tv') return pressed?.(m);
    if (m.t === 'said') {
      live.lines = [...live.lines.slice(-199), { n: m.n, text: m.text }];
      return;
    }
    if (m.t === 'lines') {
      // After a lost connection only what was missed is new.
      const last = live.lines.at(-1)?.n ?? 0;
      live.lines = [...live.lines, ...m.lines.filter((l) => l.n > last)];
      return;
    }
    live.status = 'on';
    live.ahead = m.now - Date.now();
    live.room = m;
  };
  sock.onclose = (e) => {
    if (ws !== sock) return;
    clearInterval(ping);
    if (e.code === 4000 || e.code === 4001 || e.code === 4004) {
      live.status = e.code === 4000 ? 'over' : e.code === 4001 ? 'full' : 'none';
      live.room = null;
      return;
    }
    live.status = 'lost';
    retry = setTimeout(() => void connect(), Math.min(15_000, 500 * 2 ** tries++));
  };
}

export function tell(m: Record<string, unknown>) {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m));
}
