<script lang="ts">
  import { onDestroy } from 'svelte';
  import { t, tongue } from '../host';
  import data from '../content/empires.json';
  import { project, year } from '../map';
  import Map from '../parts/Map.svelte';
  import Ref from '../parts/Ref.svelte';
  type Frame = [number, number, [number, number][]];
  const LO = data.tides[0].y, HI = data.tides.at(-1)!.y + 40;
  let y = $state(-1000);
  let timer = $state<ReturnType<typeof setInterval> | null>(null);
  const near = $derived(data.tides.filter((x) => x.y <= y).at(-1) ?? data.tides[0]);
  /** Seen fully inside its years, and washing in and out over forty. */
  const seen = (f: Frame) => Math.max(0, Math.min(1, (y - f[0] + 40) / 40, (f[1] - y + 40) / 40));
  const d = (f: Frame) => { const p = f[2].map(([a, o]) => project(a, o)); const m = p.map((q, i) => { const r = p[(i + 1) % p.length]; return [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2]; }); return `M${m.at(-1)!.join(' ')}` + p.map((q, i) => `Q${q.join(' ')} ${m[i].join(' ')}`).join('') + 'Z'; };
  const middle = (f: Frame) => { const p = f[2].map(([a, o]) => project(a, o)); return [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length]; };
  const live = $derived(data.empires.flatMap((e) => (e.f as unknown as Frame[]).map((f) => ({ e, f, o: seen(f) })).filter((x) => x.o > 0)));
  const stop = () => { if (timer) clearInterval(timer); timer = null; };
  function play() { if (timer) return stop(); if (y >= HI - 5) y = LO; timer = setInterval(() => { if (y >= HI) stop(); else y = Math.min(HI, y + 6); }, 90); }
  onDestroy(stop);
</script>

<p class="when">{y < 0 ? -Math.round(y) : Math.round(y)}<small>{y < 0 ? 'BC' : 'AD'}</small></p>
<Map view={{ x: 18.5, y: 12.6, span: 36 }} label={t('Map of the empires in {year}', { year: year(Math.round(y)) })}>
  {#snippet children()}
    {#each live as { e, f, o } (e.n + f[0])}
      <path d={d(f)} fill={e.c} fill-opacity={o * 0.38} stroke={e.c} stroke-opacity={o} stroke-width="0.14" />
    {/each}
    {#each live.filter((x) => x.o > 0.6) as { e, f } (e.n + f[0])}{@const [cx, cy] = middle(f)}<text x={cx} y={cy} text-anchor="middle" font-size="1.35" font-weight="700" stroke-width="0.3">{e.n}</text>{/each}
    <circle cx={project(31.78, 35.23)[0]} cy={project(31.78, 35.23)[1]} r="0.28" fill="#fff" />
  {/snippet}
</Map>
<div class="line"><button class="btn" onclick={play} aria-label={timer ? t('Pause') : t('Play')}>{timer ? '❚❚' : '▶'}</button><input type="range" min={LO} max={HI} bind:value={y} oninput={stop} style="flex:1;width:auto" aria-label={t('Year')} aria-valuetext={year(Math.round(y))} /></div>
<article class="card" lang={tongue()}><span class="eyebrow">{t('From {year}', { year: year(near.y) })}</span><h3 aria-level="2">{near.t}</h3><p>{near.x}</p><Ref at={near.ref} /></article>
<div class="seg" style="margin-top:14px">{#each data.tides as x}<button aria-pressed={x === near} onclick={() => { stop(); y = x.y + 1; }}>{year(x.y)}</button>{/each}</div>
<p class="note">{t('Borders are drawn wide and simple. The white dot is Jerusalem.')}</p>

<style>
  .when { margin: 0 0 6px; font-family: var(--reading-font); font-weight: 600; font-size: clamp(3.4rem, 18vw, 6rem); line-height: 0.95; font-variant-numeric: tabular-nums; }
  small { font-size: 0.32em; margin-inline-start: 0.3em; color: var(--accent); letter-spacing: 0.08em; }
</style>
