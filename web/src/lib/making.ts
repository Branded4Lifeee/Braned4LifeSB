// What "Make it and keep it" (src/rooms, notes/KEEP.md) asks of the website.
import type { Host } from '../rooms/host';
import type { KeptWall } from '../rooms/wall';
import { at } from './base';
import { allEngravings, crossRefs, words, type Book } from './data';
import { lang } from './i18n/index.svelte';
import { namesLike } from './search';
import { sermons } from './sermons';
import { allMarks, getValue, setValue } from './user/store';

interface Tags {
  write(what: { records: { recordType: 'url'; data: string }[] }, options: { signal: AbortSignal }): Promise<void>;
}
let stop: AbortController | null = null;

export function making(books: Book[]): Pick<Host, 'marks' | 'asset' | 'sermons' | 'recorded' | 'engravings' | 'links' | 'original' | 'names' | 'walls' | 'saveWall' | 'dropWall' | 'tag' | 'tagStop'> {
  const walls = async () => (await getValue<KeptWall[]>('walls')) ?? [];
  return {
    marks: async (book) => (await allMarks()).filter((m) => m.book === book).map(({ chapter, verse, highlight, note }) => ({ chapter, verse, highlight, note })),
    async asset(name) {
      const r = await fetch(at(/^(fonts|sounds)\//.test(name) ? name : `data/${name}`)).catch(() => null);
      return r?.ok ? r.blob() : null;
    },
    async sermons() {
      const heard = await getValue<{ words?: string; at?: number }>('siegeSermon').catch(() => undefined);
      return [...(heard?.words ? [{ title: '', date: heard.at ? new Date(heard.at).toISOString() : '', text: heard.words }] : []), ...(await sermons())].map(({ title, date, text }) => ({ title, date, text }));
    },
    async recorded(words) {
      const [{ canVoice, recordPieces }, { pieces }, { wav }] = await Promise.all([import('./siege/voice/voice.svelte'), import('./siege/voice/spoken'), import('./siege/voice/sound')]);
      if (!canVoice()) return null;
      const list = await pieces(words, { es: lang.code === 'es', gravel: lang.code !== 'es', name: (r) => r, verse: async () => '', word: async () => '' });
      return wav(await recordPieces(list), 24_000);
    },
    engravings: async () => (await allEngravings()).map(({ n, title }) => ({ n, title })),
    async links(p) {
      const code = new Map(books.map((b) => [b.id, b.code]));
      return (await crossRefs(p.book, p.chapter, p.verse ?? 1)).flatMap((r) => {
        // A link to a few verses holds for each of them.
        const last = r.end && r.end > r.verse ? Math.min(r.end, r.verse + 20) : r.verse;
        return Array.from({ length: last - r.verse + 1 }, (_, i) => `${code.get(r.book)} ${r.chapter}:${r.verse + i}`);
      });
    },
    original: async (p) => (await words(p.book, p.chapter, p.verse ?? 1)).map((w) => ({ t: w.text, say: w.translit, gloss: w.gloss })),
    names: async (like) => (await namesLike(like, 8)).map((n) => ({ name: n.name, about: n.summary })),
    walls,
    async saveWall(wall) {
      await setValue('walls', [wall, ...(await walls()).filter((w) => w.id !== wall.id)]);
    },
    async dropWall(id) {
      await setValue('walls', (await walls()).filter((w) => w.id !== id));
    },
    async tag(url) {
      const Reader = (window as unknown as { NDEFReader?: new () => Tags }).NDEFReader;
      if (!Reader) return 'none';
      stop?.abort();
      stop = new AbortController();
      try {
        await new Reader().write({ records: [{ recordType: 'url', data: url }] }, { signal: stop.signal });
        return 'done';
      } catch (error) {
        const name = error instanceof DOMException ? error.name : '';
        return name === 'AbortError' ? 'stopped' : name === 'NotReadableError' ? 'off' : name === 'NotSupportedError' ? 'none' : 'failed';
      }
    },
    tagStop: () => stop?.abort(),
  };
}
