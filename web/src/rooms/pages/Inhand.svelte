<script lang="ts">
  // A story felt in the palm, with the eyes shut.
  import { onDestroy } from 'svelte';
  import { host, t, tongue } from '../host';
  import live from '../content/livestory.json';
  import { shake, spoken, stopSpoken, wait } from '../aloud';
  import Ref from '../parts/Ref.svelte';
  let k = $state<number | null>(null), step = $state(-1), beat = $state(0), run = 0;
  const can = typeof navigator !== 'undefined' && 'vibrate' in navigator;
  const story = $derived(k === null ? null : live.hand[k]);
  const span = (f: number[]) => f.reduce((a, b) => a + b, 0);
  /** The light on the screen beats with the phone, for a device that cannot shake. */
  async function pulse(feel: number[], mine: number) { shake(feel); for (let i = 0; i < feel.length && mine === run; i++) { beat = i % 2 ? 0 : 1; await wait(feel[i]); } beat = 0; }
  async function play(i: number) {
    const mine = ++run; k = i; step = -1; host.awake(true); await wait(900);
    for (const [n, s] of live.hand[i].steps.entries()) {
      if (mine !== run) return;
      step = n;
      await spoken(`hand-${s0(i)}-${n + 1}`, s.x);
      if (mine !== run) return;
      if (s.feel.length) { const times = Math.max(1, Math.round(4500 / Math.max(1, span(s.feel)))); for (let r = 0; r < times && mine === run; r++) { await pulse(s.feel, mine); await wait(260); } } else await wait(3200);
      await wait(700);
    }
    if (mine === run) { step = 99; host.awake(false); }
  }
  const s0 = (i: number) => live.hand[i].k;
  function shut() { run++; stopSpoken(); shake(0); k = null; step = -1; beat = 0; host.awake(false); }
  onDestroy(shut);
</script>

<div class="hero"><img src={host.art(64, true)} alt="" /><h2>{t('Shut your eyes. Hold on.')}</h2><p>{t('The phone shakes like the story: hoofs, oars, a hammer, a heart.')}</p></div>
{#if !can}<p class="note" role="note">{t('This device cannot shake. The light on the screen beats instead.')}</p>{/if}
<ul>{#each live.hand as h, i (h.k)}<li><button onclick={() => play(i)}><b lang={tongue()}>{h.t}</b><i aria-hidden="true">{#each (h.steps.find((y) => y.feel.length > 6) ?? h.steps[0]).feel.slice(0, 17) as f, j (j)}{#if j % 2 === 0}<em style="height:{Math.min(100, 16 + f / 3)}%"></em>{/if}{/each}</i></button><Ref at={h.ref} /></li>{/each}</ul>

{#if story}
  <div class="full feel" role="dialog" aria-modal="true" aria-label={story.t}><button class="shut" aria-label={t('Close')} onclick={shut}>✕</button>
    <div class="glow" style="opacity:{beat ? 1 : 0.12}" aria-hidden="true"></div>
    {#if step === 99}<div class="end"><p lang={tongue()}>{story.t}</p><Ref at={story.ref} /><button class="btn" onclick={() => play(k!)}>{t('Again')}</button></div>{:else}<p class="said" lang={tongue()} aria-live="polite">{step < 0 ? t('Close your eyes.') : story.steps[step].x}</p>{/if}</div>
{/if}

<style>
  ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 14px; } li button { display: grid; grid-template-columns: 1fr 42%; align-items: center; gap: 14px; width: 100%; min-height: 104px; padding: 16px 20px; border: 0; border-radius: 24px; background: linear-gradient(110deg, #3a1d0c, #8c4a1a); color: #fff2d8; text-align: start; cursor: pointer; } li button:active { transform: scale(0.98); } b { font: 600 1.45rem/1.15 var(--reading-font); } li i { display: flex; align-items: center; justify-content: flex-end; gap: 4px; height: 58px; } li em { width: 6px; border-radius: 3px; background: #ffc978; }
  .feel { place-items: center; background: #000; text-align: center; padding: 30px; } .glow { position: absolute; inset: 0; background: radial-gradient(circle at 50% 55%, #b0531a, transparent 62%); transition: opacity 90ms linear; } .said, .end { position: relative; max-width: 26ch; } .said { margin: 0; font: 500 clamp(1.5rem, 6vw, 2.3rem)/1.4 var(--reading-font); color: #d8bd92; } .end p { font: 600 2rem var(--reading-font); margin: 0 0 10px; } .end { display: grid; gap: 12px; justify-items: center; }
</style>
