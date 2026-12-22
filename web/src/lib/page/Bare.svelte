<script lang="ts">
  // The original page: the book with no verse numbers, headings or chapter
  // breaks, which were all added much later. Or as it was first written, in
  // Hebrew without vowels and Greek with no spaces.
  import { t } from '../i18n/index.svelte';
  import { load, type Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { asWritten } from './page';
  let { place, books, close }: { place: Place; books: Book[]; close: () => void } = $props();
  const book = $derived(books.find((b) => b.id === place.book)!);
  let first = $state(false);
  type Raw = [string, string | null, string, string | null, string | null, { g?: 1 } | null];
  const all = $derived(load<Raw[][]>(`text/${place.book}.json`));
  // svelte-ignore state_referenced_locally
  let upto = $state(place.chapter);
  // From the open chapter on; the start of the book is a tap away.
  // svelte-ignore state_referenced_locally
  let from = $state(place.chapter);
  function paragraphs(chapters: Raw[][]): string[] {
    const out: string[] = [];
    for (const c of chapters) for (const [label, , english, , , setting] of c) {
      if (label === '0') continue;
      if (!out.length || (setting?.g && out[out.length - 1].length > 500)) out.push('');
      out[out.length - 1] += `${out[out.length - 1] ? ' ' : ''}${english.replace(/\s+/g, ' ')}`;
    }
    return out;
  }
  const lang = (cs: Raw[][]) => cs.flat().find((v) => v[3])?.[4] ?? null;
  function toBody(node: HTMLElement) {
    document.body.appendChild(node);
    node.focus({ preventScroll: true });
    return { destroy: () => node.remove() };
  }
  let end: HTMLElement | undefined = $state();
  $effect(() => {
    if (!end) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && upto < book.chapters && upto++, { rootMargin: '800px' });
    void upto;
    io.observe(end);
    return () => io.disconnect();
  });
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="page" use:toBody role="dialog" aria-modal="true" aria-label={t('The original page')} tabindex="-1" onkeydown={(e) => { e.stopPropagation(); if (e.key === 'Escape') close(); }}>
  <div class="tools">
    <button aria-pressed={!first} onclick={() => (first = false)}>{t('In English')}</button>
    <button aria-pressed={first} onclick={() => (first = true)}>{t('As first written')}</button>
    <button class="leave" onclick={close} aria-label={t('Close')}>✕</button>
  </div>
  {#await all then chapters}
    {@const shown = chapters.slice(from - 1, upto)}
    {#if from > 1}<button class="start" onclick={() => ((from = 1))}>{t('Read from the start of the book')}</button>{/if}
    {#if first}
      {@const l = lang(shown)}
      {#if l}
        <p class="first" class:hebrew={l !== 'el'} lang={l} dir={l === 'el' ? 'ltr' : 'rtl'}>{#each shown as c}{#each c as v}{#if l === 'el'}{asWritten(v[3] ?? '')}{:else}{(v[3] ?? '').normalize('NFD').replace(/[\u0591-\u05c7]/g, '').replace(/[־׀׃]/g, ' ')}{' '}{/if}{/each}{/each}</p>
        <p class="note">{l === 'el' ? t('Greek was written in capitals with no spaces between the words. This is how the first readers met it.') : t('Hebrew was written with no vowels. The dots came about a thousand years later.')}</p>
      {:else}<p class="note">{t('The original of this book is not in the app.')}</p>{/if}
    {:else}
      <article lang="en">
        {#each paragraphs(shown) as p}<p>{p}</p>{/each}
      </article>
    {/if}
    <div bind:this={end}></div>
    {#if upto >= book.chapters}<p class="note">{t('Chapters were added about the year 1200, and verse numbers in 1551.')}</p>{/if}
  {/await}
</div>

<style>
  .page { position: fixed; inset: 0; z-index: 90; overflow-y: auto; overscroll-behavior: contain; padding: calc(84px + env(safe-area-inset-top, 0px)) max(26px, calc(50vw - 330px)) 120px; background: var(--base); color: var(--text); outline: none; animation: in 500ms var(--ease-out) both; }
  @keyframes in { from { opacity: 0; } }
  article p { margin: 0 0 0; font: calc(1.22rem) / 1.72 var(--reading-font); text-indent: 1.6em; text-wrap: pretty; }
  article p:first-child { text-indent: 0; }
  article p:first-child::first-letter { float: left; padding: 6px 10px 0 0; color: var(--accent); font-size: 4.2em; line-height: 0.76; }
  .first { margin: 0; overflow-wrap: anywhere; word-break: break-all; font: 1.35rem / 1.8 'Spectral', serif; letter-spacing: 0.06em; }
  .first.hebrew { word-break: normal; font-size: 1.7rem; }
  .note { margin: var(--space-6) auto; text-align: center; color: var(--muted); }
  .tools { position: fixed; z-index: 2; top: calc(12px + env(safe-area-inset-top, 0px)); left: 0; right: 0; display: flex; justify-content: center; gap: 8px; }
  .tools button, .start { min-height: 44px; padding: 0 18px; border: 1px solid var(--line); border-radius: 999px; background: var(--raised); color: var(--text); font: inherit; cursor: pointer; }
  .tools button[aria-pressed='true'] { border-color: var(--accent); color: var(--accent); }
  .tools .leave { width: 44px; padding: 0; }
  .start { display: block; margin: 0 auto var(--space-5); }
  @media (prefers-reduced-motion: reduce) { .page { animation: none; } }
</style>
