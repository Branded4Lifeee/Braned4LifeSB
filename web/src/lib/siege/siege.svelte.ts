// Siege on the page: whether it is on, the conversation (kept on this device
// only), and asking. The server is worker/siege; it answers as a stream of
// events: crisis, status, delta, done, error.
import { firedBy, type Fired } from './brain';
import { at } from '../base';
import { lang } from '../i18n/index.svelte';
import { msg } from '../i18n/msg';
import { marked, newCard, type Card } from './more/study';
import { settings as appSettings } from '../settings.svelte';

export interface Said {
  role: 'user' | 'assistant';
  content: string;
  /** Passages the answer cites, as tokens. */
  refs?: string[];
  credits?: string[];
  /** This exchange is a sermon plan (the user line holds the passage and topic). */
  sermon?: boolean;
  /** The answer came with the helpline card. */
  crisis?: boolean;
  /** Facts Siege asked to remember: kept only if the person taps Keep. */
  proposals?: { id: string; text: string; state?: 'kept' | 'dropped' }[];
  /** Questions Siege suggests asking next, shown as buttons under the answer. */
  next?: string[];
  /** A question about this answer, asked again another day (more/study.ts). */
  card?: Card;
  /** The answer in a second language, with the words of the verses it quotes. */
  other?: { lang: string; text: string; verses: Record<string, string> };
  /** Answered offline by Siege lite, from what is on this device. */
  lite?: boolean;
  at: number;
}

export interface Conversation {
  id: string;
  title: string;
  said: Said[];
  at: number;
}

export interface SiegeSettings {
  tradition: string | null;
  length: 'short' | 'normal' | 'long';
  /** Signed in: let Siege propose facts to remember, and use the kept ones. */
  memory: boolean;
  /** Which books Siege may use: the 66, those and the Apocrypha, or every old writing here. */
  library: 'bible' | 'apocrypha' | 'all';
  /** Ask again later about what was studied. */
  study: boolean;
  /** The second language answers were last put into. */
  second: string | null;
}

export const TRADITION_NAMES: [string, string][] = [
  ['catholic', msg('Catholic')],
  ['orthodox', msg('Orthodox')],
  ['lutheran', msg('Lutheran')],
  ['reformed', msg('Reformed')],
  ['wesleyan', msg('Methodist or Wesleyan')],
  ['baptist', msg('Baptist')],
  ['pentecostal', msg('Pentecostal')],
  ['anglican', msg('Anglican')],
  ['nondenominational', msg('Non-denominational')],
];

/** Lines the server shows while Siege looks things up (worker/siege/tools.ts statusLine), here so they are translated. */
export const STATUS_LINES = [
  msg('Reading {ref}…'),
  msg('Searching the Bible for “{words}”…'),
  msg('Looking up the topic “{words}”…'),
  msg('Checking cross-references for {ref}…'),
  msg('Looking at the Greek of {ref}…'),
  msg('Looking at the Hebrew of {ref}…'),
  msg('Studying the word {words}…'),
  msg('Reading study notes on {ref}…'),
  msg('Reading the introduction to {words}…'),
  msg('Looking up “{words}”…'),
  msg('Looking up {words}…'),
  msg('Looking things up…'),
  msg('Writing the answer…'),
  msg('Checking every verse…'),
];

const KEY = 'b4l.siege';
const SETTINGS_KEY = 'b4l.siege.settings';
const MOST_KEPT = 30;

function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? { ...fallback, ...JSON.parse(v) } : fallback;
  } catch {
    return fallback;
  }
}

function readList(): Conversation[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((c) => c && Array.isArray(c.said)) : [];
  } catch {
    return [];
  }
}

const ON_KEY = 'b4l.siege.on';
function readOn(): boolean {
  try {
    return localStorage.getItem(ON_KEY) === '1';
  } catch {
    return false;
  }
}

export const siege = $state({
  /** The server has Siege on (as last seen, so Siege lite still opens offline). */
  on: readOn(),
  signedIn: false,
  /** The owner unlocked Siege for this account: the heavy model, "go deeper" and sermon plans. */
  unlocked: false,
  left: null as { asks: number; sermons: number; resets: number; unlimited?: boolean } | null,
  resting: false,
  /** Richer sermon plans are offered here. */
  rich: false,
  /** The owner's Ko-fi page, once set: gifts there unlock Siege's fuller answers. */
  support: '',
  open: false,
  /** Open straight into talking. */
  talk: false,
  /** The passage Siege was opened from, as a token, and its name. */
  from: null as { ref: string; name: string } | null,
  conversations: readList(),
  current: null as string | null,
  busy: false,
  /** What Siege is doing now: a line with {placeholders}, and their values. */
  status: null as { text: string; values: Record<string, string> } | null,
  /** Everything Siege did for this question, in order: each thread lights its own areas of the brain. */
  fired: [] as Fired[],
  /** The answer as it arrives. */
  partial: '',
  crisis: false,
  error: null as null | 'limit' | 'locked' | 'resting' | 'offline' | 'server' | 'empty',
  settings: read<SiegeSettings>(SETTINGS_KEY, { tradition: null, length: 'normal', memory: true, library: 'bible', study: true, second: null }),
  /** Signed in: what Siege remembers, once loaded. */
  memories: null as { id: string; text: string }[] | null,
});

export function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(siege.settings));
  } catch {}
}

function keep() {
  siege.conversations = siege.conversations.slice(0, MOST_KEPT);
  try {
    localStorage.setItem(KEY, JSON.stringify(siege.conversations));
  } catch {}
}

export const currentConversation = () => siege.conversations.find((c) => c.id === siege.current) ?? null;

export async function loadStatus() {
  try {
    const r = await fetch(at('api/siege/status'), { credentials: 'same-origin' });
    if (!r.ok) return;
    const s = await r.json();
    siege.on = !!s.on;
    try {
      localStorage.setItem(ON_KEY, siege.on ? '1' : '0');
    } catch {}
    siege.signedIn = !!s.signedIn;
    siege.unlocked = !!s.unlocked;
    siege.left = s.left ?? null;
    siege.resting = !!s.resting;
    siege.rich = !!s.rich;
    siege.support = typeof s.support === 'string' && s.support.startsWith('https://ko-fi.com/') ? s.support : '';
    if (siege.signedIn) void pullConversations();
  } catch {}
}

export function openSiege(from: { ref: string; name: string } | null = null) {
  siege.from = from;
  siege.error = null;
  // Coming from a verse starts a new conversation about it.
  if (from) siege.current = null;
  siege.open = true;
}

export function newConversation() {
  siege.current = null;
  siege.from = null;
  siege.error = null;
  siege.crisis = false;
}

export function deleteConversation(id: string) {
  siege.conversations = siege.conversations.filter((c) => c.id !== id);
  if (siege.current === id) siege.current = null;
  keep();
  if (siege.signedIn) void call(`convs/${id}`, 'DELETE');
}

export function deleteAll() {
  siege.conversations = [];
  siege.current = null;
  keep();
  if (siege.signedIn) void call('convs', 'DELETE');
}

/** A call to Siege's account routes; null when it fails. */
async function call(path: string, method = 'GET', body?: unknown): Promise<any> {
  try {
    const r = await fetch(at(`api/siege/${path}`), {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

/** Signed in: the conversation is kept in the account too. */
function pushConversation(c: Conversation) {
  if (siege.signedIn) void call(`convs/${c.id}`, 'PUT', { title: c.title, at: c.at, said: c.said });
}

/** Signed in: brings in conversations from the account that this device lacks or has older. */
export async function pullConversations() {
  const list = (await call('convs'))?.conversations as { id: string; title: string; at: number }[] | undefined;
  if (!list) return;
  const here = new Map(siege.conversations.map((c) => [c.id, c]));
  let changed = false;
  for (const item of list.slice(0, MOST_KEPT)) {
    const mine = here.get(item.id);
    if (mine && mine.at >= item.at) continue;
    const c = await call(`convs/${item.id}`);
    if (!c || !Array.isArray(c.said)) continue;
    here.set(item.id, { id: item.id, title: c.title, at: c.at, said: c.said });
    changed = true;
  }
  // Conversations made here before signing in go into the account.
  const known = new Set(list.map((c) => c.id));
  for (const c of siege.conversations) if (!known.has(c.id)) pushConversation(c);
  if (changed) {
    siege.conversations = [...here.values()].sort((a, b) => b.at - a.at);
    keep();
  }
}

export async function loadMemories() {
  const r = await call('memory');
  siege.memories = r?.memories ?? siege.memories;
}

export async function forgetMemory(id: string) {
  siege.memories = (siege.memories ?? []).filter((m) => m.id !== id);
  await call(`memory/${id}`, 'DELETE');
}

export async function forgetAllMemories() {
  siege.memories = [];
  await call('memory', 'DELETE');
}

/** Keep or No thanks, under an answer. */
export async function answerProposal(s: Said, id: string, yes: boolean) {
  const p = s.proposals?.find((x) => x.id === id);
  if (!p || p.state) return;
  p.state = yes ? 'kept' : 'dropped';
  const ok = await call(`memory/${id}/${yes ? 'keep' : 'drop'}`, 'POST');
  if (!ok && yes) p.state = undefined;
  keep();
  const c = siege.conversations.find((x) => x.said.includes(s));
  if (c) pushConversation(c);
  if (yes && ok) siege.memories = null;
}

/** How a question from an earlier answer went: it comes back sooner or later. */
export function markCard(c: Conversation, s: Said, knew: boolean) {
  if (!s.card) return;
  s.card = marked(s.card, knew, Date.now());
  // Just newer than the copy in the account, so it is taken, without looking like a new conversation.
  c.at += 1;
  keep();
  pushConversation(c);
}

/** Puts an answer into another language, and keeps it with the answer. Gives back what went wrong, if anything. */
export async function inAnother(s: Said, to: string): Promise<'' | 'limit' | 'resting' | 'offline' | 'server'> {
  if (!navigator.onLine) return 'offline';
  try {
    const r = await fetch(at('api/siege/translate'), { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: s.content, to }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return d.error === 'limit' || d.error === 'resting' ? d.error : 'server';
    s.other = { lang: d.lang, text: d.text, verses: d.verses ?? {} };
    keep();
    const c = siege.conversations.find((x) => x.said.includes(s));
    if (c) pushConversation(c);
    return '';
  } catch {
    return navigator.onLine ? 'server' : 'offline';
  }
}

const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => (b % 36).toString(36)).join('');

/** Reads a stream of server-sent events, one JSON object each. */
async function* events(body: ReadableStream<Uint8Array>): AsyncGenerator<Record<string, any>> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const chunk = buf.slice(0, i);
      buf = buf.slice(i + 2);
      if (!chunk.startsWith('data: ')) continue;
      try {
        yield JSON.parse(chunk.slice(6));
      } catch {}
    }
  }
}

/** A random id for one question or plan, which is also the key to pick its answer up again. */
function jobKey(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) => (b % 36).toString(36)).join('');
}

/** Waits until the page is on screen and online again, then a moment more. */
async function backSoon(tries: number) {
  while (document.visibilityState === 'hidden' || !navigator.onLine) await new Promise((r) => setTimeout(r, 1000));
  await new Promise((r) => setTimeout(r, Math.min(500 * tries, 4000)));
}

/**
 * The events of a question or plan. The server runs it to the end on its own,
 * so if the connection drops (the phone locks, another app opens) this asks
 * for the rest, from the last event seen, until it has the answer.
 */
async function* follow(first: ReadableStream<Uint8Array>, job: string): AsyncGenerator<Record<string, any>> {
  let body: ReadableStream<Uint8Array> | null = first;
  let seen = 0;
  for (let tries = 0; tries < 40; tries++) {
    if (body) {
      try {
        for await (const ev of events(body)) {
          seen++;
          tries = 0;
          yield ev;
          if (ev.type === 'done' || ev.type === 'error') return;
        }
      } catch {
        // Lost the connection; ask again below.
      }
    }
    await backSoon(tries + 1);
    try {
      const r = await fetch(at(`api/siege/job/${job}?from=${seen}`), { credentials: 'same-origin', cache: 'no-store' });
      if (r.status === 404) throw new Error('gone');
      body = r.ok ? r.body : null;
    } catch (e) {
      if ((e as Error).message === 'gone') throw e;
      body = null;
    }
  }
  throw new Error('lost');
}

export async function ask(question: string, mode: 'ask' | 'deeper' = 'ask', spoken = false) {
  const text = question.trim();
  if (!text || siege.busy) return;
  if (!navigator.onLine) {
    await askLite(text);
    return;
  }
  let c = currentConversation();
  if (!c) {
    c = { id: newId(), title: text.slice(0, 80), said: [], at: Date.now() };
    siege.conversations = [c, ...siege.conversations];
    siege.current = c.id;
    c = currentConversation()!;
  }
  c.said.push({ role: 'user', content: text, at: Date.now() });
  c.at = Date.now();
  keep();
  siege.busy = true;
  siege.status = null;
  siege.fired = [];
  siege.partial = '';
  siege.crisis = false;
  siege.error = null;
  let crisis = false;
  const job = jobKey();
  try {
    const r = await fetch(at('api/siege/ask'), {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json', 'x-siege-job': job },
      body: JSON.stringify({
        messages: c.said.map((s) => ({ role: s.role, content: s.content })),
        mode,
        from: siege.from?.ref ?? null,
        lang: lang.code,
        settings: { ...siege.settings, kids: appSettings.kids, spoken },
      }),
    });
    if (!r.ok || !r.body) {
      const e = await r.json().catch(() => ({}));
      siege.error = e.error === 'limit' ? 'limit' : e.error === 'locked' ? 'locked' : e.error === 'resting' ? 'resting' : 'server';
      if (e.left) siege.left = e.left;
      // The question stays, so it can be sent again.
      return;
    }
    for await (const ev of follow(r.body, job)) {
      if (ev.type === 'crisis') siege.crisis = crisis = true;
      else if (ev.type === 'thread') siege.fired.push(firedBy(ev));
      else if (ev.type === 'status') siege.status = { text: String(ev.text ?? ''), values: ev.values ?? {} };
      else if (ev.type === 'delta') {
        siege.status = null;
        siege.partial += String(ev.text ?? '');
      } else if (ev.type === 'done') {
        c.said.push({ role: 'assistant', content: String(ev.text ?? siege.partial), refs: ev.refs ?? [], credits: ev.credits ?? [], crisis, proposals: ev.proposals?.length ? ev.proposals : undefined, next: Array.isArray(ev.next) && ev.next.length ? ev.next.filter((q: unknown) => typeof q === 'string').slice(0, 3) : undefined, card: ev.card ? newCard(ev.card, Date.now()) : undefined, at: Date.now() });
        if (ev.left) siege.left = ev.left;
        keep();
        pushConversation(c);
      } else if (ev.type === 'error') {
        siege.error = ev.code === 'resting' ? 'resting' : ev.code === 'empty' ? 'empty' : 'server';
        if (ev.code === 'resting') siege.resting = true;
      }
    }
  } catch {
    if (navigator.onLine) siege.error = 'server';
    else {
      // The connection dropped: the question is answered on this device instead.
      c.said.pop();
      siege.busy = false;
      await askLite(text);
    }
  } finally {
    siege.busy = false;
    siege.status = null;
    siege.partial = '';
  }
}

/** Siege lite: the question answered from what is on this device, with no connection. */
async function askLite(text: string) {
  let c = currentConversation();
  if (!c) {
    c = { id: newId(), title: text.slice(0, 80), said: [], at: Date.now() };
    siege.conversations = [c, ...siege.conversations];
    siege.current = c.id;
    c = currentConversation()!;
  }
  c.said.push({ role: 'user', content: text, at: Date.now() });
  siege.busy = true;
  siege.error = null;
  try {
    const { liteAnswer } = await import('./lite');
    const a = await liteAnswer(text);
    c.said.push({ role: 'assistant', content: a.text, refs: a.refs, lite: true, at: Date.now() });
    c.at = Date.now();
    keep();
  } catch {
    c.said.pop();
    siege.error = 'offline';
  } finally {
    siege.busy = false;
  }
}

/** The last question again, after an error. */
export function retry() {
  const c = currentConversation();
  const last = c?.said.at(-1);
  if (!c || !last || last.role !== 'user') return;
  c.said.pop();
  void ask(last.content);
}

export interface SermonPlanAsk {
  /** A sermon plan, or a guide for leading a small group. */
  kind?: 'sermon' | 'group';
  topic: string;
  passage: string;
  audience: 'church' | 'youth' | 'small group' | 'children' | 'outreach';
  minutes: number;
  rich?: boolean;
}

export const AUDIENCE_NAMES: [SermonPlanAsk['audience'], string][] = [
  ['church', msg('Sunday church')],
  ['youth', msg('Youth group')],
  ['small group', msg('Small group')],
  ['children', msg('Children')],
  ['outreach', msg('Outreach, people new to faith')],
];

/** The sermon being planned: kept on the page until saved to Sermon notes or planned again. */
export const sermonPlan = $state({
  busy: false,
  status: null as { text: string; values: Record<string, string> } | null,
  fired: [] as Fired[],
  text: '',
  credits: [] as string[],
  error: null as null | 'limit' | 'locked' | 'resting' | 'offline' | 'server' | 'empty' | 'sign in',
  saved: null as string | null,
});

/** A finished sermon plan goes into Siege's history, so it opens again like any conversation. */
function rememberPlan(a: SermonPlanAsk, text: string, refs: string[], credits: string[]) {
  const what = [a.passage.trim(), a.topic.trim()].filter(Boolean).join(' · ');
  const title = /^##\s*(.+)$/m.exec(text)?.[1]?.replace(/\*\*/g, '').trim() || what;
  const now = Date.now();
  const c: Conversation = {
    id: newId(),
    title: title.slice(0, 80),
    said: [
      { role: 'user', content: what, sermon: true, at: now },
      { role: 'assistant', content: text, refs, credits, sermon: true, at: now + 1 },
    ],
    at: now,
  };
  siege.conversations = [c, ...siege.conversations];
  keep();
  pushConversation(c);
}

/** Questions from elsewhere (Teach it back) go into the history too, each asked again from tomorrow. */
export function keepCards(title: string, cards: { q: string; a: string; ref: string }[]) {
  const now = Date.now();
  const c: Conversation = {
    id: newId(),
    title: title.slice(0, 80),
    said: cards.flatMap(({ q, a, ref }, i): Said[] => [
      { role: 'user', content: q, at: now + i * 2 },
      { role: 'assistant', content: `${a} [[${ref.replace(/[ :]/g, '.')}]]`, refs: [ref.replace(/[ :]/g, '.')], card: newCard({ q, a, ref: ref.replace(/[ :]/g, '.') }, now), at: now + i * 2 + 1 },
    ]),
    at: now,
  };
  siege.conversations = [c, ...siege.conversations];
  keep();
  pushConversation(c);
}

export async function planSermon(a: SermonPlanAsk) {
  if (sermonPlan.busy || (!a.topic.trim() && !a.passage.trim())) return;
  if (!navigator.onLine) {
    sermonPlan.error = 'offline';
    return;
  }
  Object.assign(sermonPlan, { busy: true, status: null, fired: [], text: '', credits: [], error: null, saved: null });
  const job = jobKey();
  try {
    const r = await fetch(at('api/siege/sermon'), {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json', 'x-siege-job': job },
      body: JSON.stringify({ ...a, lang: lang.code, settings: { tradition: siege.settings.tradition } }),
    });
    if (!r.ok || !r.body) {
      const e = await r.json().catch(() => ({}));
      sermonPlan.error = r.status === 401 ? 'sign in' : e.error === 'locked' ? 'locked' : e.error === 'limit' ? 'limit' : e.error === 'resting' ? 'resting' : 'server';
      if (e.left) siege.left = e.left;
      return;
    }
    let partial = '';
    for await (const ev of follow(r.body, job)) {
      if (ev.type === 'thread') sermonPlan.fired.push(firedBy(ev));
      else if (ev.type === 'status') sermonPlan.status = { text: String(ev.text ?? ''), values: ev.values ?? {} };
      else if (ev.type === 'delta') {
        sermonPlan.status = null;
        partial += String(ev.text ?? '');
      } else if (ev.type === 'done') {
        sermonPlan.text = String(ev.text ?? partial);
        sermonPlan.credits = ev.credits ?? [];
        if (ev.left) siege.left = ev.left;
        rememberPlan(a, sermonPlan.text, ev.refs ?? [], sermonPlan.credits);
      } else if (ev.type === 'error') sermonPlan.error = ev.code === 'resting' ? 'resting' : ev.code === 'empty' ? 'empty' : 'server';
    }
  } catch {
    sermonPlan.error = navigator.onLine ? 'server' : 'offline';
  } finally {
    sermonPlan.busy = false;
    sermonPlan.status = null;
  }
}
