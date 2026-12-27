<script lang="ts">
  // The rooms (src/rooms) on the website. The app shows the same ones.
  import { onDestroy } from 'svelte';
  import Rooms from '../rooms/Rooms.svelte';
  import { artPath, flush, setHost } from '../rooms/host';
  import { at } from './base';
  import { chapter, load, translated, TRANSLATION_LANG, type Book } from './data';
  import { lang } from './i18n/index.svelte';
  import { calm } from './motion';
  import { daily } from './daily';
  import { making } from './making';
  import { settings, type Place } from './settings.svelte';
  import { takeIt, takesNow } from './takes';
  import { hush, say } from './speech';
  import { dropFile, keepFile, keptFile, keptFiles } from './user/files';
  import { binNow, chaptersRead, getValue, setValue, unbin, type Prayer } from './user/store';

  let { page, books, country, go, back, visit, sabbath }: { page: string; books: Book[]; country: string | null; go: (p: Place) => void; back: () => void; visit: (view: string) => void; sabbath: (until: number | null) => void } = $props();
  const notes = new Map<string, ReturnType<typeof setTimeout>>();

  const ready = getValue<string>('rooms').catch(() => undefined).then((state) =>
    setHost({
      app: false,
      calm: calm(),
      kids: settings.kids,
      link: ['tonight', 'reciting', 'homes', 'setup', 'crew', 'story', 'visitor', 'serving', 'prayerdesk', 'bridge', 'rideday', 'gothome', 'needhand', 'near', 'chain', 'adopt', 'sister', 'remembered', 'missed', 'dedicate', 'riderdown'].includes(page ?? '') || /^#[A-Za-z0-9_-]{12}$/.test(location.hash) ? location.hash.slice(1) || null : null,
      country,
      books,
      async verses(b, c, tongue) {
        const code = Object.keys(TRANSLATION_LANG).find((k) => TRANSLATION_LANG[k] === tongue && tongue !== 'en');
        const other = code ? await translated(code, b, c).catch(() => null) : null;
        return (await chapter(b, c)).map((v, o) => ({ ...v, o })).filter((v) => parseInt(v.label, 10) > 0 && v.english.trim()).map((v) => ({ o: v.o, n: parseInt(v.label, 10), text: (other?.get(parseInt(v.label, 10)) ?? v.english).replace(/\s+/g, ' ').trim() }));
      },
      open: go,
      visit,
      state: state ?? null,
      save: (s) => void setValue('rooms', s).catch(() => {}),
      keep: keepFile,
      kept: keptFile,
      drop: dropFile,
      keptNames: keptFiles,
      gone: async () => (await binNow()).map(({ id, what, text, at }) => ({ id, what, text, at })),
      bringBack: unbin,
      unlock: async () => null,
      daily: async () => undefined,
      takes: () => takesNow(books),
      take: (id) => takeIt(books, id),
      art: (n, large) => at(`data/${artPath(n, large && !settings.lowData, settings.lowData)}`),
      storyArt: (id) => at(`data/stories/story-${id}.webp`),
      stories: async () => (await load<{ stories: { id: string; title: string; from: string; frames: string[] }[] }>('stories.json')).stories,
      answered: async () => ((await getValue<Prayer[]>('prayers')) ?? []).filter((p) => p.answered).map((p) => ({ text: p.text, day: p.answered })),
      async share(text) {
        try {
          if (navigator.share) return await navigator.share({ text }), false;
          await navigator.clipboard.writeText(text);
          return true;
        } catch {
          return false;
        }
      },
      async shareFile(file, name) {
        const f = new File([file], name, { type: file.type });
        if (navigator.canShare?.({ files: [f] })) return void (await navigator.share({ files: [f] }).catch(() => {}));
        const a = document.createElement('a');
        a.href = URL.createObjectURL(file);
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
      },
      say,
      hush,
      here: () => new Promise((give) => (navigator.geolocation ? navigator.geolocation.getCurrentPosition((p) => give({ lat: p.coords.latitude, lon: p.coords.longitude }), () => give(null), { timeout: 12_000, maximumAge: 2_000, enableHighAccuracy: true }) : give(null))),
      steps: async () => null,
      apps: async () => [],
      launch: () => {},
      // Only while the page stays open; the app's own notes come at any time.
      async remind(key, when, title, body) {
        clearTimeout(notes.get(key));
        const wait = when - Date.now();
        if (!title || wait <= 0 || wait > 864e5) return true;
        if (!('Notification' in window) || (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted')) return false;
        notes.set(key, setTimeout(() => void navigator.serviceWorker?.ready.then((r) => r.showNotification(title, { body, icon: at('brand/mark.webp') })).catch(() => {}), wait));
        return true;
      },
      callButton: async () => false,
      porch: async () => false,
      nearby: async () => false,
      async api(method, path, body) {
        const r = await fetch(at(`api${path}`), { method, credentials: 'same-origin', headers: { 'x-b4l': '1', ...(body instanceof Blob ? { 'content-type': body.type } : body === undefined ? {} : { 'content-type': 'application/json' }) }, body: body === undefined ? undefined : body instanceof Blob ? body : JSON.stringify(body) });
        return { status: r.status, data: await r.json().catch(() => null) };
      },
      async fetchFile(path) {
        const r = await fetch(at(`api${path}`), { headers: { 'x-b4l': '1' } });
        return r.ok ? r.blob() : null;
      },
      sight: async (name) => at(`pictures/${name}`),
      sabbath,
      resting: settings.sabbath,
      taken: async (until) => { if (until !== undefined) settings.taken = until; return settings.taken > Date.now() ? settings.taken : 0; },
      chapters: async () => (await chaptersRead()).size,
      ...daily(books),
      ...making(books),
      site: `${location.origin}${at('')}`,
    }, lang.code),
  );
  addEventListener('pagehide', flush);
  onDestroy(() => {
    flush();
    hush();
    daily(books).awake(false);
    removeEventListener('pagehide', flush);
  });
</script>

{#await ready then}<Rooms {page} {back} />{/await}
