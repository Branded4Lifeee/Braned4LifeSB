<script lang="ts">
  // The farming year as a wheel: tap a month, or let today's come up.
  import { t, tongue } from '../host';
  import months from '../content/seasons.json';
  import Ref from '../parts/Ref.svelte';
  // Nisan starts in the second half of March, near enough for a farmer.
  const today = new Date();
  const now = (today.getMonth() + 12 - 2 + (today.getDate() >= 16 ? 0 : -1)) % 12;
  let i = $state(now);
  const m = $derived(months[i]);
  const SKY = ['#7fae6a', '#a9b356', '#cfb04d', '#e0a43f', '#e08a35', '#d46f35', '#b56a3c', '#8d7350', '#5f7d8f', '#4d6f94', '#5b83a3', '#6c9c86'];
  const wedge = (k: number) => {
    const a = ((k - 0.5) / 12) * Math.PI * 2 - Math.PI / 2, b = a + Math.PI / 6 - 0.03;
    const p = (r: number, x: number) => `${(100 + r * Math.cos(x)).toFixed(2)} ${(100 + r * Math.sin(x)).toFixed(2)}`;
    return `M${p(96, a)}A96 96 0 0 1 ${p(96, b)}L${p(52, b)}A52 52 0 0 0 ${p(52, a)}Z`;
  };
</script>

<svg viewBox="0 0 200 200" class="wheel" role="group" aria-label={t('The months of the Bible year')}>
  {#each months as x, k}
    {@const a = (k / 12) * Math.PI * 2 - Math.PI / 2 - 0.015}
    <g role="button" tabindex="0" aria-pressed={k === i} aria-label={x.m} onclick={() => (i = k)} onkeydown={(e) => e.key === 'Enter' && (i = k)}>
      <path d={wedge(k)} fill={SKY[k]} opacity={k === i ? 1 : 0.42} />
      <text x={100 + 74 * Math.cos(a)} y={100 + 74 * Math.sin(a)} transform="rotate({(k / 12) * 360 + (k > 3 && k < 9 ? 180 : 0)} {100 + 74 * Math.cos(a)} {100 + 74 * Math.sin(a)})" text-anchor="middle" dominant-baseline="middle" font-size="8.5" font-weight="700" fill="#120e09">{x.m}</text>
    </g>
  {/each}
  <text x="100" y="97" text-anchor="middle" font-size="15" class="c">{m.m}</text>
  <text x="100" y="109" text-anchor="middle" font-size="6.5" class="s">{m.ours}</text>
</svg>
{#if i === now}<p class="note mid">{t('About now, in Israel')}</p>{/if}
<div lang={tongue()}>
  <div class="cards">
    <article class="card"><span class="eyebrow">{t('The sky')}</span><p>{m.sky}</p></article>
    <article class="card"><span class="eyebrow">{t('The fields')}</span><p>{m.farm}</p></article>
    {#if m.feast}<article class="card"><span class="eyebrow">{t('The feasts')}</span><p>{m.feast}</p></article>{/if}
  </div>
  <h2>{t('In this month')}</h2>
  <div class="cards">{#each m.stories as [n, ref, x]}<article class="card"><h3>{n}</h3><p>{x}</p><Ref at={ref} /></article>{/each}</div>
</div>

<style>
  .wheel { display: block; width: min(100%, 480px); margin: 0 auto; }
  g { cursor: pointer; outline: none; }
  g:focus-visible path { stroke: var(--text); stroke-width: 1.5; }
  path { transition: opacity 300ms; }
  .c { fill: var(--text); font-family: var(--reading-font); font-weight: 600; }
  .s { fill: var(--muted); }
  .mid { text-align: center; margin: 4px 0; }
</style>
