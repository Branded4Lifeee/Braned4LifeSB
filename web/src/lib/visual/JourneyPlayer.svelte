<script lang="ts">
  // One journey in motion: the road is drawn leg by leg while a light travels
  // it and the view follows, pausing at each stop with its verse. Drag the
  // slider or tap a stop to go anywhere; "Whole journey" pulls back to see it all.
  import { onMount } from 'svelte';
  import { t as tr } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { calm } from '../motion';
  import { points, legPath, at, camera, overview, legSeconds, refOf, type Journey } from './journeys';

  let { journey, lines, books, go }: { journey: Journey; lines: Record<'coast' | 'river' | 'lake', string> | null; books: Book[]; go: (p: Place) => void } = $props();

  const still = calm();
  const pts = $derived(points(journey));
  const last = $derived(pts.length - 1);
  let p = $state(0);
  let playing = $state(false);
  let whole = $state(true);
  let intro = $state(true);
  let hold = 0;
  let cam = $state({ x: 0, y: 0, span: 20 });
  let width = $state(400);
  let height = $state(500);
  let chips: HTMLDivElement | undefined = $state();

  const arrived = $derived(Math.abs(p - Math.round(p)) < 0.001);
  const stopIndex = $derived(Math.min(last, arrived ? Math.round(p) : Math.floor(p)));
  const stop = $derived(journey.stops[stopIndex]);
  const here = $derived(at(pts, p));
  const view = $derived.by(() => {
    const ratio = height / Math.max(1, width);
    const w = cam.span;
    const h = cam.span * ratio;
    // The card covers the lower part of the map, so the view sits a little lower and the road shows above it.
    const lift = whole ? 0.08 : 0.2;
    return { box: `${cam.x - w / 2} ${cam.y - h / 2 + h * lift} ${w} ${h}`, unit: Math.max(w, h) / 320 };
  });

  function readStop(i: number) {
    const r = refOf(journey.stops[i].ref);
    const book = r && books.find((b) => b.code === r.code);
    if (r && book) go({ book: book.id, chapter: r.chapter, verse: r.verse });
  }
  const refName = (ref: string) => {
    const r = refOf(ref);
    const book = r && books.find((b) => b.code === r.code);
    return r && book ? `${book.name} ${r.chapter}:${r.verse}` : ref;
  };

  function play() {
    if (playing) {
      playing = false;
      return;
    }
    if (p >= last) p = 0;
    whole = false;
    intro = false;
    hold = arrived ? 0.6 : 0;
    playing = true;
  }
  function jump(i: number) {
    playing = false;
    whole = false;
    intro = false;
    p = Math.max(0, Math.min(last, i));
  }

  $effect(() => {
    // Keep the current stop's chip in view.
    void stopIndex;
    chips?.querySelector<HTMLElement>('[aria-current="step"]')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: still ? 'auto' : 'smooth' });
  });

  onMount(() => {
    cam = overview(pts);
    let raf = 0;
    let before = performance.now();
    // The title card, then the journey starts by itself.
    const start = setTimeout(() => {
      intro = false;
      if (!playing && p === 0) play();
    }, still ? 600 : 1800);
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - before) / 1000);
      before = now;
      if (playing) {
        if (hold > 0) hold -= dt;
        else if (p >= last) playing = false;
        else if (still) {
          // Calm motion: from stop to stop, no travelling light.
          p = Math.floor(p) + 1;
          hold = 2.6;
        } else {
          const i = Math.floor(p);
          const next = p + dt / legSeconds(pts, i);
          if (next >= i + 1) {
            p = i + 1;
            hold = 1.9;
          } else p = next;
        }
      }
      const target = whole ? overview(pts) : camera(pts, p);
      if (still) cam = target;
      else {
        const k = 1 - Math.exp(-dt * 3.2);
        cam = { x: cam.x + (target.x - cam.x) * k, y: cam.y + (target.y - cam.y) * k, span: cam.span + (target.span - cam.span) * k };
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(start);
    };
  });
</script>

<section class="journey" class:still aria-label={journey.title}>
  <div class="stage" bind:clientWidth={width} bind:clientHeight={height}>
    <svg viewBox={view.box} preserveAspectRatio="xMidYMid slice" role="img" aria-label={tr('Map of {title}, now at {place}', { title: journey.title, place: stop.name })}>
      <defs>
        <radialGradient id="sea" cx="50%" cy="40%" r="75%">
          <stop offset="0%" stop-color="#1d1912" />
          <stop offset="100%" stop-color="#0b0a08" />
        </radialGradient>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={view.unit * 2.2} /></filter>
      </defs>
      <rect x="-20" y="-20" width="120" height="100" fill="url(#sea)" />
      {#if lines}
        <path class="coast" d={lines.coast} style="stroke-width: {view.unit * 1.1}" />
        <path class="lake" d={lines.lake} style="stroke-width: {view.unit}" />
        <path class="river" d={lines.river} style="stroke-width: {view.unit * 0.8}" />
      {/if}
      {#each pts.slice(0, -1) as a, i}
        <path class="road ahead" d={legPath(a, pts[i + 1])} style="stroke-width: {view.unit * 1.2}; stroke-dasharray: {view.unit * 3} {view.unit * 4}" />
      {/each}
      {#each pts.slice(0, -1) as a, i}
        {#if p > i}
          {@const d = legPath(a, pts[i + 1], Math.min(1, p - i))}
          <path class="road glow" d={d} style="stroke-width: {view.unit * 6}" filter="url(#glow)" />
          <path class="road done" d={d} style="stroke-width: {view.unit * 2.2}" />
        {/if}
      {/each}
      {#each pts as [x, y], i}
        <circle class="stop" class:seen={p >= i - 0.001} cx={x} cy={y} r={view.unit * (p >= i - 0.001 ? 3.2 : 2.2)} />
        {#if p >= i - 0.001 || whole}
          <text class="name" class:now={i === stopIndex} x={x + view.unit * 5} y={y + view.unit * 2} style="font-size: {view.unit * (i === stopIndex ? 13 : 9)}px">{journey.stops[i].name}</text>
        {/if}
      {/each}
      {#if arrived && !whole}
        {#key stopIndex}<circle class="pulse" cx={here[0]} cy={here[1]} r={view.unit * 4} style="stroke-width: {view.unit}" />{/key}
      {/if}
      <circle class="light-glow" cx={here[0]} cy={here[1]} r={view.unit * 7} filter="url(#glow)" />
      <circle class="light" cx={here[0]} cy={here[1]} r={view.unit * 2.8} />
    </svg>

    {#if intro}
      <div class="title-card">
        <p class="era">{journey.era}</p>
        <h2>{journey.title}</h2>
        <p class="line">{journey.line}</p>
      </div>
    {:else}
      {#key stopIndex}
        <div class="card" aria-live="polite">
          <p class="count">{tr('Stop {n} of {all}', { n: stopIndex + 1, all: journey.stops.length })}</p>
          <h3>{stop.name}</h3>
          <p class="note">{stop.note}</p>
          <button class="read" onclick={() => readStop(stopIndex)}>{tr('Read {place}', { place: refName(stop.ref) })}</button>
        </div>
      {/key}
    {/if}
  </div>

  <div class="controls">
    <button class="round" onclick={() => jump(Math.ceil(p) - 1)} disabled={p <= 0} aria-label={tr('Previous stop')}>‹</button>
    <button class="round big" onclick={play} aria-label={playing ? tr('Pause') : tr('Play')}>{playing ? '❚❚' : '▶'}</button>
    <button class="round" onclick={() => jump(Math.floor(p) + 1)} disabled={p >= last} aria-label={tr('Next stop')}>›</button>
    <input type="range" min="0" max={last} step="0.01" bind:value={p} oninput={() => ((playing = false), (whole = false), (intro = false))} aria-label={tr('How far along the journey')} />
    <button class="plain" class:on={whole} aria-pressed={whole} onclick={() => ((whole = !whole), (playing = false))}>{tr('Whole journey')}</button>
  </div>

  <div class="chips" bind:this={chips}>
    {#each journey.stops as s, i}
      <button class:on={i === stopIndex} class:seen={p >= i - 0.001} aria-current={i === stopIndex ? 'step' : undefined} onclick={() => jump(i)}><span>{i + 1}</span>{s.name}</button>
    {/each}
  </div>
</section>

<style>
  .journey { display: grid; gap: 14px; }
  .stage { position: relative; aspect-ratio: 4 / 5; max-height: 72vh; inline-size: 100%; border-radius: 24px; overflow: hidden; border: 1px solid color-mix(in srgb, var(--accent) 30%, transparent); background: #0b0a08; box-shadow: 0 30px 80px -40px color-mix(in srgb, var(--accent) 60%, transparent); }
  @media (min-width: 720px) { .stage { aspect-ratio: 16 / 10; } }
  svg { display: block; inline-size: 100%; block-size: 100%; }
  path { fill: none; stroke-linecap: round; stroke-linejoin: round; }
  .coast { stroke: color-mix(in srgb, var(--accent) 40%, #6b6255); opacity: 0.8; }
  .lake, .river { stroke: #5d9cc0; opacity: 0.55; }
  .road.ahead { stroke: color-mix(in srgb, var(--accent) 45%, transparent); opacity: 0.55; }
  .road.glow { stroke: var(--accent); opacity: 0.55; }
  .road.done { stroke: #ffe3a3; }
  .stop { fill: #3a342b; stroke: color-mix(in srgb, var(--accent) 60%, transparent); stroke-width: 0.04; transition: fill 0.4s; }
  .stop.seen { fill: var(--accent); }
  .name { fill: #e9dcc4; font-family: var(--heading-font, Spectral, serif); paint-order: stroke; stroke: #0b0a08; stroke-width: 0.08; opacity: 0.75; }
  .name.now { fill: #fff2d4; opacity: 1; font-weight: 700; }
  .light { fill: #fff6dc; }
  .light-glow { fill: var(--accent); opacity: 0.85; }
  .pulse { fill: none; stroke: #ffe3a3; transform-box: fill-box; transform-origin: center; animation: pulse 1.6s ease-out forwards; }
  @keyframes pulse { from { opacity: 1; transform: scale(0.6); } to { opacity: 0; transform: scale(4); } }

  .title-card, .card { position: absolute; inset-inline: 0; bottom: 0; padding: 60px 20px 20px; background: linear-gradient(transparent, rgb(8 7 5 / 0.88) 45%); color: #f6ecd8; }
  .title-card { top: 0; display: grid; align-content: center; justify-items: center; text-align: center; padding: 20px; background: radial-gradient(70% 60% at 50% 50%, rgb(8 7 5 / 0.7), transparent); animation: title 1.8s cubic-bezier(0.22, 1, 0.36, 1) both; }
  @keyframes title { 0% { opacity: 0; letter-spacing: 0.08em; } 30% { opacity: 1; } 100% { opacity: 1; letter-spacing: 0; } }
  .era { margin: 0; font-size: 0.75rem; letter-spacing: 0.24em; text-transform: uppercase; color: var(--accent); }
  .title-card h2 { margin: 8px 0; font-family: var(--heading-font, Spectral, serif); font-size: clamp(2.2rem, 10vw, 3.6rem); line-height: 1; }
  .line { margin: 0; color: #d9ccb4; }
  .card { animation: card 520ms cubic-bezier(0.22, 1, 0.36, 1) both; }
  @keyframes card { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
  .count { margin: 0; font-size: 0.72rem; letter-spacing: 0.2em; text-transform: uppercase; color: var(--accent); }
  h3 { margin: 4px 0 6px; font-family: var(--heading-font, Spectral, serif); font-size: clamp(1.8rem, 8vw, 2.6rem); line-height: 1.05; }
  .note { margin: 0 0 12px; line-height: 1.45; max-inline-size: 34em; color: #e4d8c2; }
  .read { min-block-size: 44px; padding: 0 18px; border-radius: 999px; border: 0; background: var(--accent); color: #17130d; font: inherit; font-weight: 700; cursor: pointer; transition: transform 0.15s; }
  .read:active { transform: scale(0.96); }
  .still .card, .still .title-card, .still .pulse { animation: none; }

  .controls { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .round { inline-size: 44px; block-size: 44px; border-radius: 50%; border: 1px solid var(--line); background: transparent; color: var(--text); font-size: 1.3rem; cursor: pointer; }
  .round.big { inline-size: 56px; block-size: 56px; background: var(--accent); border-color: var(--accent); color: var(--base); font-size: 1.1rem; }
  .round:disabled { opacity: 0.35; cursor: default; }
  .controls input[type='range'] { flex: 1; min-inline-size: 120px; accent-color: var(--accent); min-block-size: 44px; }
  .plain { min-block-size: 44px; padding: 0 14px; border-radius: 999px; border: 1px solid var(--line); background: transparent; color: var(--muted); font: inherit; cursor: pointer; }
  .plain.on { border-color: var(--accent); color: var(--accent); }
  .chips { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 4px; scrollbar-width: none; }
  .chips button { flex: none; display: inline-flex; align-items: center; gap: 8px; min-block-size: 44px; padding: 0 14px 0 6px; border-radius: 999px; border: 1px solid var(--line); background: transparent; color: var(--muted); font: inherit; font-size: 0.9rem; cursor: pointer; transition: background 0.25s, color 0.25s, border-color 0.25s; }
  .chips span { display: grid; place-items: center; inline-size: 30px; block-size: 30px; border-radius: 50%; background: color-mix(in srgb, var(--text) 8%, transparent); font-size: 0.8rem; font-weight: 700; }
  .chips button.seen { color: var(--text); }
  .chips button.on { background: var(--accent); border-color: var(--accent); color: var(--base); }
  .chips button.on span { background: rgb(0 0 0 / 0.15); }
</style>
