// What a live room holds and how each message changes it (notes/LIVE.md). Kept
// apart from the Durable Object (liveroom.ts) so it can be tested on its own.
//
// One room does everything: whoever leads moves every screen to a verse, shows
// a card (a slide, a debate side), sets the sound, asks a poll, takes
// questions, runs a quiz with phones as buzzers, or a memory duel. Those who
// join need only the code and a first name.

export const CODE = /^[A-HJ-NP-Z2-9]{5}$/;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => LETTERS[b & 31]).join('');

export const MOST_PEOPLE = 500;
const MOST_QUESTIONS = 100;
const SOUNDS = /^[a-z0-9-]{1,30}$/;

export interface Poll { id: number; q: string; options: string[]; votes: Record<string, number>; open: boolean }
export interface Question { id: number; text: string; from: string; votes: string[]; answered: boolean }
export interface Quiz { id: number; q: string; options: string[]; answer: number; ref: string; from: number; until: number; picks: Record<string, { o: number; at: number }>; shown: boolean }
export interface Duel { ref: string; text: string; from: number; runners: Record<string, { name: string; done: number; slips: number; at: number | null }> }

export interface Line { n: number; text: string }
/** Enough for someone who comes in late to catch up. */
export const MOST_LINES = 40;

export interface Room {
  key: string;
  title: string;
  mode: string;
  made: number;
  place: { book: number; chapter: number; verse: number } | null;
  card: { label: string; text: string; until: number | null } | null;
  sound: string | null;
  asking: boolean;
  poll: Poll | null;
  questions: Question[];
  quiz: Quiz | null;
  scores: Record<string, { name: string; points: number }>;
  duel: Duel | null;
  /** The preacher's words as they are spoken: whether they are being shared, and the last of them. */
  said?: { on: boolean; lines: Line[] };
  next: number;
}

export interface Person {
  id: string;
  name: string;
  host: boolean;
}

const text = (v: unknown, most: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u2028\u2029]/g, '').trim().slice(0, most) : '');
const int = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
export const cleanName = (v: unknown) => text(v, 24).replace(/\s+/g, ' ');
export const MODES = ['watch', 'sermon', 'quiz', 'duel', 'debate', 'service', 'tv'];

export function newRoom(title: unknown, mode: unknown, key: string, now: number): Room {
  return {
    key, title: text(title, 60), mode: MODES.includes(mode as string) ? (mode as string) : 'watch', made: now,
    place: null, card: null, sound: null, asking: false, poll: null, questions: [], quiz: null, scores: {}, duel: null, next: 1,
  };
}

/** Points for a right answer: most for being right, a little for being quick. */
export const points = (q: Quiz, at: number) => 100 + Math.round(50 * Math.max(0, Math.min(1, (q.until - at) / (q.until - q.from))));

function reveal(r: Room) {
  if (!r.quiz || r.quiz.shown) return;
  r.quiz.shown = true;
  for (const [id, p] of Object.entries(r.quiz.picks)) if (p.o === r.quiz.answer && r.scores[id]) r.scores[id].points += points(r.quiz, p.at);
}

/** A phone standing in for a TV's remote: a key, or something to put on. */
export type TvPress = { t: 'tv'; go: string } | { t: 'tv'; open: string };
const TV_KEYS = ['up', 'down', 'left', 'right', 'ok', 'back', 'rest'];
/** film-light, painting-458971, story-01, read-41-4 and the like. */
const TV_THING = /^[a-z]{2,10}(-[a-z0-9]{1,20}){0,2}$/;

/**
 * Applies one message from [who]. Returns true when the room changed, or a
 * passing thing for everyone that is not kept (an amen).
 */
export function apply(r: Room, who: Person, m: Record<string, unknown>, now: number): boolean | { t: 'amen'; name: string } | ({ t: 'said' } & Line) | TvPress {
  // What anyone may do.
  switch (m.t) {
    case 'amen':
      return { t: 'amen', name: who.name };
    // A TV in the living room: whoever is in the room may hold the remote.
    case 'tv':
      if (r.mode !== 'tv') return false;
      if (TV_KEYS.includes(m.go as string)) return { t: 'tv', go: m.go as string };
      return typeof m.open === 'string' && TV_THING.test(m.open) ? { t: 'tv', open: m.open } : false;
    case 'vote':
      if (!r.poll?.open || !int(m.o, 0, r.poll.options.length - 1)) return false;
      r.poll.votes[who.id] = m.o;
      return true;
    case 'ask': {
      const q = text(m.text, 240);
      if (!r.asking || !q || r.questions.length >= MOST_QUESTIONS || r.questions.filter((x) => x.from === who.id && !x.answered).length >= 3) return false;
      r.questions.push({ id: r.next++, text: q, from: who.id, votes: [who.id], answered: false });
      return true;
    }
    case 'up': {
      const q = r.questions.find((x) => x.id === m.id);
      if (!q) return false;
      q.votes = q.votes.includes(who.id) ? q.votes.filter((v) => v !== who.id) : [...q.votes, who.id];
      return true;
    }
    case 'pick': {
      const q = r.quiz;
      // One answer each, and a second's grace for a slow connection.
      if (!q || q.shown || now > q.until + 1000 || q.picks[who.id] || !int(m.o, 0, q.options.length - 1)) return false;
      q.picks[who.id] = { o: m.o, at: Math.min(now, q.until) };
      r.scores[who.id] ??= { name: who.name, points: 0 };
      r.scores[who.id].name = who.name;
      return true;
    }
    case 'run': {
      const d = r.duel;
      if (!d || now < d.from || !int(m.done, 0, 100) || !int(m.slips, 0, 999)) return false;
      const mine = d.runners[who.id];
      if (mine?.at || (!mine && Object.keys(d.runners).length >= 60)) return false;
      d.runners[who.id] = { name: who.name, done: m.done, slips: m.slips, at: m.done === 100 ? now : null };
      return true;
    }
  }
  if (!who.host) return false;
  switch (m.t) {
    case 'place':
      if (m.book === null) r.place = null;
      else if (int(m.book, 1, 400) && int(m.chapter, 1, 200) && int(m.verse, 0, 200)) {
        r.place = { book: m.book, chapter: m.chapter, verse: m.verse };
        r.card = null;
      } else return false;
      return true;
    case 'card': {
      const label = text(m.label, 120);
      const words = text(m.text, 2000);
      r.card = label || words ? { label, text: words, until: int(m.seconds, 1, 3600) ? now + m.seconds * 1000 : null } : null;
      return true;
    }
    case 'saying':
      r.said = { on: m.on === true, lines: r.said?.lines ?? [] };
      return true;
    case 'said': {
      const words = text(m.text, 1200);
      if (!r.said?.on || !words) return false;
      const line = { n: r.next++, text: words };
      r.said.lines = [...r.said.lines, line].slice(-MOST_LINES);
      return { t: 'said', ...line };
    }
    case 'sound':
      r.sound = typeof m.name === 'string' && SOUNDS.test(m.name) ? m.name : null;
      return true;
    case 'asking':
      r.asking = m.on === true;
      return true;
    case 'poll': {
      const q = text(m.q, 200);
      const options = (Array.isArray(m.options) ? m.options : []).map((o) => text(o, 80)).filter(Boolean).slice(0, 6);
      if (!q || options.length < 2) {
        r.poll = null;
        return true;
      }
      r.poll = { id: r.next++, q, options, votes: {}, open: true };
      return true;
    }
    case 'closePoll':
      if (!r.poll) return false;
      r.poll.open = false;
      return true;
    case 'answered': {
      const q = r.questions.find((x) => x.id === m.id);
      if (!q) return false;
      if (m.remove === true) r.questions = r.questions.filter((x) => x !== q);
      else q.answered = !q.answered;
      return true;
    }
    case 'quiz': {
      const options = (Array.isArray(m.options) ? m.options : []).map((o) => text(o, 120)).filter(Boolean).slice(0, 4);
      const q = text(m.q, 240);
      if (!q) {
        r.quiz = null;
        return true;
      }
      if (options.length < 2 || !int(m.answer, 0, options.length - 1)) return false;
      const from = now + 1500;
      r.quiz = { id: r.next++, q, options, answer: m.answer, ref: text(m.ref, 40), from, until: from + (int(m.seconds, 5, 120) ? m.seconds : 20) * 1000, picks: {}, shown: false };
      return true;
    }
    case 'reveal':
      if (!r.quiz || r.quiz.shown) return false;
      reveal(r);
      return true;
    case 'scores':
      r.scores = {};
      r.quiz = null;
      return true;
    case 'duel': {
      const words = text(m.text, 600);
      r.duel = words ? { ref: text(m.ref, 40), text: words, from: now + 5000, runners: {} } : null;
      return true;
    }
    case 'mode':
      if (!MODES.includes(m.mode as string)) return false;
      r.mode = m.mode as string;
      return true;
  }
  return false;
}

/** The room as one person sees it: never the key, who voted for what, or an answer before it is shown. */
export function viewFor(r: Room, who: Person, people: Person[], now: number) {
  const count = (votes: Record<string, number>, n: number) => {
    const out = new Array<number>(n).fill(0);
    for (const o of Object.values(votes)) out[o]++;
    return out;
  };
  const q = r.quiz;
  const mine = q?.picks[who.id];
  return {
    t: 'room' as const,
    now,
    title: r.title,
    mode: r.mode,
    host: who.host,
    led: people.some((p) => p.host),
    people: new Set(people.map((p) => p.id)).size,
    names: people.filter((p) => p.name).slice(0, 40).map((p) => p.name),
    place: r.place,
    card: r.card,
    sound: r.sound,
    /** The words themselves come one at a time, and all at once on the way in. */
    saying: r.said?.on ?? false,
    asking: r.asking,
    poll: r.poll && { id: r.poll.id, q: r.poll.q, options: r.poll.options, open: r.poll.open, counts: count(r.poll.votes, r.poll.options.length), mine: r.poll.votes[who.id] ?? null },
    questions: r.questions
      .map((x) => ({ id: x.id, text: x.text, votes: x.votes.length, answered: x.answered, voted: x.votes.includes(who.id) }))
      .sort((a, b) => Number(a.answered) - Number(b.answered) || b.votes - a.votes || a.id - b.id),
    quiz: q && {
      id: q.id, q: q.q, options: q.options, from: q.from, until: q.until, shown: q.shown, answers: Object.keys(q.picks).length, mine: mine?.o ?? null,
      ...(q.shown ? { answer: q.answer, ref: q.ref, counts: count(Object.fromEntries(Object.entries(q.picks).map(([k, v]) => [k, v.o])), q.options.length), won: mine && mine.o === q.answer ? points(q, mine.at) : 0 } : {}),
    },
    scores: Object.entries(r.scores).map(([id, s]) => ({ ...s, mine: id === who.id })).sort((a, b) => b.points - a.points).slice(0, 20),
    duel: r.duel && { ...r.duel, runners: Object.entries(r.duel.runners).map(([id, x]) => ({ ...x, mine: id === who.id })).sort((a, b) => (a.at ?? Infinity) - (b.at ?? Infinity) || b.done - a.done) },
  };
}
export type RoomView = ReturnType<typeof viewFor>;
