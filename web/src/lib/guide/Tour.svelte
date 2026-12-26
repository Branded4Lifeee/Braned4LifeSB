<script lang="ts">
  // The tour: one question, then five stops done for real. It sits above the
  // bar at the foot while the site itself is used. The app has the same stops
  // (assets/guide/tours.json, lib/guide/tour.dart).
  import { onMount } from 'svelte';
  import { t, lang } from '../i18n/index.svelte';
  import LanguagePicker from '../i18n/LanguagePicker.svelte';
  import { at } from '../base';
  import type { Book } from '../data';
  import { settings, type Place } from '../settings.svelte';
  import { onChange } from '../user/store';
  import { ASK, g, LEADER, PATHS, type Path } from './guide.svelte';

  let { books, view, open, go, done }: { books: Book[]; view: string; open: (view: string) => void; go: (p: Place) => void; done: () => void } = $props();

  // "The leader's tour" in Settings asks for it by name.
  const asked = (() => {
    try {
      const k = sessionStorage.getItem('b4l.tourPath');
      sessionStorage.removeItem('b4l.tourPath');
      return k === 'leader' ? LEADER : null;
    } catch {
      return null;
    }
  })();
  let path: Path | null = $state(asked);
  let i = $state(0);
  let met = $state(false);
  let over = $state(false);
  let aloud = $state(false);
  let sound: HTMLAudioElement | null = null;
  const stop = $derived(path?.stops[i]);
  const spoken = $derived(!!path && path !== LEADER && (lang.code === 'en' || lang.code === 'es'));

  function pick(p: Path) {
    path = p;
    settings.why = p.key;
    begin(0);
  }
  function begin(n: number) {
    i = n;
    met = false;
    const s = path!.stops[n];
    if (s.do === 'read' && s.at) {
      const book = books.find((b) => b.code === s.at![0]);
      if (book) go({ book: book.id, chapter: Number(s.at[1]) });
    } else if (s.do === 'open' && s.open) open(s.open);
    if (aloud) play();
  }
  function play() {
    sound?.pause();
    sound = new Audio(at(`data/guide/${lang.code}-${path!.key}-${i + 1}.mp3`));
    void sound.play().catch(() => (aloud = false));
  }
  function hear() {
    aloud = !aloud;
    if (aloud) play();
    else sound?.pause();
  }
  function next() {
    if (i + 1 < path!.stops.length) begin(i + 1);
    else {
      sound?.pause();
      over = true;
    }
  }
  onMount(() => {
    if (asked) begin(0);
    // The chapter read to its end, or a verse kept: the stop is done.
    const end = () => {
      if (stop?.do === 'read' && view === 'read' && scrollY > 200 && scrollY + innerHeight > document.documentElement.scrollHeight - 500) met = true;
    };
    addEventListener('scroll', end, { passive: true });
    const off = onChange((what) => what === 'marks' && stop?.do === 'mark' && (met = true));
    return () => {
      removeEventListener('scroll', end);
      off();
      sound?.pause();
    };
  });
</script>

{#if !path}
  <div class="ask" role="dialog" aria-modal="true" aria-labelledby="ask-t">
    <div class="in">
      <LanguagePicker />
      <h2 id="ask-t">{g(ASK.title)}</h2>
      <p>{g(ASK.body)}</p>
      {#each PATHS as p (p.key)}
        <button class="path" onclick={() => pick(p)}><strong>{g(p.title)}</strong><span>{g(p.under)}</span></button>
      {/each}
      <button class="plainly" onclick={done}>{t('Just let me look around')}</button>
    </div>
  </div>
{:else if over}
  <div class="coach" role="status">
    <h2>{t('That’s the tour')}</h2>
    <p>{t('Look for the small ? at the top of any page when you want to know what it’s for.')}</p>
    <div class="line"><button class="go" onclick={done}>{t('Done')}</button></div>
  </div>
{:else if stop}
  <div class="coach" role="region" aria-label={t('Tour')} aria-live="polite">
    <div class="dots" aria-hidden="true">{#each path.stops as _, n}<i class:past={n <= i}></i>{/each}</div>
    <h2>{g(stop.title)}</h2>
    <p>{g(stop.body)}</p>
    <div class="line">
      <button onclick={done}>{t('Leave')}</button>
      {#if spoken}<button aria-pressed={aloud} onclick={hear}>{aloud ? t('Quiet') : t('Hear it')}</button>{/if}
      <button class="go" class:met onclick={next}>{met ? t('Done. Next') : i + 1 === path.stops.length ? t('Finish') : t('Next')}</button>
    </div>
  </div>
{/if}

<style>
  /* Room to scroll the page clear of the tour. */
  :global(body:has(.coach) main) { padding-bottom: 220px; }
  h2 { margin: 0; font-family: var(--reading-font); font-weight: 400; font-size: 1.45rem; line-height: 1.15; }
  p { margin: 0; line-height: 1.45; }
  button { min-height: 48px; border: 1px solid var(--line); border-radius: 999px; background: none; color: var(--text); padding: 0 var(--space-4); font: inherit; cursor: pointer; }
  button:active { transform: scale(0.98); }
  .go { margin-left: auto; border-color: var(--accent); background: var(--accent); color: var(--base); font-weight: 600; }
  .ask { position: fixed; inset: 0; z-index: 95; overflow-y: auto; background: var(--base); }
  .in { display: grid; gap: var(--space-3); max-width: 520px; min-height: 100%; margin: 0 auto; padding: max(var(--space-5), env(safe-area-inset-top)) var(--space-5) var(--space-6); align-content: center; }
  .ask h2 { margin-top: var(--space-5); font-size: clamp(2.2rem, 10vw, 3rem); }
  .ask p { margin-bottom: var(--space-3); color: var(--muted); }
  .path { display: grid; gap: 2px; min-height: 76px; padding: var(--space-3) var(--space-4); border-radius: var(--radius); background: var(--surface); text-align: left; align-content: center; }
  .path strong { font-family: var(--reading-font); font-weight: 500; font-size: 1.3rem; }
  .path span { color: var(--muted); }
  .plainly { border: 0; color: var(--accent); }
  .coach {
    position: fixed; z-index: 60; left: 50%; bottom: calc(104px + env(safe-area-inset-bottom)); translate: -50% 0;
    display: grid; gap: var(--space-2); width: min(94vw, 480px); max-height: 60dvh; overflow-y: auto; padding: var(--space-4);
    border: 1px solid color-mix(in srgb, var(--accent) 50%, var(--line)); border-radius: var(--radius-lg); background: var(--raised); color: var(--text); box-shadow: var(--elev-3);
    animation: up var(--dur-calm) var(--ease-out);
  }
  @keyframes up { from { transform: translateY(30px); opacity: 0; } }
  .line { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-top: var(--space-2); }
  .dots { display: flex; gap: 5px; }
  .dots i { flex: 1; height: 3px; border-radius: 3px; background: var(--line); }
  .dots .past { background: var(--accent); }
  @media (prefers-reduced-motion: reduce) { .coach { animation: none; } }
</style>
