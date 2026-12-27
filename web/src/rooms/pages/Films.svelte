<script lang="ts">
  // Word films: a verse as moving words, drawn as it plays from the time in
  // its recording (rooms/films, tool/sight/films.py).
  import { onDestroy } from 'svelte';
  import { host, named, t } from '../host';
  import list from '../content/films.json';
  import Ref from '../parts/Ref.svelte';
  import { film, type Film } from '../films/film';
  import { H, W, type FilmData } from '../films/kit';

  const all = list as unknown as FilmData[];
  let open = $state.raw<FilmData | null>(null);
  let going = $state(false);
  let ended = $state(false);
  let share = $state<'' | 'film' | 'failed'>('');
  let at = $state(0);
  let canvas = $state<HTMLCanvasElement | null>(null);
  let made: Film | null = null;
  let sound: HTMLAudioElement | null = null;
  let blob: Blob | null = null;
  let frame = 0;
  let clock = 0;
  let last = 0;

  /** The letters have to be there before anything is measured with them. */
  const letters = Promise.all([document.fonts.load('400 20px Spectral'), document.fonts.load('600 20px Spectral')]);
  function draw(c: HTMLCanvasElement, f: Film, time: number) {
    const x = c.getContext('2d', { alpha: false })!;
    x.setTransform(c.width / W, 0, 0, c.height / H, 0, 0);
    f.draw(x, time, host.calm);
  }
  /** A still of a film, for its card: at the first moment it waits for. */
  function still(c: HTMLCanvasElement, data: FilmData) {
    const eye = new IntersectionObserver((seen) => {
      if (!seen.some((s) => s.isIntersecting)) return;
      eye.disconnect();
      void letters.then(() => {
        const line = data.lines.find((l) => l.w.some((w) => w[1] === 2)) ?? data.lines[0];
        draw(c, film(data, c.getContext('2d', { alpha: false })!), data.id === 'light' ? data.cues[0] - 0.35 : line.to - 0.1);
      });
    }, { rootMargin: '300px' });
    eye.observe(c);
    return { destroy: () => eye.disconnect() };
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    const passed = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!open || !made || !canvas) return;
    if (going) {
      // The time a recording gives moves in steps; between them this counts on.
      clock += passed;
      if (sound && Math.abs(sound.currentTime - clock) > 0.12) clock = sound.currentTime;
      if (clock >= open.end - 0.05) return end();
    }
    at = clock;
    draw(canvas, made, clock);
  }
  function end() {
    going = false;
    ended = true;
    sound?.pause();
    cancelAnimationFrame(frame);
    host.awake(false);
  }
  /** The sound could not be had: the film goes on without it. */
  let silent = $state(false);
  let turn = 0;
  async function play(data: FilmData) {
    stop();
    const mine = ++turn;
    open = data;
    ended = false;
    share = '';
    clock = at = 0;
    const src = await host.sight(`film-${data.id}.mp3`);
    await letters;
    if (open !== data || mine !== turn) return;
    silent = !src;
    sound = src ? new Audio(src) : null;
    if (sound) sound.onerror = () => ((sound = null), (silent = true));
    // The canvas is there once the page has been drawn again.
    await new Promise((go) => requestAnimationFrame(go));
    if (!canvas || open !== data || mine !== turn) return;
    const wide = Math.min(1080, Math.round(canvas.clientWidth * Math.min(2.5, devicePixelRatio || 1)));
    canvas.width = wide;
    canvas.height = Math.round((wide * 16) / 9);
    made = film(data, canvas.getContext('2d', { alpha: false })!);
    last = performance.now();
    frame = requestAnimationFrame(tick);
    toggle(true);
  }
  function toggle(on = !going) {
    going = on;
    host.awake(on);
    last = performance.now();
    if (!on) sound?.pause();
    else void sound?.play().catch(() => (going = false));
  }
  function seek(e: Event) {
    clock = Number((e.currentTarget as HTMLInputElement).value);
    if (sound) sound.currentTime = clock;
  }
  function stop() {
    cancelAnimationFrame(frame);
    sound?.pause();
    if (recorder?.state === 'recording') recorder.stop();
    recorder = null;
    sound = made = blob = null;
    going = false;
    host.awake(false);
  }
  function shut() {
    stop();
    open = null;
  }
  onDestroy(stop);

  // A video of it, made here on this device while it plays through once.
  let recorder: MediaRecorder | null = null;
  const KIND = typeof MediaRecorder === 'undefined' ? undefined : ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((k) => MediaRecorder.isTypeSupported(k));
  async function save() {
    const data = open;
    if (!data || !KIND) return;
    const song = await host.sight(`film-${data.id}.mp3`);
    stop();
    open = data;
    ended = false;
    share = 'film';
    await letters;
    await new Promise((go) => requestAnimationFrame(go));
    if (!canvas) return;
    canvas.width = 720;
    canvas.height = 1280;
    made = film(data, canvas.getContext('2d', { alpha: false })!);
    try {
      const tracks = canvas.captureStream(30).getVideoTracks();
      let context: AudioContext | null = null;
      if (song) {
        sound = new Audio(song);
        context = new AudioContext();
        const from = context.createMediaElementSource(sound);
        const to = context.createMediaStreamDestination();
        from.connect(to);
        from.connect(context.destination);
        tracks.push(...to.stream.getAudioTracks());
      }
      const parts: Blob[] = [];
      const mine = (recorder = new MediaRecorder(new MediaStream(tracks), { mimeType: KIND, videoBitsPerSecond: 5_000_000 }));
      mine.ondataavailable = (e) => parts.push(e.data);
      mine.onstop = () => {
        void context?.close();
        // Left before it was finished.
        if (recorder !== mine || open !== data) return;
        blob = new Blob(parts, { type: KIND.split(';')[0] });
        share = '';
        void host.shareFile(blob, `${data.id}.${KIND.startsWith('video/mp4') ? 'mp4' : 'webm'}`);
      };
      clock = at = 0;
      last = performance.now();
      frame = requestAnimationFrame(tick);
      mine.start(1000);
      toggle(true);
    } catch {
      share = 'failed';
      end();
    }
  }
  $effect(() => {
    if (ended && recorder?.state === 'recording') recorder.stop();
  });
  const after = $derived(open ? all[(all.indexOf(open) + 1) % all.length] : null);
</script>

<svelte:window onkeydown={(e) => { if (!open) return; if (e.key === 'Escape') shut(); else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement) && !ended) { e.preventDefault(); toggle(); } }} />

<p class="lead">{t('Ten passages made of nothing but their own words, which act out what they say. Turn the sound on.')}</p>
<div class="wall">
  {#each all as f (f.id)}
    <button onclick={() => play(f)}><canvas use:still={f} width="360" height="640" aria-hidden="true"></canvas><span><strong lang="en">{f.t}</strong>{named(f.ref)}</span></button>
  {/each}
</div>
<p class="note">{t('King James Version. The voice is a computer voice, and the sounds are made by the app.')}</p>

{#if open}
  <div class="full" role="dialog" aria-modal="true" aria-label={open.t}>
    <button class="shut" aria-label={t('Close')} onclick={shut}>✕</button>
    <div class="frame">
      <canvas bind:this={canvas} role="img" aria-label={open.lines.flatMap((l) => l.w.map((w) => w[0])).join(' ')} onclick={() => !ended && !share && toggle()}></canvas>
      {#if ended}
        <div class="after">
          <h2 lang="en">{open.t}</h2>
          <Ref at={open.ref} bare />
          <div class="line even"><button class="btn soft" onclick={() => play(open!)}>{t('Again')}</button>{#if after}<button class="btn" onclick={() => play(after)}>{t('Next film')}</button>{/if}</div>
          {#if KIND}<button class="btn soft wide" onclick={save}>{t('Save as a video')}</button>{/if}
          {#if share === 'failed'}<p class="note">{t('This device could not make the video.')}</p>{/if}
        </div>
      {:else if share === 'film'}<p class="making">{t('Making the video. It plays through once; keep this open.')}</p>
      {:else}
        {#if silent && at < 6}<p class="making">{t('The sound could not be fetched. Check your connection and try again.')}</p>{/if}
        <div class="run" class:rest={!going}>
          <button onclick={() => toggle()} aria-label={going ? t('Pause') : t('Play')}><svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true"><path d={going ? 'M7 5h4v14H7z M13 5h4v14h-4z' : 'M8 5l12 7-12 7z'} /></svg></button>
          <input type="range" min="0" max={open.end} step="0.1" value={at} oninput={seek} aria-label={t('Where it is')} />
        </div>
      {/if}
    </div>
  </div>
{/if}

<style>
  .wall { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: var(--space-3) calc(-0.5 * var(--space-5)) var(--space-4); }
  .wall button { position: relative; padding: 0; border: 0; border-radius: 16px; overflow: hidden; background: #050403; color: #f6ecd8; font: inherit; text-align: start; cursor: pointer; box-shadow: 0 0 0 1px rgb(240 191 98 / 0.25); }
  .wall canvas { display: block; width: 100%; height: auto; aspect-ratio: 9 / 16; }
  .wall span { position: absolute; inset: auto 0 0; padding: 60px 14px 14px; font-size: 0.84rem; color: #ddcfb6; background: linear-gradient(to top, rgb(5 4 3 / 0.95), transparent); }
  .wall strong { display: block; font-family: var(--reading-font); font-size: 1.16rem; font-weight: 600; line-height: 1.15; color: #f6ecd8; }
  .full { place-items: center; overflow: hidden; background: #000; }
  .frame { position: relative; height: min(100dvh, 178vw); aspect-ratio: 9 / 16; }
  .frame canvas { display: block; width: 100%; height: 100%; }
  .run { position: absolute; inset: auto 0 max(10px, env(safe-area-inset-bottom)); display: flex; align-items: center; gap: 8px; padding: 0 14px 0 6px; opacity: 0.35; transition: opacity 0.4s; }
  .run.rest, .run:hover, .run:focus-within { opacity: 1; }
  .run button { display: grid; place-items: center; width: 48px; height: 48px; padding: 0; border: 0; background: none; color: #f6ecd8; cursor: pointer; }
  .run input { accent-color: #f0bf62; }
  .after { position: absolute; inset: 0; display: grid; align-content: center; gap: 4px; padding: var(--space-5); background: rgb(5 4 3 / 0.86); color: #f6ecd8; animation: come 0.6s both; }
  :global(.pg.rm) .after h2 { font-family: var(--reading-font); font-size: 2.2rem; line-height: 1.05; margin: 0; padding: 0; border: 0; text-transform: none; letter-spacing: 0; color: #f6ecd8; }
  .after .note { color: #ddcfb6; }
  .making { position: absolute; inset: auto 16px 76px; margin: 0; padding: 12px 16px; border-radius: 14px; background: rgb(0 0 0 / 0.7); color: #f6ecd8; font-size: 0.95rem; text-align: center; }
  @keyframes come { from { opacity: 0; } }
  @media (min-width: 720px) { .wall { grid-template-columns: repeat(4, 1fr); margin-inline: 0; } }
</style>
