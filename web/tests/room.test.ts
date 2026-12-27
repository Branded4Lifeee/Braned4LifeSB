import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PAGES } from '../src/lib/menu';
import { contrast } from '../src/lib/themes';
import { ROOM_LOOKS, roomLook } from '../src/lib/room/looks';
import { PAINTINGS, PHOTOS } from '../src/lib/room/pictures';
import { CHANNELS, PICTURE, ROWS, SHELVES, beside, pageOf, picture } from '../src/lib/room/rows';

const here = (path: string) => join(__dirname, '..', path);
const inRows = Object.values(ROWS).flatMap((r) => r.pages);
/** Where a picture is kept in the repo: engravings come from the app's own files. */
const file = (id: string) => {
  const path = picture(id).replace(/^.*?(pictures|data)\//, '$1/');
  return path.startsWith('data/') ? here(`../assets/${path.slice(5)}`) : here(`public/${path}`);
};

describe('the screening room', () => {
  it('has every page of the jump menu in one row, with a picture no other page of the row has', () => {
    // Explore and Study are menus; the rows take their place.
    const pages = PAGES.map((p) => p.view).filter((v) => v !== 'explore' && v !== 'study');
    expect(pages.filter((v) => !inRows.includes(v))).toEqual([]);
    expect(inRows.filter((v) => v !== 'siege' && !pageOf(v))).toEqual([]);
    expect(new Set(inRows).size).toBe(inRows.length);
    expect(inRows.filter((v) => !PICTURE[v])).toEqual([]);
    // There are more pages than free pictures now: two may share one, but never in the same row.
    for (const [key, r] of Object.entries(ROWS)) expect(new Set(r.pages.map((v) => PICTURE[v])).size, key).toBe(r.pages.length);
  });
  it('shows every row under Everything, and nothing twice', () => {
    expect([...CHANNELS[0].rows].sort()).toEqual(Object.keys(ROWS).sort());
  });
  it('has the file of every picture', () => {
    const all = [...Object.values(PICTURE), ...SHELVES.flatMap((s) => s.books.map((b) => b[1])), ...PAINTINGS.map((p) => `p${p[0]}`), ...PHOTOS.map((p) => `t${p[0]}`)];
    expect(all.filter((id) => !existsSync(file(id)))).toEqual([]);
  });
  it('names the paintings and photographs as their own pages do', () => {
    const read = (name: string) => JSON.parse(readFileSync(here(`src/rooms/content/${name}.json`), 'utf8')) as { id: string; ref: string; title: string }[];
    const flat = (x: unknown): { id: string; ref: string; title: string }[] => (Array.isArray(x) ? x : Object.values(x as object).flat()) as never;
    expect(PAINTINGS.map((p) => p[0]).sort()).toEqual(flat(read('paintings')).map((p) => String(p.id)).sort());
    expect(PHOTOS.map((p) => p[0]).sort()).toEqual(flat(read('then')).map((p) => String(p.id)).sort());
  });
  it('offers other pages beside a page, never the page itself', () => {
    for (const v of inRows) {
      expect(beside(v)).not.toContain(v);
      expect(beside(v).length).toBeGreaterThan(1);
    }
    expect(beside('nothing')).toEqual([]);
  });
  it('has fifteen themes, the classic look being none of them', () => {
    expect(ROOM_LOOKS.length).toBe(15);
    expect(new Set(ROOM_LOOKS.map((l) => l.key)).size).toBe(15);
    expect(roomLook('')).toBeNull();
    expect(roomLook('gone')).toBeNull();
  });
  for (const l of ROOM_LOOKS)
    it(`${l.key}: text is easy to read`, () => {
      expect(contrast(l.text, l.base)).toBeGreaterThanOrEqual(7);
      expect(contrast(l.muted, l.raised)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(l.accent, l.base)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(l.base, l.accent)).toBeGreaterThanOrEqual(4.5);
    });
  it('finds every file its style asks for', () => {
    const css = readFileSync(here('src/lib/room/room.css'), 'utf8');
    const files = [...css.matchAll(/url\(['"]?\.\/((?:fonts|img)\/[^'")]+)/g)].map((m) => m[1]);
    expect(files.filter((f) => !existsSync(here(`src/lib/room/${f}`)))).toEqual([]);
    for (const dir of ['fonts', 'img']) for (const f of readdirSync(here(`src/lib/room/${dir}`))) expect(files).toContain(`${dir}/${f}`);
  });
});
