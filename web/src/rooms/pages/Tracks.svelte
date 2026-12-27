<script lang="ts">
  // Verses in time over a beat, made to go round and round (tool/heart).
  import { onDestroy } from 'svelte';
  import { host, named, t } from '../host';
  import { FIGHTS, TRACKS, heart, type Track } from '../heart';
  const s = heart();
  const about = (ref: string) => FIGHTS.find((f) => f.ref === ref)!;
  let open = $state.raw<Track | null>(null);
  let going = $state(false);
  let missing = $state(false);
  let round = $state(true);
  let time = $state(0);
  let sound: HTMLAudioElement | null = null;
  let frame = 0;
  let turn = 0;
  const now = $derived(open?.lines.filter((l) => l.at - 0.12 <= time).at(-1) ?? null);
  const next = $derived(open && now ? open.lines[open.lines.indexOf(now) + 1] : null);
  const beat = $derived(open ? ((time * open.bpm) / 60) % 1 : 0);
  async function play(track: Track) {
    const mine = ++turn;
    sound?.pause();
    sound = null;
    open = track;
    s.at = track.ref;
    time = 0;
    missing = false;
    const src = await host.sight(`track-${track.id}.mp3`);
    if (mine !== turn) return;
    if (!src) return void (missing = true);
    const a = (sound = new Audio(src));
    a.onerror = () => sound === a && ((missing = true), (going = false));
    a.onplay = () => (going = true);
    a.onpause = () => sound === a && (going = false);
    a.onended = () => sound === a && (round ? ((a.currentTime = 0), void a.play()) : void play(TRACKS[(TRACKS.indexOf(track) + 1) % TRACKS.length]));
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: named(track.ref), artist: t(about(track.ref).name), album: t('Verse tracks') });
      navigator.mediaSession.setActionHandler('nexttrack', () => void play(TRACKS[(TRACKS.indexOf(track) + 1) % TRACKS.length]));
    }
    host.awake(true);
    void a.play().catch(() => (going = false));
  }
  const toggle = () => (going ? sound?.pause() : sound ? void sound.play() : open && void play(open));
  function shut() { turn++; sound?.pause(); sound = null; open = null; host.awake(false); }
  function tick() { frame = requestAnimationFrame(tick); if (sound && going) time = sound.currentTime; }
  tick();
  onDestroy(() => { cancelAnimationFrame(frame); shut(); if ('mediaSession' in navigator) navigator.mediaSession.setActionHandler('nexttrack', null); });
</script>

<svelte:window onkeydown={(e) => { if (open && e.key === 'Escape') shut(); }} />

<p class="lead">{t('A verse, a beat, and room for you to come in. Let it go round until you are saying it without trying.')}</p>
<div class="wall">
  {#each TRACKS as x (x.id)}
    <button onclick={() => play(x)}><img src={host.art(about(x.ref).art, true)} alt="" loading="lazy" /><span><strong>{t(about(x.ref).name)}</strong><b lang="en">{named(x.ref)}</b></span></button>
  {/each}
</div>
<p class="note">{t('A computer voice, over a band made by the app. Nothing is sung.')}</p>

{#if open}
  <div class="full stage" role="dialog" aria-modal="true" aria-label={named(open.ref)} style="--b:{going && !host.calm ? 1 - beat : 0}">
    <img src={host.art(about(open.ref).art, true)} alt="" />
    <button class="shut" aria-label={t('Close')} onclick={shut}>✕</button>
    <div class="mid">
      <p class="ref">{t(about(open.ref).name)} · <span lang="en">{named(open.ref)}</span></p>
      {#if now}
        {#key now}
          <p class="line-now" class:you={now.you} lang="en">
            {#each now.x.split(/\s+/) as w, k (k)}<span class:lit={now.w[k] <= time + 0.04}>{now.you ? w.replace(/(?<=^[^\p{L}]*\p{L})\p{L}/gu, '·') : w}</span>{' '}{/each}
          </p>
        {/key}
        <p class="turn" role="status">{now.you ? t('Your turn') : ''}</p>
        {#if next}<p class="after" lang="en">{next.you ? '' : next.x}</p>{/if}
      {/if}
    </div>
    <div class="foot">
      {#if missing}<p class="note">{t('The sound could not be fetched. Check your connection and try again.')}</p>{/if}
      <button class="big" onclick={toggle} aria-label={going ? t('Pause') : t('Play')}><svg viewBox="0 0 24 24" width="40" height="40" fill="currentColor" aria-hidden="true"><path d={going ? 'M7 5h4v14H7z M13 5h4v14h-4z' : 'M8 5l12 7-12 7z'} /></svg></button>
      <div class="pick" role="group" aria-label={t('When it ends')}><button aria-pressed={round} onclick={() => (round = true)}>{t('This one again')}</button><button aria-pressed={!round} onclick={() => (round = false)}>{t('All of them')}</button></div>
    </div>
  </div>
{/if}

<style>
  .wall { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: var(--space-3) calc(-0.5 * var(--space-5)) var(--space-4); }
  .wall button { position: relative; min-height: 148px; padding: 0; border: 0; border-radius: 16px; overflow: hidden; background: #14100b; color: #f6ecd8; font: inherit; text-align: start; cursor: pointer; transition: transform 160ms var(--ease-out); }
  .wall button:active { transform: scale(0.98); }
  .wall button:first-child { grid-column: 1 / -1; min-height: 196px; }
  .wall img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0.66; }
  .wall span { position: absolute; inset: auto 0 0; padding: 60px 14px 12px; background: linear-gradient(to top, rgb(6 5 4 / 0.95), transparent); }
  .wall strong { display: block; font: 600 1.5rem/1.08 var(--reading-font); }
  .wall b { font-weight: 500; font-size: 0.9rem; color: #ddcfb6; }
  @media (min-width: 720px) { .wall { grid-template-columns: repeat(3, 1fr); margin-inline: 0; } }
  .stage { grid-template-rows: 1fr auto; isolation: isolate; overflow: hidden; }
  .stage > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: -2; opacity: calc(0.34 + var(--b) * 0.14); transform: scale(calc(1.06 + var(--b) * 0.012)); }
  .stage::after { content: ''; position: absolute; inset: 0; z-index: -1; background: linear-gradient(to top, #060504 16%, rgb(6 5 4 / 0.5) 60%, rgb(6 5 4 / 0.72)); }
  .mid { align-self: center; padding: 76px var(--space-5) 0; max-width: 820px; width: 100%; margin: 0 auto; min-height: 60vh; display: grid; align-content: center; }
  .ref { margin: 0 0 var(--space-4); color: #f0bf62; font: 600 1.05rem var(--ui-font); }
  .line-now { margin: 0; font: 600 clamp(2.3rem, 11.5vw, 4.6rem)/1.06 var(--reading-font); letter-spacing: -0.015em; color: #f6ecd8; text-wrap: balance; animation: come 260ms cubic-bezier(0.23, 1, 0.32, 1); }
  .line-now span { opacity: 0.36; transition: opacity 90ms, color 420ms; }
  .line-now span.lit { opacity: 1; color: #ffe3a6; }
  .you span { color: #f0bf62; }
  .turn { min-height: 1.6em; margin: var(--space-3) 0 0; font: 600 1.25rem var(--ui-font); color: #f0bf62; }
  .after { min-height: 3em; margin: var(--space-3) 0 0; font: 1.25rem/1.35 var(--reading-font); color: #cdbfa6; }
  .foot { display: grid; justify-items: center; gap: 14px; padding: 0 var(--space-5) max(var(--space-5), env(safe-area-inset-bottom)); }
  .big { display: grid; place-items: center; width: 96px; height: 96px; border: 0; border-radius: 50%; background: #f0bf62; color: #1a1206; cursor: pointer; transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1); }
  .big:active { transform: scale(0.96); }
  .pick { display: flex; gap: 4px; padding: 4px; border-radius: 99px; background: rgb(255 240 210 / 0.12); }
  .pick button { min-height: 44px; padding: 0 18px; border: 0; border-radius: 99px; background: none; color: #f6ecd8; font: 600 0.95rem var(--ui-font); cursor: pointer; }
  .pick button[aria-pressed='true'] { background: #f6ecd8; color: #1a1206; }
  .foot .note { color: #ddcfb6; }
  @keyframes come { from { transform: translateY(14px); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .line-now { animation: none; } }
</style>
