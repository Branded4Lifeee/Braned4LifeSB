<script lang="ts">
  // A verse in the Bible's own words, with its name under it, which opens it.
  import { openRef, tongue, wordsOf } from '../host';
  import { passage, ranged } from '../passage';
  let { at, big = false, bare = false }: { at: string; big?: boolean; bare?: boolean } = $props();
</script>

<figure class:big>
  {#if !bare}<blockquote lang={tongue()}>{#await /:\d+-\d+$/.test(at) ? passage(at, 5) : wordsOf(at)}&nbsp;{:then w}{w}{:catch}&nbsp;{/await}</blockquote>{/if}
  <button onclick={() => openRef(at)}>{ranged(at)}</button>
</figure>

<style>
  figure { margin: var(--space-2) 0 0; }
  blockquote { margin: 0; font-family: var(--reading-font); font-size: 1.1rem; line-height: 1.58; text-wrap: pretty; }
  .big blockquote { font-size: clamp(1.4rem, 5.2vw, 2rem); line-height: 1.38; }
  button { min-height: 44px; padding: 0; border: 0; background: none; color: var(--accent); font: 600 0.92rem var(--ui-font); cursor: pointer; text-decoration: underline; text-underline-offset: 4px; text-decoration-color: color-mix(in srgb, currentColor 40%, transparent); }
</style>
