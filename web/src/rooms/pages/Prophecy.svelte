<script lang="ts">
  import { host, named, t, tongue } from '../host';
  import all from '../content/prophecies.json';
  import Ref from '../parts/Ref.svelte';
  const list = all as [string, string, string][];
  const where = (ref: string) => { const i = host.books.findIndex((b) => b.code === ref.slice(0, 3)); const b = host.books[i]; return b ? b.id + (Number(/ (\d+)/.exec(ref)![1]) - 1) / b.chapters : 0; };
  // The Old Testament on the left half, the New on the right.
  const olds = list.map((x) => where(x[1])), news = list.map((x) => where(x[2]));
  const fit = (v: number, l: number[], a: number, b: number) => a + ((v - Math.min(...l)) / (Math.max(...l) - Math.min(...l) || 1)) * (b - a);
  const arcs = list.map((_, i) => ({ a: fit(olds[i], olds, 6, 178), b: fit(news[i], news, 214, 354) }));
  let i = $state(0);
  const p = $derived(list[i]);
</script>

<svg viewBox="0 0 360 190" class="arcs" role="img" aria-label={t('{n} lines from the Old Testament to the New', { n: list.length })}>
  {#each arcs as r, k}<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions --><path d="M{r.a} 172A{(r.b - r.a) / 2} {(r.b - r.a) / 2.25} 0 0 1 {r.b} 172" class:on={k === i} onclick={() => (i = k)} />{/each}
  <path class="on" d="M{arcs[i].a} 172A{(arcs[i].b - arcs[i].a) / 2} {(arcs[i].b - arcs[i].a) / 2.25} 0 0 1 {arcs[i].b} 172" />
  <circle cx={arcs[i].a} cy="172" r="4" /><circle cx={arcs[i].b} cy="172" r="4" />
  <text x="6" y="187">{t('Promised')}</text><text x="354" y="187" text-anchor="end">{t('Kept')}</text>
</svg>
<input type="range" min="0" max={list.length - 1} bind:value={i} aria-label={t('Prophecy')} aria-valuetext={p[0]} />
{#key i}
  <div lang={tongue()}>
    <h2 class="nm">{p[0]}</h2>
    <div class="pair"><article class="card"><span class="eyebrow">{t('Promised')}</span><Ref at={p[1]} /></article><article class="card"><span class="eyebrow">{t('Kept')}</span><Ref at={p[2]} /></article></div>
  </div>
{/key}
<div class="line even"><button class="btn soft" disabled={!i} onclick={() => i--}>{t('Back')}</button><button class="btn" disabled={i === list.length - 1} onclick={() => i++}>{t('Next')}</button></div>
<h2>{t('All of them')}</h2>
<div class="cards" lang={tongue()}>{#each list as x, k}<button class="card" class:on={k === i} onclick={() => { i = k; scrollTo(0, 0); }}><strong>{x[0]}</strong><span>{named(x[1])} · {named(x[2])}</span></button>{/each}</div>
<p class="note">{t('These are the lines the New Testament draws, or that Christians have long drawn. Jewish readers understand many of these passages differently.')}</p>

<style>
  .arcs { display: block; width: calc(100% + 2 * var(--space-5)); margin: 0 calc(-1 * var(--space-5)); background: radial-gradient(80% 100% at 50% 100%, color-mix(in srgb, var(--glow) 24%, transparent), transparent); }
  path { fill: none; stroke: var(--accent); stroke-opacity: 0.26; stroke-width: 1.1; cursor: pointer; }
  path.on { stroke: var(--text); stroke-opacity: 1; stroke-width: 2.6; pointer-events: none; }
  circle { fill: var(--accent); }
  text { fill: var(--muted); font: 600 9px var(--ui-font); }
  .nm { border: 0 !important; margin: 10px 0 !important; font-size: clamp(1.6rem, 7vw, 2.4rem) !important; line-height: 1.12; }
  .pair { display: grid; gap: 12px; }
  @media (min-width: 600px) { .pair { grid-template-columns: 1fr 1fr; } }
</style>
