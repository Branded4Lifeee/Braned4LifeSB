<script lang="ts">
  // One verse, read from the site's own Bible, with its name under it, which
  // opens it in the reader.
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { resolveRef } from '../refs';
  import { placed } from './say';
  import { wordsAt } from './moments';
  let { ref, books, go = null, big = false }: { ref: string; books: Book[]; go?: ((p: Place) => void) | null; big?: boolean } = $props();
  const place = $derived(resolveRef(ref, books));
</script>

<figure class:big>
  <blockquote lang="en">{#await wordsAt(ref, books)}&nbsp;{:then words}{words}{:catch}&nbsp;{/await}</blockquote>
  <figcaption>
    {#if go && place}<button onclick={() => go(place)}>{placed(ref, books)}</button>{:else}{placed(ref, books)}{/if}
  </figcaption>
</figure>

<style>
  figure { margin: var(--space-3) 0; }
  blockquote { margin: 0; font-family: var(--reading-font); font-size: 1.12rem; line-height: 1.6; text-wrap: pretty; }
  .big blockquote { font-size: clamp(1.5rem, 5.4vw, 2.3rem); line-height: 1.38; }
  figcaption { margin-top: 4px; }
  figcaption, button { color: var(--gold, var(--accent)); font: 600 0.92rem var(--ui-font); }
  button { min-height: 44px; padding: 0; border: 0; background: none; cursor: pointer; text-decoration: underline; text-underline-offset: 4px; text-decoration-color: color-mix(in srgb, currentColor 40%, transparent); }
</style>
