// Siege's studio on the page: asking for a trial, a sparring turn, a course, a
// lesson or a test (worker/siege/studio.ts), and keeping courses on this device.
import { at } from '../../base';
import { lang, t } from '../../i18n/index.svelte';
import { getValue, setValue } from '../../user/store';
import { siege } from '../siege.svelte';

export interface Quiz { q: string; options: string[]; right: number; why: string; ref: string | null }
export interface TrialSide { name: string; opening: string; evidence: { ref: string; says: string }[]; cross: string; answer: string }
export interface Trial { question: string; sides: [TrialSide, TrialSide]; common: string; stake: string }
export interface Score { scripture: number; scriptureWhy: string; kindness: number; kindnessWhy: string; best: string; stronger: string; verses: { ref: string; why: string }[] }
export interface Line { who: 'me' | 'siege'; text: string }
export interface CourseDay { ref: string; title: string; aim: string }
export interface KeptDay extends CourseDay {
  lesson?: { text: string; quiz: Quiz[]; credits?: string[] };
  /** The choice made for each question, or null. */
  picked: (number | null)[];
  /** When it was finished. */
  done?: number;
}
export interface Course {
  id: string;
  title: string;
  intro: string;
  goal: string;
  days: KeptDay[];
  exam?: { quiz: Quiz[]; picked: (number | null)[]; done?: number };
  /** Questions asked again since, as "day.question". */
  recalled: string[];
  at: number;
}

export type Failed = 'limit' | 'resting' | 'empty' | 'offline' | 'server' | 'crisis';
export class StudioError extends Error {
  constructor(public code: Failed) {
    super(code);
  }
}

export async function make<T>(what: 'trial' | 'spar' | 'course' | 'lesson' | 'exam', body: Record<string, unknown>): Promise<T> {
  if (!navigator.onLine) throw new StudioError('offline');
  let r: Response;
  try {
    r = await fetch(at(`api/siege/${what}`), { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, lang: lang.code }) });
  } catch {
    throw new StudioError(navigator.onLine ? 'server' : 'offline');
  }
  const d = await r.json().catch(() => ({}));
  if (d.left) siege.left = d.left;
  if (!r.ok) throw new StudioError((['limit', 'resting', 'empty', 'crisis'] as const).find((c) => c === d.error) ?? 'server');
  return d as T;
}

export function failedText(e: unknown): string {
  const code = e instanceof StudioError ? e.code : 'server';
  if (code === 'limit') return siege.signedIn ? t('That is all the questions for today. Siege is back tomorrow.') : t('That is all the questions for today without an account. Sign in for more, or come back tomorrow.');
  if (code === 'resting') return t('Siege is resting until tomorrow; everyone has used today’s free questions. The rest of the app works as usual.');
  if (code === 'empty') return t('Siege could not put an answer together. Try asking another way.');
  if (code === 'offline') return t('This needs a connection.');
  return t('Something went wrong. Try again in a moment.');
}

// ---------- Courses ----------

const KEY = 'siegeCourses';
export const courses = $state({ list: [] as Course[], loaded: false });

export async function loadCourses() {
  if (courses.loaded) return;
  courses.list = (await getValue<Course[]>(KEY).catch(() => undefined)) ?? [];
  courses.loaded = true;
}
export const keepCourses = () => setValue(KEY, $state.snapshot(courses.list));

export async function newCourse(goal: string, days: number): Promise<Course> {
  const made = await make<{ title: string; intro: string; days: CourseDay[] }>('course', { goal, days });
  const c: Course = { id: `c${Date.now().toString(36)}`, title: made.title, intro: made.intro, goal, days: made.days.map((d) => ({ ref: d.ref, title: d.title, aim: d.aim, picked: [] })), recalled: [], at: Date.now() };
  courses.list = [c, ...courses.list];
  await keepCourses();
  return courses.list[0];
}

export async function dropCourse(id: string) {
  courses.list = courses.list.filter((c) => c.id !== id);
  await keepCourses();
}

const DAY = 86_400_000;
/**
 * A question from an earlier day to ask again: one answered wrong the day
 * after, any other a week later, so what was learned stays. Each comes back once.
 */
export function recall(c: Pick<Course, 'days' | 'recalled'>, day: number, now: number): { key: string; quiz: Quiz; day: number } | null {
  let later: { key: string; quiz: Quiz; day: number } | null = null;
  for (let i = 0; i < day; i++) {
    const d = c.days[i];
    if (!d.done || !d.lesson) continue;
    for (let q = 0; q < d.lesson.quiz.length; q++) {
      const key = `${i}.${q}`;
      const picked = d.picked[q];
      if (c.recalled.includes(key) || picked === null || picked === undefined) continue;
      const quiz = d.lesson.quiz[q];
      const wrong = picked !== quiz.right;
      if (wrong && now - d.done >= DAY / 2) return { key, quiz, day: i };
      if (!wrong && now - d.done >= 7 * DAY) later ??= { key, quiz, day: i };
    }
  }
  return later;
}

export const rightOf = (quiz: Quiz[], picked: (number | null)[]) => quiz.filter((q, i) => picked[i] === q.right).length;

/** How far the scales lean, from -1 (the first side) to 1, by the evidence that persuaded the jury. */
export function lean(a: number, b: number): number {
  return a + b === 0 ? 0 : (b - a) / Math.max(2, a + b);
}

// ---------- What is open ----------
// Kept outside the panels, so opening a verse in the reader and coming back
// finds the trial, the argument or the lesson where it was left.

export const court = $state({ question: '', busy: false, problem: '', crisis: false, trial: null as Trial | null, act: 0, weight: {} as Record<string, boolean>, verdict: null as 0 | 1 | 'out' | null });
export const ring = $state({ topic: '', level: 'fair' as 'gentle' | 'fair' | 'tough', said: [] as Line[], started: false, draft: '', busy: '' as '' | 'turn' | 'score', problem: '', crisis: false, score: null as Score | null });
export const desk = $state({ goal: '', days: 7, id: null as string | null, day: null as number | 'exam' | null, busy: '' as '' | 'course' | 'lesson' | 'exam', problem: '', crisis: false, again: null as { key: string; quiz: Quiz; day: number; picked: number | null } | null });
