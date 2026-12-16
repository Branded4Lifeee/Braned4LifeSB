// Church mode (lib/church/service.dart in the app): an order of service a
// leader builds (songs, readings, prayers, the sermon, notices), puts on the
// projector a screen at a time, and shares as a link the congregation can
// follow on their phones.
import type { Book } from './data';
import { findRefs, versesOf, newId, type Found, type Slide } from './sermons';
import { getValue, setValue } from './user/store';
import { msg } from './i18n/msg';

export type ItemKind = 'song' | 'reading' | 'prayer' | 'sermon' | 'notice';
export interface Item {
  id: string;
  kind: ItemKind;
  /** The song's name, the passage ("Psalm 23"), the sermon's title… */
  title: string;
  /** Words to show under it: a song's lines, a notice, a prayer. */
  text: string;
}
export interface Service {
  id: string;
  title: string;
  /** yyyy-mm-dd */
  date: string;
  items: Item[];
  /** The share link's id, once shared (its edit key is kept with the others in shares.ts). */
  share?: string;
  at: number;
}

export const KINDS: { kind: ItemKind; name: string }[] = [
  { kind: 'song', name: msg('Song') },
  { kind: 'reading', name: msg('Reading') },
  { kind: 'prayer', name: msg('Prayer') },
  { kind: 'sermon', name: msg('Sermon') },
  { kind: 'notice', name: msg('Notice') },
];

const KEY = 'services';
export const blankItem = (kind: ItemKind): Item => ({ id: newId(), kind, title: '', text: '' });

/** Next Sunday, or today when it is Sunday, as yyyy-mm-dd. */
export function nextSunday(now = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ((7 - now.getDay()) % 7));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function newService(now = new Date()): Service {
  return {
    id: newId(),
    title: '',
    date: nextSunday(now),
    items: [
      { ...blankItem('song') },
      { ...blankItem('reading') },
      { ...blankItem('prayer') },
      { ...blankItem('sermon') },
      { ...blankItem('song') },
    ],
    at: now.getTime(),
  };
}

export async function services(): Promise<Service[]> {
  return ((await getValue<Service[]>(KEY)) ?? []).sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
}
export async function saveService(s: Service) {
  const all = await services();
  await setValue(KEY, [s, ...all.filter((x) => x.id !== s.id)]);
}
export async function deleteService(id: string) {
  await setValue(KEY, (await services()).filter((x) => x.id !== id));
}

/**
 * The service as screens for the projector: its title, then for each part a
 * screen naming it, and under a reading each verse; a song's or notice's
 * words a verse (a paragraph) at a time.
 */
export async function serviceSlides(
  s: Pick<Service, 'title' | 'items'>,
  books: Book[],
  name: (book: number, chapter: number, verse: number) => string,
  kindName: (k: ItemKind) => string,
  verses: (f: Found) => Promise<{ n: string; text: string }[]> = versesOf,
): Promise<Slide[]> {
  const out: Slide[] = [];
  if (s.title.trim()) out.push({ kind: 'title', text: s.title.trim() });
  for (const item of s.items) {
    const title = item.title.trim();
    if (!title && !item.text.trim()) continue;
    out.push({ kind: 'title', text: title ? `${kindName(item.kind)}: ${title}` : kindName(item.kind) });
    if (item.kind === 'reading') {
      for (const f of findRefs(title, books)) for (const v of await verses(f)) out.push({ kind: 'verse', text: v.text.replace(/\s+/g, ' '), label: name(f.book, f.chapter, parseInt(v.n, 10)) });
    }
    for (const para of item.text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)) out.push({ kind: 'note', text: para });
  }
  return out;
}

/** The service as the body of a share link: plain, no ids. */
export const shareBody = (s: Service) => ({ date: s.date, items: s.items.filter((i) => i.title.trim() || i.text.trim()).map(({ kind, title, text }) => ({ kind, title, text })) });

/** A shared service read back, or null if it is not one. */
export function readShared(title: string, body: unknown): Pick<Service, 'title' | 'date' | 'items'> | null {
  try {
    const d = body as { date?: unknown; items?: unknown };
    if (!d || typeof title !== 'string' || !Array.isArray(d.items)) return null;
    const kinds = new Set(KINDS.map((k) => k.kind));
    const items = d.items
      .filter((i: unknown): i is Item => !!i && typeof (i as Item).title === 'string' && kinds.has((i as Item).kind))
      .slice(0, 60)
      .map((i: Item) => ({ id: newId(), kind: i.kind, title: i.title.slice(0, 200), text: typeof i.text === 'string' ? i.text.slice(0, 4000) : '' }));
    return { title: title.slice(0, 120), date: typeof d.date === 'string' ? d.date.slice(0, 10) : '', items };
  } catch {
    return null;
  }
}
