<script lang="ts" module>
  import { host as page, tongue } from '../host';
  export interface Heard {
    id: string;
    ref: string;
    t: string;
    end: number;
    lines: { v: number; who?: string; x: string; at: number; w: number[] }[];
  }
  /** An engraving by its number, or a picture of "Sight and sound" by its name. */
  export const backdrop = async (art: number | string, small = false) => (typeof art === 'number' ? page.art(art, !small) : page.sight(`${art}${small ? '-s' : ''}.webp`));
</script>
<script lang="ts">
  // Something to listen to with its words lit as they are heard: a psalm over
  // music, or a scene for headphones.
  import { onDestroy, untrack } from 'svelte';
  import { host, t } from '../host';
  import Ref from './Ref.svelte';

  let { it, files, art, shut, next, note }: { it: Heard; files: { name: string; label: string }[]; art: number | string; shut: () => void; next: () => void; note?: string } = $props();
  let file = $state(0);
  let going = $state(false);
  let missing = $state(false);
  let ended = $state(false);
  let time = $state(0);
  let sound: HTMLAudioElement | null = null;
  let frame = 0;
  // Each start counts up, so a sound that comes late never plays over a newer one.
  let turn = 0;
  let rows = $state<HTMLElement[]>([]);
  const words = $derived(it.lines.map((l) => l.x.split(/\s+/)));
  const now = $derived(it.lines.filter((l) => l.at - 0.25 <= time).length - 1);

  async function start() {
    const mine = ++turn;
    sound?.pause();
    sound = null;
    missing = ended = false;
    going = true;
    const src = await host.sight(files[file].name);
    if (mine !== turn) return;
    if (!src) return void ((missing = true), (going = false));
    const a = (sound = new Audio(src));
    a.onerror = () => sound === a && ((missing = true), (going = false));
    a.onended = () => {
      if (sound !== a) return;
      ended = true;
      going = false;
      host.awake(false);
    };
    if (time) a.currentTime = time;
    if (going) play();
  }
  function play() {
    going = true;
    ended = false;
    host.awake(true);
    sound?.play().catch(() => (going = false));
  }
  function pause() {
    going = false;
    host.awake(false);
    sound?.pause();
  }
  const toggle = () => (going ? pause() : sound ? play() : void start());
  function seek(to: number) {
    time = to;
    if (sound) sound.currentTime = to;
  }
  function tick() {
    frame = requestAnimationFrame(tick);
    if (sound && going) time = sound.currentTime;
  }
  $effect(() => {
    void it.id;
    untrack(() => {
      time = 0;
      void start();
    });
  });
  $effect(() => {
    const row = rows[Math.max(0, now)];
    row?.scrollIntoView({ block: 'center', behavior: host.calm ? 'auto' : 'smooth' });
  });
  frame = requestAnimationFrame(tick);
  onDestroy(() => {
    turn++;
    cancelAnimationFrame(frame);
    pause();
    sound = null;
  });
</script>

<svelte:window onkeydown={(e) => { if (e.key === 'Escape') shut(); else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); toggle(); } }} />

<div class="full" role="dialog" aria-modal="true" aria-label={it.t}>
  {#await backdrop(art) then src}{#if src}<img class="back" class:calm={host.calm} {src} alt="" />{/if}{/await}
  <button class="shut" aria-label={t('Close')} onclick={shut}>✕</button>
  <div class="text" lang={tongue()}>
    <h2>{it.t}</h2>
    {#each it.lines as l, n}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
      <p bind:this={rows[n]} class:on={n === now} class:past={n < now} onclick={() => { seek(l.at - 0.1); if (!going) toggle(); }}>
        {#if l.who && l.who !== it.lines[n - 1]?.who}<b>{l.who}</b>{/if}
        {#if l.v !== it.lines[n - 1]?.v}<sup>{l.v}</sup>{/if}
        {#each words[n] as w, k}<span class:lit={l.w[k] <= time + 0.05}>{w}</span>{' '}{/each}
      </p>
    {/each}
    <div class="end"><Ref at={it.ref} bare /></div>
  </div>
  <div class="bar2">
    {#if missing}<p class="note">{t('The sound could not be fetched. Check your connection and try again.')}</p>{/if}
    {#if ended}<div class="line even"><button class="btn soft" onclick={() => { seek(0); play(); }}>{t('Again')}</button><button class="btn" onclick={next}>{t('Next')}</button></div>{/if}
    {#if files.length > 1}
      <div class="pick" role="group" aria-label={t('How you are listening')}>
        {#each files as f, n}<button aria-pressed={file === n} onclick={() => { file = n; void start(); }}>{f.label}</button>{/each}
      </div>
    {/if}
    <div class="run">
      <button onclick={toggle} aria-label={going ? t('Pause') : t('Play')}><svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor" aria-hidden="true"><path d={going ? 'M7 5h4v14H7z M13 5h4v14h-4z' : 'M8 5l12 7-12 7z'} /></svg></button>
      <input type="range" min="0" max={it.end} step="0.1" value={time} oninput={(e) => seek(Number(e.currentTarget.value))} aria-label={t('Where it is')} />
    </div>
    {#if note && file === 0 && time < 6}<p class="note tip">{note}</p>{/if}
  </div>
</div>

<style>
  .full { grid-template-rows: minmax(0, 1fr) auto; overflow: hidden; background: #060504; isolation: isolate; }
  .back { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: -2; opacity: 0.62; animation: drift 60s ease-in-out infinite alternate; }
  .back.calm { animation: none; }
  .full::after { content: ''; position: absolute; inset: 0; z-index: -1; background: linear-gradient(to top, #060504 12%, rgb(6 5 4 / 0.42) 50%, rgb(6 5 4 / 0.6)); }
  .text { overflow-y: auto; padding: 38vh var(--space-5) 40vh; max-width: 760px; width: 100%; margin: 0 auto; scrollbar-width: none; mask-image: linear-gradient(transparent 4%, #000 24%, #000 78%, transparent 99%); -webkit-mask-image: linear-gradient(transparent 4%, #000 24%, #000 78%, transparent 99%); }
  :global(.pg.rm) .text h2 { font-family: var(--reading-font); font-size: clamp(2.1rem, 9vw, 3.4rem); line-height: 1.04; margin: 0 0 var(--space-5); padding: 0; border: 0; text-transform: none; letter-spacing: -0.01em; color: #f0bf62; text-wrap: balance; }
  .text p { margin: 0 0 var(--space-5); font-family: var(--reading-font); font-size: clamp(1.35rem, 6vw, 1.9rem); line-height: 1.36; color: #f6ecd8; opacity: 0.34; transition: opacity 0.7s; cursor: pointer; }
  .text p.on { opacity: 1; }
  .text p.past { opacity: 0.5; }
  .text p.on span { opacity: 0.36; transition: opacity 0.35s, color 0.9s; }
  .text p.on span.lit { opacity: 1; color: #ffe6b0; }
  .text b { display: block; font: 600 0.84rem var(--ui-font); color: #f0bf62; margin-bottom: 4px; }
  .text sup { font: 600 0.8rem var(--ui-font); color: #f0bf62; margin-inline-end: 6px; }
  .bar2 { padding: 0 var(--space-5) max(var(--space-4), env(safe-area-inset-bottom)); max-width: 760px; width: 100%; margin: 0 auto; }
  .bar2 .note { color: #ddcfb6; margin: 6px 0; text-align: center; }
  .run { display: flex; align-items: center; gap: 8px; }
  .run button { display: grid; place-items: center; width: 56px; height: 56px; padding: 0; border: 0; border-radius: 50%; background: #f0bf62; color: #1a1206; cursor: pointer; flex: none; }
  .run input { accent-color: #f0bf62; }
  .pick { display: flex; gap: 6px; padding: 4px; margin: 0 auto var(--space-3); width: fit-content; border-radius: 99px; background: rgb(255 240 210 / 0.1); }
  .pick button { min-height: 44px; padding: 0 var(--space-4); border: 0; border-radius: 99px; background: none; color: #f6ecd8; font: 600 0.92rem var(--ui-font); cursor: pointer; }
  .pick button[aria-pressed='true'] { background: #f0bf62; color: #1a1206; }
  @keyframes drift { from { transform: scale(1.05); } to { transform: scale(1.22) translate(-2%, -3%); } }
  @media (prefers-reduced-motion: reduce) { .back { animation: none; } }
</style>
