<script lang="ts">
  // Seven nights round a fire, each from a fire in the Bible. In red light, so
  // that eyes stay used to the dark, and with no signal.
  import { onDestroy } from 'svelte';
  import { host, named, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import c from '../content/camp.json';
  import Paper from '../parts/Paper.svelte';
  import { passage } from '../passage';
  import { GREY, type Block } from '../print/plain';
  const s = keep<{ done: number[] }>('camp', { done: [] });
  let at = $state(-1), step = $state(0), fire = $state(false), words = $state('');
  let sound: HTMLAudioElement | null = null;
  const n = $derived(at >= 0 ? c.nights[at] : null);
  const next = $derived(Math.max(0, c.nights.findIndex((_, i) => !s.done.includes(i))));
  const span = (r: string) => named(r) + (/(-\d+)$/.exec(r)?.[1] ?? '');
  const steps = $derived(n ? [...n.story.map((y) => ['', y]), [span(n.ref), words], ['', n.say], ...n.ask.map((y) => [t('Ask'), y]), [t('Before you sleep'), n.do], [t('Pray'), n.pray]] : []);
  async function light(i: number) { at = i; step = 0; host.awake(true); words = await passage(c.nights[i].ref, 12); }
  async function burn() { if (sound) { sound.pause(); sound = null; fire = false; return; } const f = await host.asset('sounds/fire.mp3').catch(() => null); if (!f) return; const u = URL.createObjectURL(f); sound = new Audio(u); sound.loop = true; sound.volume = 0.5; await sound.play().catch(() => {}); fire = true; }
  function shut() { if (step === steps.length - 1 && !s.done.includes(at)) s.done = [...s.done, at]; at = -1; host.awake(false); if (sound) void burn(); }
  onDestroy(() => { sound?.pause(); host.awake(false); });
  const print = (): Block[] => c.nights.flatMap((y, i): Block[] => [...(i ? [{ k: 'page' } as Block] : []), { k: 'h', t: y.t, size: 24 }, { k: 'p', t: span(y.ref), size: 12, ink: GREY }, ...y.story.map((l): Block => ({ k: 'p', t: l, size: 14 })), { k: 'p', t: y.say, size: 14, f: 'bold' }, ...y.ask.map((q, z): Block => ({ k: 'p', t: `${z + 1}. ${q}`, size: 13 })), { k: 'p', t: y.do, size: 13 }, { k: 'p', t: y.pray, size: 13, ink: GREY }]);
</script>

<div class="hero"><img src={host.art(50, true)} alt="" /><h2>{t('Seven nights, seven fires')}</h2><p>{t('A story, three questions and a prayer. One of you reads, and the rest watch the fire.')}</p></div>
<button class="btn wide" onclick={() => light(next)}>{t('Tonight: {name}', { name: c.nights[next].t })}</button>
<div class="cards gap" lang={tongue()}>{#each c.nights as y, i (y.t)}<button class="card" onclick={() => light(i)}><strong>{y.t}</strong><span>{span(y.ref)}{s.done.includes(i) ? ` · ${t('Told')}` : ''}</span></button>{/each}</div>
<div class="gap"><Paper soft name={t('Camp nights')} label={t('Print all seven')} blocks={print} /></div>
{#if s.done.length}<button class="btn soft wide gap" onclick={() => (s.done = [])}>{t('Start again from the first night')}</button>{/if}
<p class="note">{t('Burn only where it is allowed, keep water beside it, and put it out until it is cold to the hand.')}</p>

{#if n}
  <div class="full camp" role="dialog" aria-modal="true" aria-label={n.t}>
    <button class="shut" aria-label={t('Close')} onclick={shut}>✕</button>
    <span>{steps[step][0] || n.t}</span>
    <div class="say" lang={tongue()}><p class:small={steps[step][1].length > 420}>{steps[step][1]}</p></div>
    <div class="glow" class:still={host.calm} aria-hidden="true"></div>
    <div class="acts"><button disabled={!step} onclick={() => step--}>{t('Back')}</button><button aria-pressed={fire} onclick={burn}>{fire ? t('Quiet') : t('Sound of a fire')}</button><button onclick={() => (step + 1 < steps.length ? step++ : shut())}>{step + 1 < steps.length ? t('Next') : t('Amen')}</button></div>
  </div>
{/if}

<style>
  .gap { margin-top: 14px; }
  .full.camp { grid-template-rows: auto 1fr auto; gap: 14px; padding: max(26px, env(safe-area-inset-top)) 22px max(22px, env(safe-area-inset-bottom)); background: #0a0302; color: #e2503a; overflow: hidden; } .camp .shut { color: #e2503a; background: #1d0705; } .camp > span { color: #a8412f; font-weight: 600; padding-inline-end: 60px; } .say { overflow: auto; display: grid; align-items: safe center; z-index: 1; } .say p { margin: 0; font: 500 clamp(1.45rem, 6.2vw, 2.7rem)/1.42 var(--reading-font); text-wrap: pretty; } .say .small { font-size: clamp(1.2rem, 4.8vw, 2rem); }
  .glow { position: absolute; inset: auto -20% -34% -20%; height: 60%; background: radial-gradient(50% 60% at 50% 60%, #6e1a08 0%, #3a0c04 45%, transparent 100%); animation: burn 3.4s ease-in-out infinite alternate; pointer-events: none; } .glow.still { animation: none; } @keyframes burn { 0% { opacity: 0.55; transform: scale(1); } 40% { opacity: 0.9; transform: scale(1.05, 1.1); } 70% { opacity: 0.65; } 100% { opacity: 1; transform: scale(1.02, 1.05); } } @media (prefers-reduced-motion: reduce) { .glow { animation: none; } }
  .acts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; z-index: 1; } .acts button { min-height: 56px; border: 1.5px solid #6e2114; border-radius: 16px; background: #160504; color: #e2503a; font: 600 1rem var(--ui-font); cursor: pointer; } .acts button:disabled { opacity: 0.35; }
</style>
