<script lang="ts">
  // The front camera shows the reader's own face while Roots reads who God
  // says they are. The picture goes nowhere: it is only drawn on the screen.
  import { onDestroy } from 'svelte';
  import { host, t, tongue } from '../host';
  import { spoken, stopSpoken, wait } from '../aloud';
  import live from '../content/live.json';
  import Ref from '../parts/Ref.svelte';
  const LINES: { x: string; ref?: string }[] = live.mirror;
  let i = $state(-1);
  let over = $state(false);
  let dark = $state(false);
  let quiet = $state(false);
  let face = $state<HTMLVideoElement>();
  let stream: MediaStream | null = null;
  let run = 0;
  async function start() {
    const mine = ++run;
    over = false; dark = false; i = 0;
    host.awake(true);
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      if (mine !== run) return off();
      if (face) { face.srcObject = stream; await face.play().catch(() => {}); }
    } catch { dark = true; }
    for (let n = 0; n < LINES.length && mine === run; n++) {
      i = n;
      const from = Date.now();
      if (!quiet) await spoken(`mirror-${n + 1}`, LINES[n].x);
      // Long enough to read it, also when nothing could be heard.
      await wait(Math.max(1600, 2600 + LINES[n].x.length * 45 - (Date.now() - from)));
    }
    if (mine === run) over = true;
  }
  function off() { stream?.getTracks().forEach((x) => x.stop()); stream = null; }
  function shut() { run++; i = -1; over = false; stopSpoken(); off(); host.awake(false); }
  onDestroy(() => { if (i >= 0) shut(); });
</script>

<div class="hero"><img src={host.art(75, true)} alt="" /><h2>{t('Look at the one He made')}</h2><p>{t('Your own face, and what God says about it. Two minutes. Go somewhere alone.')}</p></div>
<button class="btn wide big" onclick={start}>{t('Hold up the mirror')}</button>
<label class="tick"><input type="checkbox" bind:checked={quiet} />{t('No voice, only the words')}</label>
<p class="note">{t('The camera shows you to yourself, like a mirror. Nothing is recorded, saved or sent.')}</p>
<h2>{t('What it stands on')}</h2>
<div class="refs">{#each LINES.filter((l) => l.ref) as l (l.ref)}<Ref at={l.ref!} />{/each}</div>

{#if i >= 0}
  <div class="full mirror" class:dark role="dialog" aria-modal="true" aria-label={t('The mirror')}>
    <!-- svelte-ignore a11y_media_has_caption -->
    <video bind:this={face} playsinline muted></video><i aria-hidden="true"></i>
    <button class="shut" aria-label={t('Close')} onclick={shut}>✕</button>
    <div class="words" lang={tongue()}>
      {#key i}<p aria-live="polite">{LINES[i].x}</p>{/key}
      {#if dark}<small>{t('The camera is not allowed, so find a real mirror and look into it.')}</small>{/if}
      {#if over}<div class="line even"><button class="btn" onclick={shut}>{t('Amen')}</button><button class="btn soft" onclick={start}>{t('Once more')}</button></div>{/if}
    </div>
  </div>
{/if}

<style>
  .big { min-height: 64px; font-size: 1.15rem; }
  .refs { display: grid; gap: 6px; }
  .mirror { overflow: hidden; align-content: end; }
  video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transform: scaleX(-1); filter: sepia(0.25) contrast(1.05); }
  .dark video { display: none; }
  i { position: absolute; inset: 0; background: radial-gradient(75% 55% at 50% 38%, transparent 55%, rgb(8 6 4 / 0.75)), linear-gradient(transparent 45%, rgb(8 6 4 / 0.94) 82%); }
  .words { position: relative; padding: 0 24px max(36px, env(safe-area-inset-bottom)); max-width: 680px; width: 100%; margin: 0 auto; min-height: 15em; display: grid; align-content: end; gap: 14px; }
  .words p { margin: 0; font: 600 clamp(1.5rem, 6.6vw, 2.2rem)/1.25 var(--reading-font); color: #fdf1d9; text-wrap: balance; animation: come 900ms var(--ease-out); }
  small { color: #ddcfb6; } @keyframes come { from { opacity: 0; transform: translateY(14px); } }
  @media (prefers-reduced-motion: reduce) { .words p { animation: none; } }
</style>
