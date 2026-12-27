<script lang="ts">
  // The size of things in the Bible, walked on the street and measured on a wall.
  import { host, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import live from '../content/livestory.json';
  import { far, follow, inMiles, type Spot } from '../road';
  import Ref from '../parts/Ref.svelte';
  import { onDestroy } from 'svelte';
  // `mm` is how many millimeters a hundred pixels are on this screen, and `phone` how long the phone is.
  const s = keep<{ mm: number; phone: number }>('lifesize', { mm: 0, phone: 0 });
  let at = $state(0), how = $state<'' | 'walk' | 'wall' | 'card'>(''), from = $state<Spot | null>(null), me = $state<Spot | null>(null), marks = $state(0), wide = $state(320), lost = $state(false), best = $state(0);
  let stop: (() => void) | null = null;
  const x = $derived(live.sizes[at]);
  const said = (m: number) => { if (!m) return ''; if (!inMiles()) return t('{n} meters', { n: m < 10 ? m.toFixed(2).replace(/0$/, '') : Math.round(m) }); const inch = Math.round(m / 0.0254), f = Math.floor(inch / 12); return f < 1 ? t('{n} inches', { n: inch }) : f > 30 || inch % 12 === 0 ? t('{n} feet', { n: f }) : t('{f} feet {i} inches', { f, i: inch % 12 }); };
  const gone = $derived(from && me ? far(from, me) * 1000 : 0);
  $effect(() => { if (gone > best) best = gone; });
  const part = $derived(x.long ? Math.min(1, gone / x.long) : 0);
  function walk() { how = 'walk'; from = me = null; best = 0; lost = false; host.awake(true); stop = follow(2, (p) => { lost = !p; if (p) { from ??= p; me = p; } }); }
  function shut() { stop?.(); stop = null; how = ''; host.awake(false); }
  onDestroy(shut);
  // A bank card is 85.6 millimeters wide everywhere.
  const fit = () => { s.mm = 8560 / wide; s.phone = Math.round((Math.max(screen.width, screen.height) * s.mm) / 100) + 12; how = 'wall'; marks = 0; };
  const need = $derived(s.phone ? x.high / (s.phone / 1000) : 0);
  const high = $derived(x.high && x.high < 4);
</script>

<div class="hero"><img src={host.art(4, true)} alt="" /><h2>{t('How big was it?')}</h2><p>{t('Walk the ark down your street. Mark Goliath on the garage.')}</p></div>
<div class="seg" role="group" aria-label={t('What do you want to see?')} lang={tongue()}>{#each live.sizes as y, i (y.k)}<button aria-pressed={at === i} onclick={() => { at = i; shut(); }}>{y.t}</button>{/each}</div>
<h2 class="name" lang={tongue()}>{x.t}</h2>
<svg class="draw" viewBox="0 0 320 150" role="img" aria-label={[x.long && `${t('Long')}: ${said(x.long)}`, x.high && `${t('High')}: ${said(x.high)}`].filter(Boolean).join(', ')}>
  {#if true}{@const big = Math.max(x.long || x.wide, x.high * 2.2, 3.2)}{@const k = 290 / big}{@const w = Math.max(3, (x.long || x.wide || 0.8) * k)}{@const h = Math.max(2, x.high * k)}<rect class="thing" x="14" y={132 - h} width={w} height={h} rx="2" /><path class="floor" d="M4 132H316" /><g transform="translate({Math.min(300, 22 + w)} 132) scale({k * 1.75})"><circle cx="0" cy="-0.92" r="0.09" /><path d="M-0.13 -0.8h0.26v0.4h-0.06v0.4h-0.14v-0.4h-0.06z" /></g>{/if}
</svg>
<dl>{#if x.long}<div><dt>{t('Long')}</dt><dd>{said(x.long)}</dd></div>{/if}{#if x.wide}<div><dt>{t('Wide')}</dt><dd>{said(x.wide)}</dd></div>{/if}{#if x.high}<div><dt>{t('High')}</dt><dd>{said(x.high)}</dd></div>{/if}</dl>
<p lang={tongue()}>{x.x}</p><Ref at={x.ref} />

{#if how === 'walk'}
  <div class="card walk"><span class="eyebrow">{t('From where you stood')}</span><b>{said(Math.max(gone, 0.01))}</b><div class="bar"><i style="width:{part * 100}%"></i></div><p role="status">{lost ? t('Your place cannot be read here. Go outside.') : !me ? t('Finding where you are…') : part >= 1 ? t('This is the end of it. Turn around and look.') : t('{n} to go. Walk straight.', { n: said(x.long - gone) })}</p><button class="btn soft wide" onclick={shut}>{t('Done')}</button></div>
{:else if how === 'card'}
  <div class="card"><h3>{t('First, the size of your screen')}</h3><p>{t('Lay any bank card on the box, long side across, and slide until the box is just as wide.')}</p><div class="bank" style="width:{wide}px"></div><label>{t('Width')}<input type="range" min="180" max="460" step="1" bind:value={wide} /></label><button class="btn wide" onclick={fit}>{t('It fits')}</button></div>
{:else if how === 'wall'}
  <div class="card walk"><span class="eyebrow">{t('Hold the phone upright, flat on the wall, with its foot on the floor')}</span><b>{marks} / {Math.floor(need)}</b><p>{marks < Math.floor(need) ? t('Put a finger at the top of the phone. Move the phone up until its foot is at your finger, and tap.') : t('Now go up {n} more, and make your mark. That is {name}.', { n: said((need - Math.floor(need)) * (s.phone / 1000)), name: x.t })}</p>{#if marks < Math.floor(need)}<button class="btn wide" onclick={() => { marks++; navigator.vibrate?.(30); }}>{t('Moved it up')}</button>{/if}<button class="btn soft wide gap" onclick={() => (marks = 0)}>{t('Start over from the floor')}</button></div>
{:else}
  {#if x.long > 2}<button class="btn wide" onclick={walk}>{t('Walk it')}</button>{/if}
  {#if high}<button class="btn wide gap" class:soft={x.long > 2} onclick={() => (how = s.mm ? 'wall' : 'card')}>{t('Measure it on a wall')}</button>{/if}
  {#if s.mm && high}<button class="btn soft wide gap" onclick={() => (how = 'card')}>{t('Measure my screen again')}</button>{/if}
{/if}
<p class="note">{t('A cubit is the length from an elbow to a fingertip, about eighteen inches or forty-five centimeters. Watch for cars, not the phone.')}</p>

<style>
  .draw { display: block; width: 100%; margin: 4px 0; border-radius: 22px; background: radial-gradient(90% 90% at 50% 100%, #2a1f12, #0d0a07); } .thing { fill: #e2b35c; } .floor { stroke: #8c7a5c; stroke-width: 1; } .draw g { fill: #f6ecd8; } dl { display: flex; flex-wrap: wrap; gap: 8px 26px; margin: 12px 0; } dt { color: var(--muted); } dd { margin: 0; font: 600 1.6rem var(--reading-font); color: var(--accent); }
  .walk { display: grid; gap: 8px; } .walk b { font: 600 clamp(3rem, 15vw, 5.4rem)/1 var(--reading-font); font-variant-numeric: tabular-nums; } .gap { margin-top: 10px; } .bank { height: auto; aspect-ratio: 85.6 / 54; max-width: 100%; border-radius: 12px; background: #e2b35c; margin: 10px 0; }
</style>
