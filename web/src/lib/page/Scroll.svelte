<script lang="ts">
  // Scroll mode: the book as one parchment between two wooden rods, unrolling
  // sideways, column after column. Chapters are sewn on as you come to them.
  import { t } from '../i18n/index.svelte';
  import { tick } from 'svelte';
  import { chapter as loadChapter, type Book, type Verse } from '../data';
  import type { Place } from '../settings.svelte';
  let { place, books, close }: { place: Place; books: Book[]; close: (at: Place) => void } = $props();
  // svelte-ignore state_referenced_locally
  const start = place;
  const book = $derived(books.find((b) => b.id === start.book)!);
  let sheets: { chapter: number; verses: Verse[] }[] = $state([]);
  let box: HTMLElement | undefined = $state();
  let far = $state(0);
  let here = start.chapter;
  let busy = false;
  async function sew(chapter: number) {
    if (busy || chapter < 1 || chapter > book.chapters || sheets.some((s) => s.chapter === chapter)) return;
    busy = true;
    try {
      const verses = await loadChapter(start.book, chapter);
      sheets = [...sheets, { chapter, verses }];
      await tick();
    } finally {
      busy = false;
      moved();
    }
  }
  $effect(() => void sew(start.chapter));
  function moved() {
    if (!box) return;
    far = box.scrollLeft;
    const last = sheets[sheets.length - 1]?.chapter ?? start.chapter;
    if (box.scrollLeft + box.clientWidth * 2.5 > box.scrollWidth) void sew(last + 1);
    const middle = box.getBoundingClientRect().left + box.clientWidth / 2;
    for (const el of box.querySelectorAll<HTMLElement>('[data-c]')) if (el.getBoundingClientRect().left < middle) here = Number(el.dataset.c);
  }
  // A wheel turns the rods too.
  function wheel(e: WheelEvent) {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && box) {
      box.scrollLeft += e.deltaY;
      e.preventDefault();
    }
  }
  function toBody(node: HTMLElement) {
    document.body.appendChild(node);
    node.addEventListener('wheel', wheel, { passive: false });
    box?.focus({ preventScroll: true });
    return { destroy: () => node.remove() };
  }
  const leave = () => close({ book: start.book, chapter: here });
  function key(e: KeyboardEvent) {
    e.stopPropagation();
    if (e.key === 'Escape') leave();
    if (box && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) box.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * 320, behavior: 'smooth' });
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_no_noninteractive_tabindex -->
<div class="desk" use:toBody role="dialog" aria-modal="true" aria-label={t('Scroll mode')} tabindex="-1" onkeydown={key}>
  <button class="leave" onclick={leave} aria-label={t('Close')}><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
  <div class="scroll" lang="en" bind:this={box} onscroll={moved} tabindex="0" role="region" aria-label={book.name}>
    <div class="skin">
      <h1 class="name">{book.name}</h1>
      {#each sheets as s (s.chapter)}
        {#if book.chapters > 1}<span class="chapter" data-c={s.chapter}>{s.chapter}</span>{:else}<span data-c={s.chapter}></span>{/if}
        {#each s.verses as v, i (i)}{#if v.label !== '0'}{v.english.replace(/\s+/g, ' ')}{' '}{/if}{/each}
      {/each}
    </div>
  </div>
  <div class="rod left" style="--turn: {-far % 40}px" aria-hidden="true"></div>
  <div class="rod right" style="--turn: {-far % 40}px" aria-hidden="true"></div>
</div>

<style>
  .desk { position: fixed; inset: 0; z-index: 90; display: grid; align-items: center; background: radial-gradient(80% 70% at 50% 45%, #3a2413, #160c06 75%); outline: none; animation: in 500ms var(--ease-out) both; }
  @keyframes in { from { opacity: 0; } }
  .scroll { height: min(76vh, 640px); margin: 0 clamp(18px, 5vw, 60px); overflow-x: auto; overflow-y: hidden; overscroll-behavior: contain; scrollbar-width: none; outline: none; box-shadow: 0 24px 60px rgb(0 0 0 / 0.6);
    background: linear-gradient(rgb(90 50 15 / 0.32), transparent 7%, transparent 93%, rgb(90 50 15 / 0.36)), repeating-linear-gradient(90deg, rgb(120 80 30 / 0.05) 0 3px, transparent 3px 11px), #e5cf9f; }
  .scroll::-webkit-scrollbar { display: none; }
  .skin { box-sizing: border-box; height: 100%; width: max-content; min-width: 100%; padding: clamp(26px, 6vh, 52px) 44px; columns: auto; column-width: min(300px, 72vw); column-gap: 40px; column-rule: 1px solid rgb(90 50 15 / 0.16); column-fill: auto; color: #2b1a0b; font: 1.12rem / 1.62 var(--reading-font); text-align: justify; hyphens: auto; }
  .name { margin: 0 0 0.6em; font: 500 2rem / 1.1 var(--reading-font); text-align: left; color: #7a2c12; }
  .chapter { margin-right: 0.4em; color: #8f3414; font-weight: 600; }
  .rod { position: absolute; top: 50%; width: clamp(18px, 5vw, 34px); height: min(88vh, 750px); translate: 0 -50%; border-radius: 12px; pointer-events: none; background: repeating-linear-gradient(90deg, transparent 0 7px, rgb(0 0 0 / 0.16) 7px 9px) var(--turn) 0, linear-gradient(90deg, #2c1507, #8d5426 45%, #40200b); box-shadow: 0 10px 26px rgb(0 0 0 / 0.55); }
  .rod.left { left: clamp(2px, 2vw, 28px); }
  .rod.right { right: clamp(2px, 2vw, 28px); }
  .leave { position: absolute; top: calc(8px + env(safe-area-inset-top, 0px)); right: 10px; z-index: 3; display: grid; place-items: center; width: 48px; height: 48px; border: 0; border-radius: 50%; background: rgb(255 255 255 / 0.1); color: #f3e4c6; cursor: pointer; }
  .leave svg { fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; }
  @media (prefers-reduced-motion: reduce) { .desk { animation: none; } }
</style>
