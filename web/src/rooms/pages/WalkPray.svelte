<script lang="ts">
  // What to pray as you pass each place. Pins are marked by standing there; on
  // the next walk the page speaks up when you come near one.
  import { onDestroy } from 'svelte';
  import { host, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import places from '../content/walk.json';
  import Ref from '../parts/Ref.svelte';
  const s = keep<{ pins: { k: string; lat: number; lon: number }[]; walks: number }>('walkpray', { pins: [], walks: 0 });
  let now = $state<string | null>(null);
  let walking = $state<ReturnType<typeof setInterval> | null>(null);
  let aloud = $state(true);
  let lost = $state(false);
  let prayed = $state<string[]>([]);
  const p = $derived(places.find((x) => x[0] === now));
  const metres = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => Math.hypot((a.lat - b.lat) * 111_320, (a.lon - b.lon) * 111_320 * Math.cos((a.lat * Math.PI) / 180));
  let last = '';
  function show(k: string) { now = k; if (!prayed.includes(k)) prayed = [...prayed, k]; const x = places.find((y) => y[0] === k); if (aloud && walking && x) void host.say(`${x[1]}. ${x[3]}`); scrollTo({ top: 0, behavior: 'smooth' }); }
  async function look() {
    const me = await host.here();
    lost = !me;
    if (!me) return;
    const near = s.pins.map((q) => ({ q, d: metres(me, q) })).filter((x) => x.d < 60).sort((a, b) => a.d - b.d)[0]?.q;
    const id = near ? `${near.lat},${near.lon}` : '';
    if (near && id !== last) show(near.k);
    last = id;
  }
  function start() { s.walks++; prayed = []; walking = setInterval(look, 12_000); void look(); }
  function stop() { if (walking) clearInterval(walking); walking = null; host.hush(); }
  onDestroy(stop);
  async function pin(k: string) { const me = await host.here(); lost = !me; if (me) s.pins = [...s.pins, { k, ...me }]; }
</script>

{#if p}
  <article class="card big" lang={tongue()}><span class="eyebrow">{p[1]}</span><h3>{p[3]}</h3><p>{p[4]}</p><Ref at={p[2]} /></article>
  <div class="line even"><button class="btn" onclick={() => (now = null)}>{t('Amen. Walk on.')}</button><button class="btn soft" onclick={() => pin(p[0])}>{t('Remember this spot')}</button></div>
{:else}
  <div class="hero"><img src={host.art(59, true)} alt="" /><h2>{t('Pray for the street you live on')}</h2><p>{t('Tap what you are passing. It tells you what to pray.')}</p></div>
{/if}
{#if lost}<p class="warn">{t('Your place could not be read. Tapping the places below works without it.')}</p>{/if}
<h2>{t('I am passing')}</h2>
<div class="cards two" lang={tongue()}>{#each places as x}<button class="card" class:on={prayed.includes(x[0])} onclick={() => show(x[0])}><strong>{prayed.includes(x[0]) ? '✓ ' : ''}{x[1]}</strong></button>{/each}</div>
<h2>{t('Let it speak as you pass')}</h2>
<p class="note">{s.pins.length ? t('{n} spots remembered. Start a walk and it speaks when you come near one.', { n: s.pins.length }) : t('When you stand at a place, tap it and then “Remember this spot”. On your next walk it speaks up by itself.')}</p>
<label class="tick"><input type="checkbox" bind:checked={aloud} />{t('Read the prayer aloud')}</label>
{#if walking}<button class="btn wide" onclick={stop}>{t('End the walk')}</button>{:else}<button class="btn soft wide" disabled={!s.pins.length} onclick={start}>{t('Start a walk')}</button>{/if}
{#if s.pins.length}<button class="link" onclick={() => (s.pins = [])}>{t('Forget every spot')}</button>{/if}
<p class="note">{t('Your place never leaves this device. Look up when you cross the road.')}</p>
<style>.big h3 { font-size: 1.55rem; } .link { min-height: 44px; }</style>
