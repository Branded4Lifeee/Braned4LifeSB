// What this browser can keep for when there is no connection, for "Take it
// with me" (rooms/pages/Offline.svelte). The service worker's data cache holds it.
import { at } from './base';
import { load, type Book } from './data';
import { msg } from './i18n/msg';
import { downloadPack, packFiles, packKept } from './pwa.svelte';

const share: Record<string, number | null> = {};

async function files(id: string): Promise<string[]> {
  if (id === 'art') {
    const all = await load<{ image: string }[]>('art.json');
    return all.map((a) => a.image);
  }
  const { stories } = await load<{ stories: { id: string }[] }>('stories.json');
  return ['stories.json', ...stories.map((s) => `stories/story-${s.id}.webp`)];
}
async function kept(all: string[]) {
  const cache = await caches.open('data-1');
  return (await Promise.all(all.map((f) => cache.match(at(`data/${f}`), { ignoreVary: true })))).filter(Boolean).length;
}

export async function takesNow(books: Book[]) {
  if (!('caches' in globalThis)) return [];
  const row = async (id: string, title: string, mb: number) => {
    const all = await files(id).catch(() => null);
    return { id, title, mb, have: !!all && (await kept(all)) >= all.length, share: share[id] ?? null };
  };
  return [
    { id: 'bible', title: msg('The whole Bible, plans and prayers'), mb: 7, have: (await packKept(books)) >= packFiles(books).length, share: share.bible ?? null },
    await row('stories', msg('The picture stories'), 1),
    await row('art', msg('The engravings'), 4),
  ];
}

export async function takeIt(books: Book[], id: string): Promise<void> {
  if (id === 'bible') return void (await downloadPack(books, (done, all) => (share.bible = done / all)));
  const all = await files(id);
  const cache = await caches.open('data-1');
  let done = 0;
  const queue = [...all];
  const one = async () => {
    for (let f = queue.shift(); f; f = queue.shift()) {
      const url = at(`data/${f}`);
      if (!(await cache.match(url, { ignoreVary: true }))) {
        const r = await fetch(url).catch(() => null);
        if (r?.ok) await cache.put(url, r);
      }
      share[id] = ++done / all.length;
    }
  };
  await Promise.all([one(), one(), one(), one()]);
}
