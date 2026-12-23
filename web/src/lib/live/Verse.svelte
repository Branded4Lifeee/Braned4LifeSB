<script lang="ts">
  // A verse and its reference, read from the reader's own Bible.
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { placeName, resolveRef } from '../refs';
  import { verseText } from '../data';

  let { ref = '', at = null, books, go }: { ref?: string; at?: Place | { book: number; chapter: number; verse: number } | null; books: Book[]; go?: (p: Place) => void } = $props();
  const place = $derived(at ?? resolveRef(ref, books));
  let words = $state('');
  $effect(() => {
    const p = place;
    words = '';
    if (p?.verse) verseText(p.book, p.chapter, p.verse).then((w) => p === place && (words = w.replace(/\s+/g, ' ').trim()), () => {});
  });
</script>

{#if place}
  <blockquote>
    <p>{words}</p>
    {#if go}<button onclick={() => go?.({ book: place.book, chapter: place.chapter, verse: place.verse || undefined })}>{placeName(place, books)}</button>{:else}<cite>{placeName(place, books)}</cite>{/if}
  </blockquote>
{/if}

<style>
  blockquote { margin: 0 0 14px; }
  p { margin: 0 0 4px !important; font-family: var(--reading-font); font-size: 1.12rem; line-height: 1.5; }
  button, cite { min-height: 32px; padding: 0; border: 0; background: none; color: var(--accent); font: inherit; font-size: 0.92rem; font-style: normal; font-weight: 700; }
  button { cursor: pointer; }
</style>
