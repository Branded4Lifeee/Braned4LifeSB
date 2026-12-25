<script lang="ts">
  // One thing playing on the whole screen. OK pauses, left and right move
  // within it, and Back leaves (Tv.svelte sends the keys here).
  import { onDestroy, untrack } from 'svelte';
  import { at } from '../lib/base';
  import { chapter as chapterText, type Book, type Engraving } from '../lib/data';
  import { decodeTimes } from '../lib/listen.svelte';
  import { film, type Film } from '../rooms/films/film';
  import { H, W } from '../rooms/films/kit';
  import { engravingFor, nameOf, readable, type Item } from './shelves';

  let { item, books, engravings, big, done }: { item: Item; books: Book[]; engravings: Engraving[]; big: boolean; done: () => void } = $props();
  const it = untrack(() => item);

  const bible = untrack(() => readable(books));

  let going = $state(true);
  let now = $state(0);
  let step = $state(0);
  let trouble = $state('');
  let told = $state(true);
  let hide: ReturnType<typeof setTimeout> | undefined;
  /** The name and what the buttons do, for a few seconds after any key. */
  function tell() {
    told = true;
    clearTimeout(hide);
    hide = setTimeout(() => (told = false), 4500);
  }
  tell();

  const sound = new Audio();
  let silent = false;
  let clock = 0;
  let last = performance.now();
  let frame = 0;

  // Reading a chapter: its verses, and when each is heard.
  let verses = $state<{ n: number; text: string; from: number; to: number }[]>([]);
  let place = $state(it.kind === 'read' ? { book: it.book, chapter: it.chapter } : null);
  const drawing = $derived(place ? engravingFor(place.book.id, place.chapter, engravings, big) : null);
  async function read(book: Book, chapter: number) {
    place = { book, chapter };
    verses = [];
    trouble = '';
    const path = at(`api/voice/hays/${book.code}/${chapter}`);
    try {
      const [text, times] = await Promise.all([
        chapterText(book.id, chapter),
        fetch(`${path}.times`).then(async (r) => (r.ok ? decodeTimes(await r.arrayBuffer()) : [])),
      ]);
      verses = text.map((v, i) => {
        const t = times.find((x) => x.ord === i);
        return { n: i, text: v.english, from: t ? t.times[0] / 1000 : 0, to: t ? t.end / 1000 : 0 };
      }).filter((v) => v.to);
      sound.src = `${path}.mp3`;
      await sound.play();
      going = true;
    } catch {
      trouble = 'This chapter could not be played. Check the internet and try again.';
    }
  }

  // Word films are upright, so the same picture fills the sides, out of focus.
  let canvas = $state<HTMLCanvasElement | null>(null);
  let haze = $state<HTMLCanvasElement | null>(null);
  let made: Film | null = null;
  $effect(() => {
    if (it.kind !== 'film' || !canvas) return;
    const x = canvas.getContext('2d', { alpha: false })!;
    void Promise.all([document.fonts.load('400 20px Spectral'), document.fonts.load('600 20px Spectral')]).then(() => (made = film(it.film, x)));
  });
  let hazed = 0;
  function paint(time: number) {
    if (!made || !canvas) return;
    const x = canvas.getContext('2d', { alpha: false })!;
    x.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    made.draw(x, time, false);
    if (haze && ++hazed % 6 === 0) haze.getContext('2d', { alpha: false })!.drawImage(canvas, 0, H * 0.09, canvas.width, canvas.height * 0.6, 0, 0, haze.width, haze.height);
  }

  // A painting: where the camera is. A story and a photo: which page.
  const stops = it.kind === 'painting' ? it.painting.stops : [];
  const view = $derived.by(() => {
    if (it.kind !== 'painting') return '';
    const [w, h] = it.painting.size;
    const [x, y, part] = stops[step].at;
    const whole = Math.min(1920 / w, 1080 / h);
    // The words lie over the foot of the picture, so the eye goes a little higher.
    const k = part >= 1 ? whole : Math.min(whole * 5, Math.max(whole, 1500 / (part * w)));
    const held = (size: number, room: number, v: number) => (size <= room ? (room - size) / 2 : Math.min(0, Math.max(room - size, v)));
    return `transform:translate(${held(w * k, 1920, 960 - x * w * k) / 19.2}rem,${held(h * k, 1080, 470 - y * h * k) / 19.2}rem);width:${(w * k) / 19.2}rem`;
  });
  const words = $derived(it.kind === 'painting' ? stops[step].x : it.kind === 'story' ? it.story.frames[step] : it.kind === 'photo' ? it.photo.x : '');
  const line = $derived(it.kind === 'said' ? it.lines.filter((l) => l.at <= now + 0.25).at(-1) ?? null : null);
  const verse = $derived(verses.findIndex((v) => v.to + 0.25 > now));

  const steps = $derived(it.kind === 'painting' ? stops.length : it.kind === 'story' ? it.story.frames.length : 1);
  /** With no voice: long enough to read it from the sofa, and to look. */
  const unhurried = $derived(3.5 + words.length * 0.068);
  let since = 0;
  function turn(to: number) {
    if (to >= steps) return done();
    step = Math.max(0, to);
    since = clock;
    if (it.kind === 'painting' && !silent && sound.src) sound.currentTime = stops[step].s ?? 0;
  }

  function tick(t: number) {
    frame = requestAnimationFrame(tick);
    const passed = Math.min(0.2, (t - last) / 1000);
    last = t;
    if (!going) return;
    clock += passed;
    const voiced = !silent && !!sound.src;
    // Between the steps the recording's own time is told in, this counts on.
    if (voiced && Math.abs(sound.currentTime - clock) > 0.12) clock = sound.currentTime;
    now = clock;
    if (it.kind === 'film') {
      paint(clock);
      if (clock > it.film.end - 0.05) done();
    } else if (it.kind === 'said' && clock > it.end) done();
    else if (it.kind === 'painting' && voiced) {
      const n = stops.filter((s) => clock >= (s.s ?? 0) - 0.5).length - 1;
      if (n > step) step = n;
    } else if ((it.kind === 'painting' || it.kind === 'story' || it.kind === 'photo') && clock - since > unhurried) turn(step + 1);
  }
  frame = requestAnimationFrame(tick);

  // What is on the radio.
  let onAir = $state('');
  let asking: ReturnType<typeof setInterval> | undefined;
  async function tuned() {
    try {
      const r = await fetch(at('api/station'));
      const got = (await r.json()) as { time: number; on: { start: number; show: string; title: string }[] };
      const on = got.on.filter((p) => p.start <= got.time).at(-1);
      onAir = on ? `${on.show}: ${on.title}` : '';
    } catch {
      /* only the name is missing */
    }
  }

  sound.onended = () => {
    if (it.kind === 'read' && place) {
      const next = place.chapter < place.book.chapters ? place : { book: bible[bible.findIndex((b) => b.id === place!.book.id) + 1], chapter: 0 };
      if (next.book) void read(next.book, next.chapter + 1);
      else done();
    } else if (it.kind === 'radio') tune();
    else done();
  };
  sound.onerror = () => {
    if (!sound.src) return;
    if (it.kind === 'radio') trouble = 'The signal was lost. Press OK to try again.';
    else if (it.kind === 'read') trouble = 'This chapter could not be played. Check the internet and try again.';
    else silent = true;
  };
  function tune() {
    trouble = '';
    sound.src = at(`api/station/live.mp3?t=${Date.now()}`);
    void sound.play().catch(() => (going = false));
  }
  const src = it.kind === 'film' ? at(`pictures/${it.key}.mp3`) : it.kind === 'painting' && it.painting.long ? at(`pictures/${it.key}.mp3`) : it.kind === 'said' ? it.src : '';
  if (it.kind === 'read') void read(it.book, it.chapter);
  else if (it.kind === 'radio') {
    tune();
    void tuned();
    asking = setInterval(tuned, 30_000);
  } else if (src) {
    sound.src = src;
    // A browser that wants a press first: wait for OK.
    sound.play().catch((e) => ((e as Error).name === 'NotAllowedError' ? (going = false) : (silent = true)));
  } else silent = true;

  /** What a key does here. True when it was used. */
  export function press(key: string): boolean {
    tell();
    if (key === 'ok') {
      if (trouble && it.kind === 'radio') return tune(), true;
      going = !going;
      if (it.kind === 'radio') going ? tune() : (sound.pause(), sound.removeAttribute('src'));
      else if (sound.src && !silent) going ? void sound.play().catch(() => (going = false)) : sound.pause();
      return true;
    }
    if (key === 'left' || key === 'right') {
      const by = key === 'right' ? 1 : -1;
      if (it.kind === 'read' && place) {
        const chapter = place.chapter + by;
        if (chapter >= 1 && chapter <= place.book.chapters) void read(place.book, chapter);
      } else if (it.kind === 'painting' || it.kind === 'story') turn(step + by);
      else if (it.kind === 'film' || it.kind === 'said') {
        clock = Math.max(0, clock + by * 10);
        if (!silent) sound.currentTime = clock;
      } else return false;
      return true;
    }
    return false;
  }

  onDestroy(() => {
    cancelAnimationFrame(frame);
    clearTimeout(hide);
    clearInterval(asking);
    sound.onerror = sound.onended = null;
    sound.pause();
    sound.removeAttribute('src');
    sound.load();
  });
  const hint = it.kind === 'read' ? 'Left and right change the chapter' : it.kind === 'story' || it.kind === 'painting' ? 'Left and right turn the page' : it.kind === 'photo' || it.kind === 'radio' ? '' : 'Left and right move ten seconds';
</script>

<svelte:document onvisibilitychange={() => document.hidden && going && press('ok')} />

<div class="fill stage">
  {#if it.kind === 'film'}
    <canvas class="haze" width="96" height="54" bind:this={haze}></canvas>
    <canvas class="film" width="608" height="1080" bind:this={canvas}></canvas>
  {:else if it.kind === 'painting'}
    <img class="walk" src={it.pic} alt="" style={view} />
    <p class="words">{words}</p>
  {:else if it.kind === 'story'}
    {#key it.frames[step]}<img class="fill cover" src={it.frames[step]} alt="" />{/key}
    <p class="words">{words}</p>
  {:else if it.kind === 'photo'}
    <img class="fill back" src={it.small} alt="" />
    <img class="photo" src={it.pic} alt="" />
    <div class="beside"><h1>{it.title}</h1><p class="when">{it.under}</p><p>{words}</p></div>
  {:else if it.kind === 'said'}
    <img class="fill cover slow" src={it.pic} alt="" /><div class="fill shade"></div>
    {#if line}{#key line.at}<p class="spoken">{#each line.x.split(' ') as word, i}<span class:lit={now >= (line.w[i] ?? 0)}>{word}</span>{' '}{/each}</p>{/key}{/if}
  {:else if it.kind === 'read' && place}
    {#if drawing}{#key drawing.n}<img class="fill cover slow" src={drawing.image} alt="" />{/key}{/if}<div class="fill shade"></div>
    <h1 class="where">{nameOf(`${place.book.code} ${place.chapter}`, books)}</h1>
    {#if verses[verse]}{#key verse}<p class="spoken now" class:long={verses[verse].text.length > 220}>{verses[verse].text}</p>{/key}{/if}
  {:else if it.kind === 'radio'}
    <img class="fill cover slow" src={it.pic} alt="" /><div class="fill shade"></div>
    <div class="tuned"><h1>Radio Branded</h1><p>{going ? onAir || 'Live from Tucson, Arizona' : 'Off. Press OK to listen.'}</p></div>
  {/if}
  {#if trouble}<p class="trouble" role="alert">{trouble}</p>{/if}
  <div class="told" class:gone={!told && going}>
    <strong>{going ? '' : 'Paused. '}{it.title}</strong>
    <span>OK {going ? 'pauses' : 'plays'}{hint ? `. ${hint}` : ''}. Back leaves.</span>
  </div>
</div>

<style>
  .stage { background: #000; overflow: hidden; }
  .film { position: absolute; left: 50%; top: 0; height: 100%; aspect-ratio: 9 / 16; translate: -50% 0; }
  .haze { position: absolute; inset: -4%; width: 108%; height: 108%; filter: blur(2.6rem) brightness(0.5); }
  .walk { position: absolute; left: 0; top: 0; height: auto; transform-origin: 0 0; transition: transform 3.2s cubic-bezier(0.5, 0, 0.2, 1), width 3.2s cubic-bezier(0.5, 0, 0.2, 1); }
  .cover { width: 100%; height: 100%; object-fit: cover; object-position: 50% 30%; animation: come 0.9s both; }
  .slow { animation: come 0.9s both, drift 60s linear both; }
  .back { width: 100%; height: 100%; object-fit: cover; filter: blur(2.4rem) brightness(0.35); scale: 1.1; }
  .photo { position: absolute; left: 4.5rem; top: 4.5rem; height: calc(100% - 9rem); width: 54rem; object-fit: contain; object-position: 0 50%; animation: come 0.9s both; }
  .beside { position: absolute; left: 63rem; right: 5rem; top: 50%; translate: 0 -50%; }
  .beside h1 { font: 600 3.6rem/1.02 'Zilla Slab', serif; margin: 0 0 0.8rem; letter-spacing: -0.02em; }
  .beside p { margin: 0; font-size: 1.7rem; }
  .beside .when { color: var(--lit); margin-bottom: 1.6rem; }
  .words { position: absolute; left: 0; right: 0; bottom: 0; margin: 0; padding: 9rem 14rem 4.6rem 5rem; font: 400 2.2rem/1.38 Spectral, serif; text-wrap: pretty; background: linear-gradient(transparent, rgb(6 5 7 / 0.72) 34%, rgb(6 5 7 / 0.94)); }
  .shade { background: linear-gradient(90deg, rgb(8 6 8 / 0.9), rgb(8 6 8 / 0.55) 60%, rgb(8 6 8 / 0.3)); }
  .spoken { position: absolute; left: 5rem; right: 24rem; top: 50%; translate: 0 -50%; margin: 0; font: 400 4.1rem/1.24 Spectral, serif; text-wrap: balance; animation: come 0.6s both; }
  .spoken.long { font-size: 3.1rem; }
  .spoken span { color: rgb(247 239 226 / 0.42); transition: color 0.25s; }
  .spoken span.lit, .spoken.now { color: var(--ink); }
  .where { position: absolute; left: 5rem; top: 4rem; margin: 0; font: 600 2.6rem/1 'Zilla Slab', serif; color: var(--lit); }
  .tuned { position: absolute; left: 5rem; bottom: 9rem; }
  .tuned h1 { margin: 0; font: 600 10rem/0.86 'Zilla Slab', serif; letter-spacing: -0.04em; max-width: 6ch; }
  .tuned p { margin: 2rem 0 0; font-size: 2rem; color: var(--soft); }
  .told { position: absolute; right: 5rem; top: 4rem; text-align: right; display: grid; padding: 1rem 1.6rem; border-radius: 0.6rem; background: rgb(8 6 8 / 0.78); transition: opacity 0.5s; }
  .told span { color: var(--soft); font-size: 1.3rem; }
  .gone { opacity: 0; }
  .trouble { position: absolute; left: 5rem; bottom: 4rem; margin: 0; font-size: 1.8rem; color: var(--lit); }
  @keyframes come { from { opacity: 0; } }
  @keyframes drift { from { transform: scale(1.02); } to { transform: scale(1.14) translate(-1.5%, -1%); } }
</style>
