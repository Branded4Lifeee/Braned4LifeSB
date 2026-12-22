<script lang="ts">
  // Clip that, and verse to reel: choose the verses, the shape and the sound,
  // watch it, then make a video of it to send.
  import { onDestroy } from 'svelte';
  import { t } from '../../i18n/index.svelte';
  import { allEngravings, chapter as loadChapter, type Book, type Verse } from '../../data';
  import { at } from '../../base';
  import { placeName } from '../../refs';
  import { settings } from '../../settings.svelte';
  import { close as closeListen } from '../../listen.svelte';
  import { takeClip } from '../clipAt';
  import { draw, lengthOf, LONGEST, makeClip, playInto, SIZES, videoType, type Clip, type Shape } from '../clip';

  let { books }: { books: Book[] } = $props();
  const place = takeClip() ?? settings.place;
  const book = $derived(books.find((b) => b.id === place.book)!);
  let verses: Verse[] = $state([]);
  let from = $state(0);
  let to = $state(0);
  let shape: Shape = $state('reel');
  let sound: 'off' | 'subtle' | 'dramatic' = $state(settings.cinema === 'off' ? 'subtle' : settings.cinema);
  let length = $state(0);
  let busy: '' | 'play' | 'make' = $state('');
  let problem = $state('');
  let file: File | null = $state(null);
  let canvas: HTMLCanvasElement | undefined = $state();
  let picture: HTMLImageElement | null = $state(null);
  const type = videoType();

  void loadChapter(place.book, place.chapter).then((all) => {
    verses = all;
    const first = all.findIndex((v) => parseInt(v.label) === (place.verse ?? 1));
    from = to = Math.max(0, first);
  });
  // The engraving of this chapter, or the nearest in the book.
  void allEngravings().then((all) => {
    const near = all.filter((e) => e.book === place.book).sort((a, b) => Math.abs(a.chapter - place.chapter) - Math.abs(b.chapter - place.chapter))[0];
    if (!near) return;
    const image = new Image();
    image.src = at(`data/${near.image}`);
    image.onload = () => (picture = image);
  }, () => {});

  const label = (i: number) => verses[i]?.label ?? '';
  const ref = $derived(`${placeName({ book: place.book, chapter: place.chapter }, books)}:${label(from)}${to > from ? `–${label(to)}` : ''}`);
  const still = $derived({ ref, length: 10, pages: verses[from] ? [{ from: 0, to: 10, words: verses[from].english.split(' ').slice(0, 14).map((text) => ({ text, at: 0 })) }] : [] });
  $effect(() => {
    void [shape, picture, ref];
    file = null;
  });
  $effect(() => {
    const c = canvas?.getContext('2d');
    if (c && !busy) void document.fonts.load('600 92px Spectral').then(() => !busy && draw(c, ...SIZES[shape], still, 5, picture));
  });
  $effect(() => {
    const [a, b] = [from, to];
    length = 0;
    problem = '';
    if (!verses.length) return;
    void sound;
    file = null;
    lengthOf(book, place.chapter, a, b).then(
      (n) => a === from && b === to && (length = n),
      () => (problem = t('This chapter’s recording could not be fetched. Try another voice, or try again with a connection.')),
    );
  });

  let ctx: AudioContext | null = null;
  let stop: () => void = () => {};
  onDestroy(() => (stop(), void ctx?.close()));

  async function run(kind: 'play' | 'make') {
    if (busy) return stop();
    closeListen();
    ctx ??= new AudioContext();
    void ctx.resume();
    busy = kind;
    problem = '';
    file = null;
    try {
      const clip: Clip = await makeClip(ctx, book, place.chapter, verses, from, to, ref);
      const stream = ctx.createMediaStreamDestination();
      const out = ctx.createGain();
      out.connect(stream);
      if (kind === 'play') out.connect(ctx.destination);
      const audio = await playInto(ctx, clip, book.code, place.chapter, sound, out);
      const c = canvas!.getContext('2d')!;
      const [w, h] = SIZES[shape];
      draw(c, w, h, clip, 0, picture);
      let recorder: MediaRecorder | null = null;
      const parts: Blob[] = [];
      let written: Promise<unknown> = Promise.resolve();
      if (kind === 'make' && type) {
        const tracks = [...canvas!.captureStream(30).getVideoTracks(), ...stream.stream.getAudioTracks()];
        recorder = new MediaRecorder(new MediaStream(tracks), { mimeType: type, videoBitsPerSecond: 6_000_000 });
        recorder.ondataavailable = (e) => e.data.size && parts.push(e.data);
        written = new Promise((r) => (recorder!.onstop = r));
        recorder.start();
      }
      const begun = audio.start();
      const whole = await new Promise<boolean>((done) => {
        let frame = 0;
        const end = (all: boolean) => (cancelAnimationFrame(frame), audio.stop(), done(all));
        stop = () => end(false);
        const step = () => {
          const now = ctx!.currentTime - begun;
          draw(c, w, h, clip, Math.max(0, now), picture);
          if (now >= clip.length) return end(true);
          frame = requestAnimationFrame(step);
        };
        step();
      });
      if (recorder) {
        recorder.stop();
        await written;
        if (whole) {
          const mp4 = type!.startsWith('video/mp4');
          file = new File(parts, `${ref.replace(/[^\p{L}\p{N}]+/gu, '-')}.${mp4 ? 'mp4' : 'webm'}`, { type: mp4 ? 'video/mp4' : 'video/webm' });
        }
      }
    } catch (e) {
      console.error('clip', e);
      problem = t('The clip could not be made. Try again, or choose another voice.');
    }
    stop = () => {};
    busy = '';
  }

  async function send() {
    if (!file) return;
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    save();
  }
  function save() {
    if (!file) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  }
</script>

<p class="intro">{t('Up to 30 seconds of the reading, its words lighting up as they are said.')}</p>
<div class="view" class:tall={shape === 'reel'}><canvas bind:this={canvas} width={SIZES[shape][0]} height={SIZES[shape][1]} aria-label={ref}></canvas></div>

<fieldset disabled={!!busy}>
  <label>{t('From verse')}<select bind:value={from} onchange={() => (to = Math.max(from, to))}>{#each verses as v, i}{#if v.english.trim()}<option value={i}>{v.label}</option>{/if}{/each}</select></label>
  <label>{t('To verse')}<select bind:value={to}>{#each verses as v, i}{#if i >= from && i < from + 12 && v.english.trim()}<option value={i}>{v.label}</option>{/if}{/each}</select></label>
  <label>{t('Shape')}<select bind:value={shape}><option value="reel">{t('Reel, tall')}</option><option value="square">{t('Square')}</option></select></label>
  <label>{t('Cinema audio')}<select bind:value={sound}><option value="off">{t('Off')}</option><option value="subtle">{t('Subtle')}</option><option value="dramatic">{t('Dramatic')}</option></select></label>
</fieldset>
{#if problem}<p role="alert">{problem}</p>
{:else if length > LONGEST}<p role="alert">{t('That is {n} seconds. Choose fewer verses, for 30 at most.', { n: Math.round(length) })}</p>
{:else if length}<p class="note">{t('{n} seconds', { n: Math.round(length) })}</p>{/if}

<div class="acts">
  <button disabled={busy === 'make' || !length || length > LONGEST} onclick={() => run('play')}>{busy === 'play' ? t('Stop') : t('Watch it')}</button>
  {#if file}<button class="main" onclick={send}>{t('Share')}</button><button onclick={save}>{t('Save')}</button>
  {:else if type}<button class="main" disabled={busy === 'play' || !length || length > LONGEST} onclick={() => run('make')}>{busy === 'make' ? t('Making it, keep this open… Tap to stop.') : t('Make the video')}</button>
  {:else}<p class="note">{t('This browser cannot make videos. Try the newest Chrome or Safari, or the app.')}</p>{/if}
</div>

<style>
  .view { margin: 0 auto var(--space-4); max-width: 340px; }
  .tall { max-width: 250px; }
  canvas { display: block; width: 100%; height: auto; border-radius: 20px; box-shadow: var(--elev-1); }
  fieldset { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-3); margin: 0; padding: 0; border: 0; }
  label { display: grid; gap: 4px; color: var(--muted); font-size: 0.9rem; }
  select { min-height: 48px; padding: 0 var(--space-3); border: 1px solid var(--line); border-radius: 14px; background: var(--surface); color: var(--text); font: 1rem var(--ui-font); }
  .acts { display: flex; flex-wrap: wrap; gap: var(--space-3); margin-top: var(--space-4); }
  .acts button { flex: 1; min-height: 56px; padding: 0 var(--space-5); border: 1px solid var(--line); border-radius: 28px; background: none; color: var(--text); font: 600 1.02rem var(--ui-font); cursor: pointer; }
  .acts .main { flex: 2; background: var(--accent); border-color: var(--accent); color: var(--base); }
  .acts button:disabled { opacity: 0.45; }
  .note { color: var(--muted); }
</style>
