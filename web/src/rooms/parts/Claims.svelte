<script lang="ts">
  // A teaching, claim by claim, each with its verdict and its verses. Shown by
  // Check this teaching, and by the page a shared one opens (lib/Shared.svelte).
  import { t } from '../../lib/i18n/index.svelte';
  import { tongue } from '../words';
  import type { Checked } from './claims';
  let { claims, words, name, open }: { claims: Checked[]; words: (ref: string) => Promise<string>; name: (ref: string) => string; open: (ref: string) => void } = $props();
  const VERDICT = $derived({ scripture: t('In Scripture'), context: t('Out of context'), absent: t('Not in the Bible'), debated: t('Christians differ on this'), unsure: t('Not settled by these verses') });
  const MARK = { scripture: 'M5 12.5l4.5 4.5L19 7.5', context: 'M9 5H5v14h4 M15 5h4v14h-4 M12 9v6', absent: 'M6 6l12 12 M18 6L6 18', debated: 'M12 4v16 M5 8h14 M5 8l-3 6h6z M19 8l-3 6h6z', unsure: 'M9 9a3 3 0 1 1 4 2.8c-.8.4-1 1-1 2.2 M12 18v.1' };
</script>

<ol>
  {#each claims as c, i (i)}
    <li class={c.verdict} style="--i:{i}">
      <header><svg viewBox="0 0 24 24" aria-hidden="true"><path d={MARK[c.verdict]} /></svg><strong>{VERDICT[c.verdict]}</strong></header>
      <h3>{c.claim}</h3>
      {#if c.why}<p>{c.why}</p>{/if}
      {#each c.refs as ref (ref)}
        <blockquote lang={tongue()}>{#await words(ref) then w}{w}{/await}<button onclick={() => open(ref)}>{name(ref)}</button></blockquote>
      {/each}
    </li>
  {/each}
</ol>

<style>
  ol { display: grid; gap: 16px; margin: var(--space-4) 0; padding: 0; list-style: none; }
  li { --c: #b9a27a; overflow: hidden; border-radius: 22px; border: 1px solid color-mix(in srgb, var(--c) 55%, transparent); background: var(--surface); box-shadow: var(--elev-1); padding: 0 var(--space-4) var(--space-4); animation: stamp 600ms calc(var(--i) * 130ms) var(--ease-out) backwards; }
  .scripture { --c: #6fa36a; } .context { --c: #d99a3d; } .absent { --c: #cf5b41; } .debated { --c: #6d93c4; }
  @keyframes stamp { from { opacity: 0; transform: translateY(26px) scale(0.97); } }
  @media (prefers-reduced-motion: reduce) { li { animation: none; } }
  header { display: flex; align-items: center; gap: 10px; margin: 0 calc(-1 * var(--space-4)); padding: 12px var(--space-4); background: var(--c); color: #14100b; font-size: 1.05rem; }
  svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
  h3 { margin: var(--space-4) 0 var(--space-2); font: 600 1.4rem/1.25 var(--reading-font); text-wrap: balance; }
  p { margin: 0; line-height: 1.6; }
  blockquote { margin: var(--space-4) 0 0; padding: 0; font-family: var(--reading-font); font-size: 1.08rem; line-height: 1.55; color: color-mix(in srgb, var(--text) 84%, var(--muted)); }
  blockquote button { display: block; min-height: 44px; padding: 0; border: 0; background: none; color: var(--accent); font: 600 0.95rem var(--ui-font); cursor: pointer; }
</style>
