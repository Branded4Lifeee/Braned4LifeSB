<script lang="ts">
  // Daily steps carry you along a road of the Bible. The phone counts them in
  // the app; on the website they are typed in.
  import { onMount } from 'svelte';
  import { host, isoDay, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import { around, project } from '../map';
  import { at, JOURNEYS, legPath } from '../../lib/visual/journeys';
  import Map from '../parts/Map.svelte';
  import Ref from '../parts/Ref.svelte';
  const s = keep<{ road: string | null; walked: Record<string, Record<string, number>>; last: number | null; seen: number }>('walk', { road: null, walked: {}, last: null, seen: -1 });
  let typed = $state('');
  let counts = $state(false);
  const STEPS_KM = 1310;
  const km = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => {
    const r = Math.PI / 180, x = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(x));
  };
  const lengths = (j: (typeof JOURNEYS)[number]) => j.stops.slice(1).map((p, i) => km(j.stops[i], p));
  const total = (j: (typeof JOURNEYS)[number]) => lengths(j).reduce((a, b) => a + b, 0);
  const road = $derived(JOURNEYS.find((j) => j.id === s.road) ?? null);
  const days = $derived(road ? (s.walked[road.id] ?? {}) : {});
  const steps = $derived(Object.values(days).reduce((a, b) => a + b, 0));
  const done = $derived(steps / STEPS_KM);
  const where = $derived.by(() => {
    if (!road) return { leg: 0, part: 0, left: 0 };
    const l = lengths(road);
    let rest = done;
    for (let i = 0; i < l.length; i++) { if (rest < l[i]) return { leg: i, part: rest / l[i], left: l[i] - rest }; rest -= l[i]; }
    return { leg: l.length, part: 0, left: 0 };
  });
  const pts = $derived(road ? road.stops.map((p) => project(p.lat, p.lon)) : []);
  const me = $derived(road ? at(pts, where.leg + where.part) : [0, 0]);
  const n = (x: number) => Math.round(x).toLocaleString();
  const today = $derived(days[isoDay()] ?? 0);
  function add(more: number) {
    if (!road || !(more > 0)) return;
    (s.walked[road.id] ??= {})[isoDay()] = (s.walked[road.id][isoDay()] ?? 0) + Math.round(Math.min(more, 100_000));
    typed = '';
  }
  async function look() {
    const all = await host.steps().catch(() => null);
    if (all === null) return;
    counts = true;
    // The count starts again whenever the phone restarts.
    if (s.last !== null) add(all >= s.last ? all - s.last : all);
    s.last = all;
  }
  onMount(() => {
    if (!s.road) return;
    void look();
    const timer = setInterval(look, 20_000);
    return () => clearInterval(timer);
  });
</script>

{#if !road}
  <div class="hero"><img src={host.art(59, true)} alt="" /><h2>{t('They walked it. So can you.')}</h2><p>{host.app ? t('Your phone counts your steps. Every step moves you along the real road.') : t('Add your steps each day, and they move you along the real road. The app counts them for you.')}</p></div>
  <div class="cards" lang={tongue()}>{#each JOURNEYS as j}<button class="card" onclick={() => { s.road = j.id; void look(); scrollTo(0, 0); }}><strong>{j.title}</strong><span>{j.line}</span><span class="eyebrow">{n(total(j))} km · {n(total(j) * STEPS_KM)} {t('steps')}</span></button>{/each}</div>
{:else}
  <Map view={around([me as [number, number], pts[Math.min(pts.length - 1, where.leg)], pts[Math.min(pts.length - 1, where.leg + 1)]], 1.6, 1.8)} label={road.title}>
    {#snippet children(span)}
      {#each pts.slice(1) as p, i}
        <path d={legPath(pts[i], p)} fill="none" stroke="#7d6a48" stroke-width={span / 200} stroke-dasharray="{span / 90} {span / 60}" />
        {#if i <= where.leg}<path d={legPath(pts[i], p, i < where.leg ? 1 : where.part)} fill="none" stroke="#ffe3a3" stroke-width={span / 100} stroke-linecap="round" />{/if}
      {/each}
      {#each pts as p, i}<circle cx={p[0]} cy={p[1]} r={span / 80} fill={i <= where.leg ? '#e8b45c' : '#7d6a48'} />{#if i === where.leg || i === where.leg + 1}<text x={p[0]} y={p[1] - span / 30} text-anchor="middle" font-size={span / 22} font-weight="600" stroke-width={span / 100}>{road.stops[i].name}</text>{/if}{/each}
      <circle class="me" cx={me[0]} cy={me[1]} r={span / 44} fill="#fff" stroke="#e2562f" stroke-width={span / 100} />
    {/snippet}
  </Map>
  <div class="figures"><div><strong>{n(steps)}</strong><span>{t('steps so far')}</span></div><div><strong>{n(today)}</strong><span>{t('today')}</span></div><div><strong>{done.toFixed(1)}</strong><span>km</span></div></div>
  <div class="bar"><i style="width:{Math.min(100, (done / total(road)) * 100)}%"></i></div>
  <article class="card at" lang={tongue()}>
    {#if where.leg >= road.stops.length - 1}<span class="eyebrow">{t('You made it')}</span>
    {:else}<span class="eyebrow">{t('{n} km to {place}', { n: where.left.toFixed(1), place: road.stops[where.leg + 1].name })}</span>{/if}
    <h3>{road.stops[where.leg].name}</h3><p>{road.stops[where.leg].note}</p><Ref at={road.stops[where.leg].ref} />
  </article>
  {#if !counts}
    <form class="line" onsubmit={(e) => { e.preventDefault(); add(Number(typed)); }}><input type="number" inputmode="numeric" min="1" max="100000" bind:value={typed} placeholder={t('Steps to add')} aria-label={t('Steps to add')} style="flex:1;width:auto" /><button class="btn">{t('Add')}</button></form>
    {#if host.app}<button class="btn soft wide" onclick={look}>{t('Let the phone count')}</button>{/if}
  {:else}<p class="note">{t('Your phone is counting. Open this page now and then, and always before you restart the phone.')}</p>{/if}
  <button class="btn soft wide" onclick={() => { s.road = null; s.last = null; }}>{t('Choose another road')}</button>
  <p class="note">{t('Your place on this road is kept. Steps stay on this device.')}</p>
{/if}

<style>
  .figures { display: grid; grid-template-columns: repeat(3, 1fr); margin: 16px 0; text-align: center; }
  .figures strong { display: block; font-family: var(--reading-font); font-size: clamp(1.6rem, 7vw, 2.4rem); line-height: 1.1; font-variant-numeric: tabular-nums; }
  .figures span { color: var(--muted); font-size: 0.86rem; }
  .at { margin: 16px 0; }
  .me { filter: drop-shadow(0 0 0.1px #fff); }
</style>
