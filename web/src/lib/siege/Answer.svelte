<script lang="ts">
  // One of Siege's answers (or sermon plans): paragraphs, headings and lists,
  // with verse chips that open the real text, and original-word chips.
  import type { Book } from '../data';
  import { blocks } from './answer';
  import Verse from './Verse.svelte';
  import Word from './Word.svelte';

  let { text, nameOf, byCode, open, verses = {} }: { text: string; nameOf: (ref: string) => string; byCode: Map<string, Book>; open: (ref: string) => void; /** Verse words to show instead of the page's own, by token. */ verses?: Record<string, string> } = $props();
  let openRef: string | null = $state(null);
  const all = $derived(blocks(text));
</script>

{#each all as b, n}
  {#if b.kind === 'quote'}
    <Verse ref={b.ref} name={nameOf(b.ref)} {byCode} quote words={verses[b.ref]} open={() => open(b.ref)} />
  {:else}
    <svelte:element this={b.kind === 'h' ? 'h3' : 'p'} class:li={b.kind === 'li'}>
      {#each b.parts as p}
        {#if p.t === 'text'}{#if p.b}<strong>{p.s}</strong>{:else if p.i}<em>{p.s}</em>{:else}{p.s}{/if}{:else if p.t === 'ref'}<button class="chip" aria-expanded={openRef === `${n}:${p.ref}`} onclick={() => (openRef = openRef === `${n}:${p.ref}` ? null : `${n}:${p.ref}`)}>{nameOf(p.ref)}</button>{:else}<Word strong={p.strong} />{/if}
      {/each}
    </svelte:element>
    {#each b.parts as p}
      {#if p.t === 'ref' && openRef === `${n}:${p.ref}`}<Verse ref={p.ref} name={nameOf(p.ref)} {byCode} open={() => open(p.ref)} />{/if}
    {/each}
  {/if}
{/each}

<style>
  p { margin: 0 0 0.7em; }
  p.li { padding-left: 1.1em; position: relative; }
  p.li::before { content: ''; position: absolute; left: 0.25em; top: 0.75em; width: 5px; height: 5px; border-radius: 50%; background: var(--accent); }
  h3 { font-family: var(--ui-font); font-size: 0.95rem; margin: 0.9em 0 0.3em; }
  .chip { display: inline; padding: 0 0.45em; margin: 0 0.05em; border-radius: 999px; border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent); background: color-mix(in srgb, var(--accent) 12%, transparent); color: var(--accent); font-family: var(--ui-font); font-size: 0.85em; line-height: 1.5; white-space: nowrap; cursor: pointer; }
  .chip:hover, .chip[aria-expanded='true'] { background: color-mix(in srgb, var(--accent) 25%, transparent); }
</style>
