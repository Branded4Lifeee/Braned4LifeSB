<script lang="ts">
  // A finger on the camera shows the pulse, and a psalm keeps time with it:
  // always a little slower than the heart, so that the heart follows.
  import { onDestroy } from 'svelte';
  import { host, t, tongue } from '../host';
  import { beat } from '../pulse';
  import { shake, wait } from '../aloud';
  const PSALMS = [23, 131, 62, 46];
  let which = $state(23), on = $state(false), lines = $state<string[]>([]), i = $state(0), over = $state(false);
  let bpm = $state(0), first = $state(0), finger = $state(false), byHand = $state(false), tap = $state(0), buzz = $state(true);
  let stream: MediaStream | null = null, run = 0, video: HTMLVideoElement | null = null;
  let at: number[] = [], v: number[] = [];
  const pace = $derived(Math.max(46, Math.min(84, (bpm || 72) * 0.9)));
  async function start() {
    const mine = ++run;
    i = 0; over = false; bpm = 0; first = 0; finger = false; byHand = false; at = []; v = [];
    const all = (await host.verses(host.books.find((b) => b.code === 'PSA')!.id, which)).map((x) => x.text);
    lines = all.flatMap((x) => x.split(/(?<=[.;:!?”])\s+/)).flatMap((x) => (x.length > 70 ? x.split(/(?<=,)\s+/) : [x])).map((x) => x.trim()).filter(Boolean).slice(0, 26);
    on = true;
    host.awake(true);
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: 160, height: 120 }, audio: false });
      if (mine !== run) return off();
      video = document.createElement('video');
      video.playsInline = true; video.muted = true; video.srcObject = stream;
      await video.play();
      await stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: true } as MediaTrackConstraintSet] }).catch(() => {});
      look(mine);
    } catch { byHand = true; }
    void read(mine); void drum(mine);
  }
  function look(mine: number) {
    const c = document.createElement('canvas');
    c.width = c.height = 24;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    let last = 0;
    const step = (now: number) => {
      if (mine !== run || !video) return;
      requestAnimationFrame(step);
      if (now - last < 32) return;
      last = now;
      g.drawImage(video, 0, 0, 24, 24);
      const d = g.getImageData(0, 0, 24, 24).data;
      let r = 0, b = 0;
      for (let k = 0; k < d.length; k += 4) { r += d[k]; b += d[k + 1] + d[k + 2]; }
      finger = r > b * 0.9 && r / 576 > 60;
      if (!finger) { at = []; v = []; return; }
      at.push(now); v.push(r / 576);
      if (at.length > 260) { at.shift(); v.shift(); }
      if (at.length % 30 === 0) { const got = beat(at, v); if (got) { bpm = bpm ? Math.round(bpm * 0.7 + got * 0.3) : got; first ||= got; } }
    };
    requestAnimationFrame(step);
  }
  /** Each line stays for as many beats as it takes to breathe it. */
  async function read(mine: number) {
    for (let k = 0; !bpm && !byHand && k < 80 && mine === run; k++) await wait(200);
    for (let n = 0; n < lines.length && mine === run; n++) { i = n; const beats = Math.max(6, Math.min(12, Math.round(lines[n].length / 6))); await wait((60000 / pace) * beats); }
    if (mine === run) { over = true; off(); }
  }
  async function drum(mine: number) { while (mine === run && !over) { tap++; if (buzz) shake(28); await wait(60000 / pace); } }
  function off() { stream?.getTracks().forEach((x) => x.stop()); stream = null; video = null; }
  function shut() { run++; on = false; off(); host.awake(false); }
  onDestroy(() => { if (on) shut(); });
</script>

<div class="hero"><img src={host.art(57, true)} alt="" /><h2>{t('Let the psalm slow you down')}</h2><p>{t('Rest a finger on the camera at the back. It finds your pulse, and the words keep time with it, always a little slower than you.')}</p></div>
<div class="seg" role="group" aria-label={t('Which psalm')}>{#each PSALMS as n}<button aria-pressed={which === n} onclick={() => (which = n)}>{t('Psalm {n}', { n })}</button>{/each}</div>
<button class="btn wide big" onclick={start}>{t('Put my finger on it')}</button>
<label class="tick"><input type="checkbox" bind:checked={buzz} />{t('Let me feel the beat in my hand')}</label>
<p class="card">{t('This is for calming down, not for your health. The number can be wrong. If your chest hurts, or your heart is racing and will not stop, call for help.')}</p>
<p class="note">{t('The light on the phone comes on and can get warm. Lift your finger if it does. Nothing is recorded or sent.')}</p>

{#if on}
  <div class="full pulse" class:calm={host.calm} role="dialog" aria-modal="true" aria-label={t('Heartbeat psalm')}>
    <button class="shut" aria-label={t('Close')} onclick={shut}>✕</button>
    {#key tap}<i class="ring" aria-hidden="true"></i>{/key}
    <div class="mid">
      {#if over}<h2>{t('Stay here a minute.')}</h2>{#if first && bpm && bpm < first}<p>{t('Your heart was at {a}. Now it is at {b}.', { a: first, b: bpm })}</p>{/if}<button class="btn wide" onclick={shut}>{t('Amen')}</button>
      {:else if !bpm && !byHand}<h2>{finger ? t('Hold still. Finding your pulse.') : t('Cover the camera and the light with one finger, softly.')}</h2><button class="btn soft wide" onclick={() => (byHand = true)}>{t('Go on without it')}</button>
      {:else}{#key i}<p class="now" lang={tongue()} aria-live="polite">{lines[i]}</p>{/key}{/if}
    </div>
    <div class="low">{#if bpm && !over}<span>{t('About {n} beats a minute', { n: bpm })}</span>{/if}</div>
  </div>
{/if}

<style>
  .big { min-height: 64px; font-size: 1.15rem; margin-top: 8px; }
  .pulse { place-items: center; grid-template-rows: 1fr auto; overflow: hidden; background: radial-gradient(70% 50% at 50% 50%, #4d120d, #0b0707 75%); }
  .ring { position: absolute; left: 50%; top: 50%; width: 74vmin; height: 74vmin; margin: -37vmin; border-radius: 50%; background: radial-gradient(circle, rgb(226 60 40 / 0.55), transparent 66%); animation: thump 900ms var(--ease-out) both; }
  @keyframes thump { 0% { transform: scale(0.8); opacity: 0.4; } 18% { transform: scale(1.06); opacity: 1; } 100% { transform: scale(0.84); opacity: 0.35; } }
  .mid { position: relative; padding: 0 var(--space-5); max-width: 620px; width: 100%; text-align: center; display: grid; gap: var(--space-4); }
  :global(.pg.rm) .mid h2 { border: 0; padding: 0; margin: 0; font: 600 clamp(1.7rem, 7.6vw, 2.6rem)/1.2 var(--reading-font); color: #fdf1d9; } .now { margin: 0; font: 500 clamp(1.8rem, 8.4vw, 3rem)/1.25 var(--reading-font); color: #fff4e2; text-wrap: balance; animation: come 1.4s var(--ease-out); }
  .low { position: relative; min-height: 60px; color: #e8b9a6; } @keyframes come { from { opacity: 0; } }
  .calm .ring { animation: none; opacity: 0.5; } @media (prefers-reduced-motion: reduce) { .ring, .now { animation: none; } }
</style>
