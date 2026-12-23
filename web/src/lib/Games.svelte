<script lang="ts">
  // The games (src/games), over the whole screen. The app shows the same ones.
  import { onMount, untrack } from 'svelte';
  import { mountGames, type Mounted } from '../games/hub';
  import { settings, type Place } from './settings.svelte';
  import { lookCode, lookOf } from './page/look';
  import type { Prayer } from './user/store';
  import { chaptersRead, getValue, memories, MEMORY_GAPS, setValue } from './user/store';
  import { dayNumber } from './user/backup';
  import { at } from './base';
  import { t } from './i18n/index.svelte';
  import { calm } from './motion';
  import { hush, say } from './speech';

  let { game, go, close, went, signIn }: { signIn: () => void; game: string | null; go: (p: Place) => void; close: () => void; went: (key: string | null) => void } = $props();
  const WEEK = 7;
  let box: HTMLElement;
  let games: Mounted | null = null;
  /** The game on the screen, so an address the games set is not opened twice. */
  let now: string | null = null;

  onMount(() => {
    let gone = false;
    const before = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    void (async () => {
      const [state, read, prayers, verses] = await Promise.all([getValue<string>('games'), chaptersRead(), getValue<Prayer[]>('prayers'), memories()]).catch(() => [undefined, new Map<string, number>(), undefined, []] as const);
      if (gone) return;
      now = game;
      games = mountGames(
        box,
        {
          t,
          art: (n, large) => at(`data/art/${large ? 'hero' : 'thumb'}/${String(n).padStart(3, '0')}.webp`),
          sound: (name) => fetch(at(`sounds/${name}.mp3`)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(name)))),
          state: state ?? null,
          save: (s) => void setValue('games', s).catch(() => {}),
          read: Object.fromEntries(read),
          prayed: (prayers ?? []).some((p) => p.at > Date.now() - WEEK * 864e5),
          learned: verses.some((v) => v.box > 0 && v.due - MEMORY_GAPS[v.box] > dayNumber(new Date()) - WEEK),
          open: (p) => go({ book: p.book, chapter: p.chapter, verse: p.verse }),
          close,
          went: (key) => {
            if (key === now) return;
            now = key;
            went(key);
          },
          say,
          hush,
          async share(text) {
            const all = `${text}\n${location.origin}${at('games')}`;
            try {
              if (navigator.share) return await navigator.share({ text: all }), false;
              await navigator.clipboard.writeText(all);
              return true;
            } catch {
              return false;
            }
          },
          buzz: (ms) => void navigator.vibrate?.(ms),
          calm: calm(),
          async api(method, path, body) {
            const r = await fetch(at(`api${path}`), { method, credentials: 'same-origin', headers: { 'x-b4l': '1', ...(body === undefined ? {} : { 'content-type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) });
            return { status: r.status, data: await r.json().catch(() => null) };
          },
          signIn,
          look: settings.theme === 'mine' && settings.own ? lookCode(settings.own) : null,
          wear(code) {
            const look = code ? lookOf(code) : null;
            if (look) settings.own = look;
            settings.theme = look ? 'mine' : 'dark';
          },
        },
        game,
      );
    })();
    return () => {
      gone = true;
      hush();
      games?.destroy();
      document.documentElement.style.overflow = before;
    };
  });
  // The browser's back button, or another game picked from the menu.
  $effect(() => {
    const key = game;
    untrack(() => {
      if (games && key !== now) games.show((now = key));
    });
  });
</script>

<div bind:this={box}></div>
