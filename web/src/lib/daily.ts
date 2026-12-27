// What the Every day rooms (src/rooms, notes/DAILY.md) ask of the website: the
// reader's plan, verses, prayers and streak, all kept on this device.
import type { Given, Host } from '../rooms/host';
import { at } from './base';
import { type Book } from './data';
import { noteReadingDay, readingDays, streakOf } from './streak';
import { activePlan, allPlans, chapterRead, daysRead, followed, nextDay, planDays, planStart } from './plans';
import { settings } from './settings.svelte';
import { chaptersRead, getValue, learn, markRead, memories, practised, type Prayer } from './user/store';

let given: Given | null = null;
// The station while someone in the group speaks, and the next button of a headset.
let waits = false, tapped = false;
/** What the next room opened is handed. */
export const give = (what: Given | null) => (given = what);

const today = (now = new Date()) => Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5);

let lock: { release(): Promise<void> } | null = null;

/** A picture from the camera or the album; null when none was chosen. */
function pick(camera: boolean) {
  return new Promise<Blob | null>((done) => {
    const input = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' });
    if (camera) input.setAttribute('capture', 'environment');
    input.onchange = () => done(input.files?.[0] ?? null);
    input.oncancel = () => done(null);
    input.click();
  });
}

export function daily(books: Book[]): Pick<Host, 'given' | 'verse' | 'reading' | 'read' | 'due' | 'learning' | 'ride' | 'ease' | 'practised' | 'learn' | 'praying' | 'streak' | 'remember' | 'photo' | 'awake'> {
  const handed = given;
  given = null;
  return {
    given: handed,
    async verse() {
      const r = await fetch(at('data/daily.json')).catch(() => null);
      const all = r?.ok ? ((await r.json()) as [string, string, string, number, number][]) : [];
      const v = all[today() % all.length];
      return v ? `${v[2]} ${v[3]}:${v[4]}` : null;
    },
    async reading() {
      const [plans, keys, active] = await Promise.all([allPlans().catch(() => []), followed(), activePlan()]);
      for (const key of [active, ...keys]) {
        const plan = plans.find((p) => p.key === key);
        if (!plan) continue;
        const day = nextDay(plan, await daysRead(plan.key));
        const chapters = day < plan.days ? ((await planDays(plan, books))[day] ?? []) : [];
        if (!chapters.length) continue;
        // A day of several chapters goes on with the ones not read yet.
        const [read, since] = await Promise.all([chaptersRead(), planStart(key!)]);
        const left = chapters.filter((c) => (read.get(`${c.book}.${c.chapter}`) ?? -1) < since);
        return { plan: plan.title, chapters: (left.length ? left : chapters).map(({ book, chapter }) => ({ book, chapter })) };
      }
      return { plan: null, chapters: [{ book: settings.place.book, chapter: settings.place.chapter }] };
    },
    async read({ book, chapter }) {
      await markRead(book, chapter);
      await chapterRead(book, chapter, books);
    },
    due: async () => (await memories()).filter((m) => m.due <= today()).map(({ book, chapter, verse }) => ({ book, chapter, verse })),
    learning: async () => (await memories()).map(({ book, chapter, verse }) => ({ book, chapter, verse })),
    async ride(what, place) {
      const [station, reading] = await Promise.all([import('./station/station.svelte'), import('./listen.svelte')]);
      if (what === 'soft') {
        const on = ['on', 'joining'].includes(station.radio.state);
        if (on) { station.stop(); waits = true; }
        return on;
      }
      if (what === 'loud') { if (waits) station.play(); waits = false; return true; }
      if (what === 'taps') {
        // The next button of a headset, pressed since this was last asked.
        if ('mediaSession' in navigator) navigator.mediaSession.setActionHandler('nexttrack', () => (tapped = true));
        const was = tapped;
        tapped = false;
        return was;
      }
      waits = false;
      if (what === 'radio') {
        station.play();
        return navigator.onLine;
      }
      station.stop();
      if (what === 'read') await reading.play(place ?? settings.place);
      else if (what === 'next') {
        const at = reading.listen.place ?? settings.place;
        const n = books.findIndex((b) => b.id === at.book);
        const next = at.chapter < books[n].chapters ? { book: at.book, chapter: at.chapter + 1 } : books[n + 1] && { book: books[n + 1].id, chapter: 1 };
        if (next) await reading.play(next);
      } else reading.close();
      return true;
    },
    async ease(change = {}) {
      Object.assign(settings, change);
      const { big, contrast, calm, speed, start, goOn } = settings;
      return { big, contrast, calm, speed, start, goOn };
    },
    async practised(p, knew) {
      const m = (await memories()).find((x) => x.book === p.book && x.chapter === p.chapter && x.verse === p.verse);
      if (m) await practised(m, knew);
    },
    async learn(places) {
      for (const p of places) await learn(p.book, p.chapter, p.verse ?? 1);
    },
    praying: async () => ((await getValue<Prayer[]>('prayers')) ?? []).filter((p) => !p.answered).map((p) => p.text),
    async streak() {
      await noteReadingDay();
      return streakOf(await readingDays()).current;
    },
    async remember(title, cards) {
      (await import('./siege/siege.svelte')).keepCards(title, cards);
    },
    photo: (from) => pick(from === 'camera'),
    awake(on) {
      void lock?.release().catch(() => {});
      lock = null;
      if (on) void navigator.wakeLock?.request('screen').then((l) => (lock = l), () => {});
    },
  };
}
