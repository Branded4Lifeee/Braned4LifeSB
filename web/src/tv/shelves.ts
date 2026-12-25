// What the TV page shows: five shelves made from what the site already has.
import type { FilmData } from '../rooms/films/kit';
import films from '../rooms/content/films.json';
import paintings from '../rooms/content/paintings.json';
import psalms from '../rooms/content/psalms.json';
import scenes from '../rooms/content/scenes3d.json';
import then from '../rooms/content/then.json';
import { at } from '../lib/base';
import type { Book, Engraving } from '../lib/data';

export interface Said { v: number; x: string; at: number; w: number[] }
export interface Painting { id: string; ref: string; t: string; by: string; year: string; stops: { at: number[]; x: string; s?: number }[]; size: number[]; long?: number }
export interface Photo { id: string; place: string; ref: string; t: string; x: string; from: number; to: number; size: number[] }
export interface Story { id: string; title: string; from: string; frames: string[] }
export interface Stories { stories: Story[]; pictures: { stories: boolean; art: boolean } }

interface Base { key: string; title: string; under: string; ref?: string; pic: string; small: string; about?: string }
export type Item = Base &
  (
    | { kind: 'film'; film: FilmData }
    | { kind: 'painting'; painting: Painting }
    | { kind: 'said'; src: string; end: number; lines: Said[] }
    | { kind: 'story'; story: Story; frames: string[] }
    | { kind: 'photo'; photo: Photo }
    | { kind: 'radio' }
    | { kind: 'books' }
    | { kind: 'read'; book: Book; chapter: number }
  );
export interface Shelf { name: string; items: Item[] }

const art = (n: number, big: boolean) => at(big ? `data/pictures/art/${String(n).padStart(3, '0')}.webp` : `data/art/hero/${String(n).padStart(3, '0')}.webp`);
const picture = (name: string) => at(`pictures/${name}`);

export function nameOf(ref: string, books: Book[]): string {
  const [code, rest = ''] = ref.split(' ');
  const book = books.find((b) => b.code === code)?.name ?? code;
  return `${code === 'PSA' ? 'Psalm' : book} ${rest}`.trim();
}

/** The sixty-six books there is a recording of. */
export const readable = (books: Book[]) => books.filter((b) => b.canons.includes('P'));

/** The engraving nearest to a chapter, so that a reading always has a picture. */
export function engravingFor(book: number, chapter: number, all: Engraving[], big: boolean): Engraving | null {
  const near = [...all].sort((a, b) => Math.abs(a.book - book) * 1000 + Math.abs(a.chapter - chapter) - (Math.abs(b.book - book) * 1000 + Math.abs(b.chapter - chapter)))[0];
  return near ? { ...near, image: art(near.n, big) } : null;
}

export function shelves(books: Book[], engravings: Engraving[], stories: Stories): Shelf[] {
  const big = stories.pictures.art;
  const byCode = (ref: string) => books.find((b) => b.code === ref.split(' ')[0]);
  const drawn = (ref: string) => engravingFor(byCode(ref)?.id ?? 1, Number(ref.split(' ')[1]?.split(':')[0] ?? 1), engravings, big)?.image ?? '';
  const walls = paintings as unknown as Painting[];
  const photos = then as unknown as Photo[];
  // Psalms are about hills, rivers and stars: the wide photographs suit them.
  const wide = photos.filter((p) => p.size[0] > p.size[1] * 1.2);
  const spoken = (kind: 'psalm' | 'scene', each: { id: string; ref: string; t: string; end: number; lines: Said[] }, pic: string, small: string): Item => ({
    key: `${kind}-${each.id}`, kind: 'said', title: each.t, under: nameOf(each.ref.split(':')[0], books), ref: each.ref, pic, small,
    src: picture(`${kind}-${each.id}.mp3`), end: each.end, lines: each.lines,
  });
  const storyPic = (s: Story, n: number) => (stories.pictures.stories ? at(`data/pictures/stories/${s.id}/${n + 1}.webp`) : at(`data/stories/story-${s.id}.webp`));
  return [
    {
      name: 'Word films',
      items: (films as unknown as FilmData[]).map((film) => ({ key: `film-${film.id}`, kind: 'film', title: film.t, under: nameOf(film.ref, books), ref: film.ref, pic: '', small: '', film })),
    },
    {
      name: 'Walk the painting',
      items: walls.map((p) => ({
        key: `painting-${p.id}`, kind: 'painting', title: p.t, under: `${p.by}, ${p.year}`, ref: p.ref, about: p.stops[0].x,
        pic: picture(`painting-${p.id}.webp`), small: picture(`painting-${p.id}-s.webp`), painting: p,
      })),
    },
    {
      name: 'Listen',
      items: [
        { key: 'radio', kind: 'radio', title: 'Radio Branded', under: 'Live from Tucson, day and night', about: 'Outlaw Christian radio. Scripture for people with a past.', pic: drawn('1SA 22:1'), small: drawn('1SA 22:1') },
        { key: 'books', kind: 'books', title: 'Read me a chapter', under: 'All 66 books', about: 'Pick a book and a chapter. It is read aloud, and the words follow on the screen.', pic: drawn('EXO 34:1'), small: drawn('EXO 34:1') },
        ...(psalms as unknown as Parameters<typeof spoken>[1][]).map((p, i) => spoken('psalm', p, picture(`then-${wide[(i * 5) % wide.length].id}.webp`), picture(`then-${wide[(i * 5) % wide.length].id}-s.webp`))),
        ...(scenes as unknown as Parameters<typeof spoken>[1][]).map((s) => spoken('scene', s, drawn(s.ref), drawn(s.ref))),
      ],
    },
    {
      name: 'Story books',
      items: stories.stories.map((s) => ({ key: `story-${s.id}`, kind: 'story', title: s.title, under: s.from.replace(/^A Bible story from:\s*/i, ''), about: s.frames[0], pic: storyPic(s, 0), small: storyPic(s, 0), story: s, frames: s.frames.map((_, n) => storyPic(s, n)) })),
    },
    {
      name: 'Then and now',
      items: photos.map((p) => ({
        key: `photo-${p.id}`, kind: 'photo', title: p.t, under: p.from === p.to ? `${p.place}, ${p.from}` : `${p.place}, ${p.from} to ${p.to}`, ref: p.ref, about: p.x,
        pic: picture(`then-${p.id}.webp`), small: picture(`then-${p.id}-s.webp`), photo: p,
      })),
    },
  ];
}
