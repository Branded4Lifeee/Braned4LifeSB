<script lang="ts">
  // A road followed stop by stop: the map glides along, the story under it.
  import type { Snippet } from 'svelte';
  import { host, t, tongue } from '../host';
  import { around, project } from '../map';
  import { legPath } from '../../lib/visual/journeys';
  import Map from './Map.svelte';
  import Ref from './Ref.svelte';
  export interface Stop { n: string; lat: number; lon: number; ref: string; x: string; who?: string[] }
  let { stops, label, more }: { stops: Stop[]; label: string; more?: Snippet<[Stop, number]> } = $props();
  let i = $state(0);
  const pts = $derived(stops.map((s) => project(s.lat, s.lon)));
  const view = $derived(around([pts[Math.max(0, i - 1)], pts[i], pts[Math.min(pts.length - 1, i + 1)]], 1.1, 1.9));
  const s = $derived(stops[i]);
</script>

<Map {view} {label}>
  {#snippet children(span)}
    {#each pts.slice(1) as p, n}<path d={legPath(pts[n], p)} fill="none" stroke={n < i ? '#ffe3a3' : '#7d6a48'} stroke-width={span / (n < i ? 110 : 200)} stroke-dasharray={n < i ? 'none' : `${span / 90} ${span / 60}`} stroke-linecap="round" />{/each}
    {#each pts as p, n}<circle cx={p[0]} cy={p[1]} r={span / (n === i ? 48 : 90)} fill={n <= i ? '#e8b45c' : '#7d6a48'} stroke="#0b0a08" stroke-width={span / 260} />{/each}
    <circle cx={pts[i][0]} cy={pts[i][1]} r={span / 26} fill="none" stroke="#ffe3a3" stroke-width={span / 240} opacity="0.7" />
    <text x={pts[i][0]} y={pts[i][1] - span / 18} text-anchor="middle" font-size={span / 20} font-weight="600" stroke-width={span / 90}>{s.n}</text>
  {/snippet}
</Map>
<input type="range" min="0" max={stops.length - 1} bind:value={i} aria-label={t('Stop')} aria-valuetext={s.n} />
{#key i}
  <article class="card stop" class:calm={host.calm} aria-live="polite" lang={tongue()}>
    <span class="eyebrow">{t('Stop {n} of {all}', { n: i + 1, all: stops.length })}</span>
    <h3>{s.n}</h3>
    <p>{s.x}</p>
    {@render more?.(s, i)}
    <Ref at={s.ref} />
  </article>
{/key}
<div class="line even">
  <button class="btn soft" disabled={!i} onclick={() => i--}>{t('Back')}</button>
  <button class="btn" disabled={i === stops.length - 1} onclick={() => i++}>{t('Next stop')}</button>
</div>

<style>
  .stop { animation: in 420ms var(--ease-out); }
  .calm { animation: none; }
  @keyframes in { from { opacity: 0; transform: translateX(18px); } }
</style>
