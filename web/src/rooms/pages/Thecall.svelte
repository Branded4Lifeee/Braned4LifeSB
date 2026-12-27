<script lang="ts">
  // Once a week the phone rings, and nobody knows when. Gravel reads one verse.
  import { onDestroy } from 'svelte';
  import { host, named, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import live from '../content/live.json';
  import { spoken, stopSpoken } from '../aloud';
  import { passage } from '../passage';
  const s = keep<{ on: boolean; from: number; to: number; times: number[]; at: number; last: number }>('thecall', { on: false, from: 10, to: 19, times: [], at: 0, last: 0 });
  let step = $state<'' | 'ring' | 'talk' | 'over'>(''), secs = $state(0), off = $state(false), timer: ReturnType<typeof setInterval> | undefined, buzz: ReturnType<typeof setInterval> | undefined;
  const n = $derived(s.at % live.calls.length);
  const ref = $derived(live.calls[n]);
  /** Four weeks ahead, each on a day and at a minute that nobody is told. */
  async function plan() {
    const times: number[] = [];
    for (let w = 0; w < 4; w++) {
      const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + 1 + w * 7 + Math.floor(Math.random() * 7));
      d.setMinutes(s.from * 60 + Math.floor(Math.random() * Math.max(30, (s.to - s.from) * 60)));
      times.push(+d);
      const ok = await host.remind(`ring.${w}`, +d, t('Gravel is calling'), t('Pick up. It takes a minute.')).catch(() => false);
      if (!ok) { off = true; s.on = false; return; }
    }
    off = false; s.on = true; s.times = times;
  }
  function stop() { for (let w = 0; w < 4; w++) void host.remind(`ring.${w}`, 0, '', '').catch(() => {}); s.on = false; s.times = []; }
  function ring() { step = 'ring'; navigator.vibrate?.([700, 600, 700]); buzz = setInterval(() => navigator.vibrate?.([700, 600]), 2600); }
  async function answer() { clearInterval(buzz); navigator.vibrate?.(0); step = 'talk'; secs = 0; timer = setInterval(() => secs++, 1000); const words = await passage(ref); await spoken(`call-${n + 1}`, words); await new Promise((r) => setTimeout(r, 700)); if (step === 'talk') hang(); }
  function hang() { stopSpoken(); clearInterval(timer); step = 'over'; s.at++; s.last = Date.now(); if (s.on) void plan(); }
  function shut() { clearInterval(buzz); clearInterval(timer); navigator.vibrate?.(0); stopSpoken(); step = ''; }
  // Opened by the ringing itself: it was already picked up.
  if (host.link === 'ring') void answer();
  // The four weeks are filled up again whenever the page is seen.
  else if (s.on && s.times.filter((y) => y > Date.now()).length < 2) void plan();
  onDestroy(shut);
  const clock = (h: number) => new Date(2027, 0, 1, h).toLocaleTimeString(undefined, { hour: 'numeric' });
</script>

<div class="hero"><img src={host.art(96, true)} alt="" /><h2>{t('Once a week, your phone rings')}</h2><p>{t('You do not know which day. Pick up, and Gravel reads you one verse. Then he hangs up.')}</p></div>
{#if s.on}<p class="lead good" role="status">{t('It will ring. That is all you get to know.')}</p>{/if}
<div class="two"><label>{t('Not before')}<select bind:value={s.from}>{#each Array.from({ length: 15 }, (_, i) => i + 6) as h (h)}<option value={h} disabled={h >= s.to}>{clock(h)}</option>{/each}</select></label><label>{t('Not after')}<select bind:value={s.to}>{#each Array.from({ length: 16 }, (_, i) => i + 7) as h (h)}<option value={h} disabled={h <= s.from}>{clock(h)}</option>{/each}</select></label></div>
{#if s.on}<button class="btn wide" onclick={plan}>{t('Keep these hours')}</button><button class="btn soft wide gap" onclick={stop}>{t('Do not call me anymore')}</button>{:else}<button class="btn wide" onclick={plan}>{t('Call me')}</button>{/if}
<button class="btn soft wide gap" onclick={ring}>{t('Ring me now, so I know what it is')}</button>
{#if off}<p class="warn" role="alert">{t('This device does not let the app ring. Allow its notifications in the settings.')}</p>{/if}
{#if !host.app}<p class="note">{t('On the website it can only ring while the page is open. In the app it rings like any call, even when the phone is locked.')}</p>{:else}<p class="note">{t('It keeps quiet when your phone is set to silent. If it does not light up the screen, allow full-screen notifications for this app.')}</p>{/if}
{#if s.last}<p class="note">{t('He last called about {place}.', { place: named(live.calls[(s.at + live.calls.length - 1) % live.calls.length]) })}</p>{/if}

{#if step}
  <div class="full phone" role="dialog" aria-modal="true" aria-label={t('Gravel is calling')}>
    <div class="who"><div class="ring" class:on={step === 'ring' && !host.calm}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z M6 11a6 6 0 0 0 12 0 M12 17v4 M8 21h8" /></svg></div><b>Gravel</b><span role="status">{step === 'ring' ? t('is calling') : step === 'talk' ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : t('He hung up.')}</span></div>
    {#if step === 'over'}<div class="after"><p lang={tongue()}>{#await passage(ref) then w}{w}{/await}</p><small>{named(ref)}</small><button class="btn wide" onclick={shut}>{t('Go on with your day')}</button></div>
    {:else}<div class="keys">{#if step === 'ring'}<button class="no" onclick={shut}><i>✕</i>{t('Not now')}</button><button class="yes" onclick={answer}><i>✓</i>{t('Pick up')}</button>{:else}<button class="no" onclick={hang}><i>✕</i>{t('Hang up')}</button>{/if}</div>{/if}
  </div>
{/if}

<style>
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 16px; } .gap { margin-top: 10px; } .good { color: var(--accent); }
  .phone { grid-template-rows: 1fr auto; padding: max(64px, env(safe-area-inset-top)) 28px max(48px, env(safe-area-inset-bottom)); background: radial-gradient(90% 60% at 50% 20%, #5a3414, #140c06 70%); text-align: center; } .who { display: grid; justify-items: center; align-content: start; gap: 8px; } .who b { font: 600 clamp(2.6rem, 12vw, 4rem)/1 var(--reading-font); } .who span { font-size: 1.2rem; color: #ddc7a0; font-variant-numeric: tabular-nums; } .ring { display: grid; place-items: center; width: 128px; height: 128px; margin-bottom: 14px; border-radius: 50%; background: #e2b35c; color: #17110a; } .ring svg { width: 62px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; } .ring.on { animation: ring 1.3s ease-out infinite; } @keyframes ring { 0% { box-shadow: 0 0 0 0 rgb(226 179 92 / 0.55); } 100% { box-shadow: 0 0 0 46px rgb(226 179 92 / 0); } } @media (prefers-reduced-motion: reduce) { .ring.on { animation: none; } }
  .keys { display: flex; justify-content: space-evenly; } .keys button { display: grid; justify-items: center; gap: 10px; border: 0; background: none; color: #f6ecd8; font: 600 1.05rem var(--ui-font); cursor: pointer; } .keys i { display: grid; place-items: center; width: 78px; height: 78px; border-radius: 50%; color: #fff; font-style: normal; font-size: 2rem; } .no i { background: #b8321c; } .yes i { background: #2f8a4c; } .after p { margin: 0 0 8px; font: 600 clamp(1.4rem, 6vw, 2.2rem)/1.3 var(--reading-font); } .after small { display: block; margin-bottom: 26px; color: #e2b35c; font-size: 1rem; }
</style>
