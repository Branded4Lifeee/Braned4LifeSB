<script lang="ts">
  // Four floor plans at one scale. The slider melts one into the next.
  import { t, tongue } from '../host';
  import temples from '../content/temples.json';
  import Ref from '../parts/Ref.svelte';
  type Part = [string, string, number, number, number, number, string, string];
  let at = $state(0);
  let picked = $state<Part | null>(null);
  const near = $derived(Math.round(at));
  const T = $derived(temples[near]);
  const FILL: Record<string, string> = { holiest: '#f0b84d', gold: '#ffe08a', holy: '#c98a3c', court: '#4a3a26', bronze: '#b5673a', stone: '#8d8374', wall: '#6b5b45', outer: '#2c241b', water: '#4f8fb0', room: '#6b5b45', gate: '#a8926a' };
  // Every plan drawn round the Most Holy Place, so they sit on one another.
  const centre = (k: number) => { const p = temples[k].parts.find((x) => x[1] === 'holiest') as Part; return [p[2] + p[4] / 2, p[3] + p[5] / 2]; };
  const big = $derived.by(() => { const s = (k: number) => Math.max(...temples[k].size) * 1.06; const k = Math.min(temples.length - 2, Math.floor(at)); return s(k) + (s(k + 1) - s(k)) * (at - k); });
  const show = (k: number) => Math.max(0, 1 - Math.abs(at - k));
  // Keep the whole court in view, whichever way it reaches from the centre.
  const mid = $derived.by(() => { const o = (k: number) => { const [cx, cy] = centre(k); return [temples[k].size[0] / 2 - cx, temples[k].size[1] / 2 - cy]; }; const k = Math.min(temples.length - 2, Math.floor(at)); const [a, b] = [o(k), o(k + 1)]; const f = at - k; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; });
</script>

<svg class="map plan" viewBox="{mid[0] - big / 2} {mid[1] - big / 2} {big} {big}" role="img" aria-label={T.t}>
  {#each temples as x, k}
    {#if show(k) > 0.01}
      {@const [cx, cy] = centre(k)}
      <g transform="translate({-cx} {-cy})" opacity={show(k)}>
        <rect width={x.size[0]} height={x.size[1]} fill="#1f1911" stroke="#8c7a5c" stroke-width={big / 250} />
        {#each x.parts as raw}
          {@const p = raw as Part}
          <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
          <rect x={p[2]} y={p[3]} width={p[4]} height={p[5]} fill={FILL[p[1]] ?? '#5a4a34'} fill-opacity={picked === raw ? 1 : 0.82} stroke={picked === raw ? '#fff' : '#0b0a08'} stroke-width={big / (picked === raw ? 180 : 400)} onclick={() => { at = k; picked = p; }} style="cursor:pointer" />
        {/each}
      </g>
    {/if}
  {/each}
</svg>
<input type="range" min="0" max={temples.length - 1} step="0.01" bind:value={at} oninput={() => (picked = null)} onchange={() => (at = near)} aria-label={t('Time')} aria-valuetext={T.t} />
<div class="seg">{#each temples as x, k}<button aria-pressed={near === k} onclick={() => { at = k; picked = null; }} lang={tongue()}>{x.t}</button>{/each}</div>
<div lang={tongue()}>
  {#if picked}<article class="card"><h3>{picked[0]}</h3><p>{picked[7]}</p><Ref at={picked[6]} /></article>{/if}
  <span class="eyebrow">{T.when}</span><h2 class="nm">{T.t}</h2><p class="lead">{T.x}</p><Ref at={T.ref} />
  <h2>{t('Tap a part')}</h2>
  <div class="cards">{#each T.parts as raw}{@const p = raw as Part}<button class="card" class:on={picked === raw} onclick={() => { picked = p; scrollTo({ top: 0, behavior: 'smooth' }); }}><strong><i style="background:{FILL[p[1]] ?? '#5a4a34'}"></i>{p[0]}</strong><span>{p[7]}</span></button>{/each}</div>
</div>
<p class="note">{t('Drawn to one scale, in cubits. A cubit is about 18 inches or 45 cm.')}</p>

<style>
  .plan { aspect-ratio: 1; }
  .nm { margin-top: 0 !important; }
  i { display: inline-block; width: 12px; height: 12px; border-radius: 4px; margin-inline-end: 9px; }
</style>
