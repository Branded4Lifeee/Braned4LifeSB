<script lang="ts">
  // What Siege wrote for a page, piece by piece, each with its name and its passages.
  import type { Snippet } from 'svelte';
  import { t } from '../host';
  import type { Part } from '../siege';
  import Ref from './Ref.svelte';
  let { parts, names, lead = [], more }: { parts: Part[]; /** What each mark is called, in the page's order. */ names: [string, string][]; /** Marks shown large. */ lead?: string[]; more?: Snippet } = $props();
</script>

<div class="answer" aria-live="polite">
  {#each names as [k, name] (k)}{@const mine = parts.filter((p) => p.k === k)}
    {#if mine.length}<section class:lead={lead.includes(k)}>{#if name}<h3>{name}</h3>{/if}
      {#each mine as p, i (i)}<div class="one">{#if p.t}<p>{p.t}</p>{/if}{#each p.refs as r (r)}<Ref at={r} />{/each}</div>{/each}</section>{/if}
  {/each}
  {@render more?.()}
  <p class="note">{t('Siege is an AI trained on the Bible, and it can be wrong. Read the passages yourself.')}</p>
</div>

<style>
  .answer { margin-top: var(--space-5); } section { margin: 0 0 var(--space-5); } .one + .one { margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--line); }
  p { margin: 0; font-family: var(--reading-font); font-size: 1.1rem; line-height: 1.55; text-wrap: pretty; } .lead p { font-size: clamp(1.3rem, 5.4vw, 1.7rem); line-height: 1.35; }
  .note { font: 0.9rem/1.5 var(--ui-font); }
</style>
