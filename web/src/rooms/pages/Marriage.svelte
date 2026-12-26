<script lang="ts">
  import { host, isoDay, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import nights from '../content/marriage.json';
  import Ref from '../parts/Ref.svelte';
  const s = keep<{ done: Record<number, string>; notes: Record<number, string> }>('marriage', { done: {}, notes: {} });
  const next = $derived(Math.max(0, nights.findIndex((_, i) => !s.done[i])));
  let picked = $state<number | null>(null);
  const i = $derived(picked ?? next);
  let step = $state(0);
  const n = $derived(nights[i]);
  const go = (k: number) => { picked = k; step = 0; scrollTo(0, 0); };
</script>

{#key i}
  <div class="hero" lang={tongue()}><img src={host.art([75, 82, 78, 92, 57, 36][i % 6], true)} alt="" /><span class="eyebrow">{t('Night {n} of {all}', { n: i + 1, all: nights.length })}</span><h2>{n[0]}</h2></div>
{/key}
<div class="cards" lang={tongue()}>
  <article class="card"><span class="eyebrow">1. {t('Read it to each other')}</span><Ref at={n[1]} big /></article>
  {#if step > 0}<article class="card in"><span class="eyebrow">2. {t('Each answers. The other only listens.')}</span><h3 class="q">{n[2]}</h3></article>{/if}
  {#if step > 1}<article class="card in"><span class="eyebrow">3. {t('Pray it together')}</span><p class="pray">{n[3]}</p></article>{/if}
</div>
{#if step < 2}<button class="btn wide" onclick={() => step++}>{step ? t('Now pray') : t('Now the question')}</button>
{:else}
  <label>{t('Something to remember from tonight')}<textarea value={s.notes[i] ?? ''} oninput={(e) => (s.notes[i] = e.currentTarget.value)}></textarea></label>
  <button class="btn wide" onclick={() => { s.done[i] = isoDay(); go(Math.min(nights.length - 1, i + 1)); }}>{t('Good night')}</button>
{/if}
<h2>{t('Every night')}</h2>
<div class="cards two" lang={tongue()}>{#each nights as x, k}<button class="card" class:on={k === i} onclick={() => go(k)}><strong>{s.done[k] ? '✓ ' : ''}{x[0]}</strong></button>{/each}</div>
<p class="note">{t('These nights are for two people who are safe with each other. If you are afraid of your husband or wife, this is not a problem to pray away alone. Please talk to someone you trust, or a domestic violence line.')}</p>

<style>
  .in { animation: in 600ms var(--ease-out); } @keyframes in { from { opacity: 0; transform: translateY(18px); } }
  .q { font-size: 1.6rem; } .pray { font-family: var(--reading-font); font-size: 1.2rem; }
</style>
