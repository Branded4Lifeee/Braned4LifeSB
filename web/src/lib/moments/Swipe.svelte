<script lang="ts">
  // One verse at a time: the chapter as full screens to swipe, like stories.
  // With the pace on, the words light one after another at your speed, rest at
  // every comma, and turn the verse for you.
  import { t } from '../i18n/index.svelte';
  import { onMount, untrack } from 'svelte';
  import type { Book, Verse } from '../data';
  import type { Place } from '../settings.svelte';
  import { calm } from '../motion';
  import { placeName } from '../refs';
  import { step } from '../route.svelte';
  import { pause, versesOf } from './moments';
  import Stage from './Stage.svelte';

  let { books, place, close, go, finished }: { books: Book[]; place: Place; close: (verse: number) => void; go: (p: Place) => void; finished: () => void } = $props();
  let verses: Verse[] = $state([]);
  let i = $state(0);
  let track: HTMLElement | undefined = $state();
  let pacing = $state(false);
  let word = $state(-1);
  let wpm = $state(Number(localStorage.getItem('b4l.pace')) || 180);
  const next = $derived(step(place, 1, books));
  const number = (v: Verse | undefined) => parseInt(v?.label ?? '1', 10);
  const words = (v: Verse) => v.english.replace(/\s+/g, ' ').trim().split(' ');
  const width = () => track?.clientWidth || 1;

  $effect(() => localStorage.setItem('b4l.pace', String(wpm)));
  onMount(() => {
    void versesOf(place).then((v) => {
      verses = v;
      const from = Math.max(0, v.findIndex((x) => number(x) >= (place.verse ?? 1)));
      requestAnimationFrame(() => track?.scrollTo({ left: from * width(), behavior: 'instant' }));
    }, () => {});
  });
  function to(n: number) {
    track?.scrollTo({ left: Math.max(0, Math.min(verses.length, n)) * width(), behavior: calm() ? 'instant' : 'smooth' });
  }
  function scrolled() {
    if (!track) return;
    const n = Math.round(track.scrollLeft / width());
    if (n !== i) i = n;
  }
  // The last screen is the end of the chapter.
  let told = false;
  $effect(() => {
    if (verses.length && i >= verses.length && !told) {
      told = true;
      pacing = false;
      finished();
    }
  });
  $effect(() => {
    const v = verses[i];
    if (!pacing || !v) return;
    const list = words(v);
    let k = 0;
    let timer: ReturnType<typeof setTimeout>;
    const beat = () => {
      if (k >= list.length) {
        to(i + 1);
        return;
      }
      word = k;
      timer = setTimeout(beat, pause(list[k++], untrack(() => wpm)));
    };
    word = -1;
    timer = setTimeout(beat, 500);
    return () => clearTimeout(timer);
  });
  function key(e: KeyboardEvent) {
    if ((e.target as HTMLElement).closest('input')) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') to(i + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') to(i - 1);
    else if (e.key === ' ' && !(e.target as HTMLElement).closest('button')) pacing = !pacing;
    else return;
    e.preventDefault();
  }
  const size = (n: number) => (n > 320 ? 'clamp(1.2rem, 4.9vmin, 2.2rem)' : n > 180 ? 'clamp(1.45rem, 6vmin, 2.8rem)' : n > 90 ? 'clamp(1.8rem, 7.6vmin, 3.6rem)' : 'clamp(2.2rem, 9.4vmin, 4.6rem)');
</script>

<svelte:window onresize={() => track?.scrollTo({ left: i * width(), behavior: 'instant' })} />
<Stage label={t('One verse at a time')} close={() => close(number(verses[Math.min(i, verses.length - 1)]))}>
  <div class="bar" aria-hidden="true"><b style="transform: scaleX({verses.length ? Math.min(1, (i + 1) / verses.length) : 0})"></b></div>
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_no_noninteractive_tabindex -->
  <div class="track" bind:this={track} onscroll={scrolled} onkeydown={key} role="group" aria-label={placeName({ book: place.book, chapter: place.chapter }, books)} tabindex="0">
    {#each verses as v, n (n)}
      <section aria-hidden={n !== i}>
        {#if Math.abs(n - i) < 3}
          <p class="verse" class:pace={pacing && n === i} style="font-size: {size(v.english.length)}" lang="en">
            {#if pacing && n === i}{#each words(v) as w, k (k)}<span class:said={k <= word} class:now={k === word}>{w}</span>{' '}{/each}{:else}{v.english.replace(/\s+/g, ' ').trim()}{/if}
          </p>
          <p class="ref">{placeName({ book: place.book, chapter: place.chapter, verse: number(v) }, books)}</p>
        {/if}
      </section>
    {/each}
    {#if verses.length}
      <section class="end">
        <p class="verse" style="font-size: 2rem">{t('That is the whole chapter.')}</p>
        {#if next}<button class="pill main" tabindex={i >= verses.length ? 0 : -1} onclick={() => next && go(next)}>{placeName({ book: next.book, chapter: next.chapter }, books)}</button>{/if}
      </section>
    {/if}
  </div>
  <button class="side left" tabindex="-1" onclick={() => to(i - 1)} aria-label={t('Verse before')}></button>
  <button class="side right" tabindex="-1" onclick={() => to(i + 1)} aria-label={t('Next verse')}></button>
  <div class="foot">
    <button class="pill" aria-pressed={pacing} onclick={() => { if (i >= verses.length) to(0); pacing = !pacing; }}>{pacing ? t('Stop') : t('Set the pace')}</button>
    {#if pacing}<label>{t('{n} words a minute', { n: wpm })}<input type="range" min="60" max="420" step="10" bind:value={wpm} /></label>{/if}
  </div>
</Stage>

<style>
  .bar { position: absolute; z-index: 2; top: env(safe-area-inset-top, 0px); left: 0; right: 0; height: 3px; background: rgb(255 255 255 / 0.1); }
  .bar b { display: block; height: 100%; background: var(--gold); transform-origin: left; transition: transform 300ms var(--ease-out); }
  .track { position: relative; flex: 1; display: flex; overflow: auto hidden; scroll-snap-type: x mandatory; overscroll-behavior: contain; scrollbar-width: none; outline: none; }
  .track::-webkit-scrollbar { display: none; }
  section { flex: 0 0 100%; scroll-snap-align: start; scroll-snap-stop: always; display: flex; flex-direction: column; justify-content: safe center; padding: 76px max(26px, calc(50% - 440px)) 20px; overflow-y: auto; }
  .verse { margin: 0; font-family: var(--reading-font); line-height: 1.34; text-wrap: pretty; }
  .ref { margin: 20px 0 0; color: var(--gold); font-weight: 600; }
  .end { align-items: center; text-align: center; gap: 24px; }
  .pace span { opacity: 0.28; transition: opacity 160ms; }
  .pace .said { opacity: 0.85; }
  .pace .now { opacity: 1; color: #ffd98a; }
  .side { position: absolute; top: 90px; bottom: 120px; width: 15%; border: 0; background: none; cursor: pointer; }
  .left { left: 0; }
  .right { right: 0; }
  .foot { position: relative; display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 10px 20px; min-height: 96px; padding: 8px 18px calc(20px + env(safe-area-inset-bottom, 0px)); }
  label { display: grid; color: var(--soft); font-size: 0.92rem; }
  input { width: 200px; min-height: 32px; accent-color: var(--gold); }
  @media (hover: none) { .side { display: none; } }
</style>
