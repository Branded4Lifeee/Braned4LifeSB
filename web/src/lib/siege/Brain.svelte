<script lang="ts">
  // Siege's brain over the conversation: its parts light in the colour of what
  // Siege is doing. Drawn with WebGL (brainGL.ts); it stops drawing while the
  // tab is hidden or the brain is off screen, and stands still for people who
  // ask for less motion.
  import { onMount } from 'svelte';
  import { t } from '../i18n/index.svelte';
  import { msg } from '../i18n/msg';
  import { COLOURS, type Stage } from './brain';
  import { BrainRenderer, guessQuality } from './brainGL';

  let { stage = 'idle', also = [], size = 'large' }: { stage?: Stage; also?: Stage[]; size?: 'large' | 'medium' | 'small' } = $props();

  let canvas: HTMLCanvasElement | undefined = $state();
  let renderer: BrainRenderer | null = null;
  let failed = $state(false);

  const LABELS: Record<Stage, string> = {
    idle: '',
    deciding: msg('brain|Thinking'),
    reading: msg('brain|Reading'),
    searching: msg('brain|Searching'),
    words: msg('brain|Original words'),
    checking: msg('brain|Checking'),
    writing: msg('brain|Writing'),
    done: '',
  };

  onMount(() => {
    if (!canvas) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    try {
      renderer = new BrainRenderer(canvas, guessQuality(), still);
    } catch {
      failed = true;
      return;
    }
    renderer.setStage(stage, also);
    let seen = true;
    const run = () => (seen && !document.hidden ? renderer?.start() : renderer?.stop());
    const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); });
    watch.observe(canvas);
    document.addEventListener('visibilitychange', run);
    run();
    return () => {
      watch.disconnect();
      document.removeEventListener('visibilitychange', run);
      renderer?.dispose();
      renderer = null;
    };
  });

  $effect(() => {
    renderer?.setStage(stage, [...also]);
  });

  // Every step running at once, each named in its own colour.
  const running = $derived([...new Set([stage, ...also])].filter((s) => LABELS[s]).slice(0, 3));
  const label = $derived(running.length > 0);
</script>

<div class="brain {size}" class:failed aria-hidden={!label} role={label ? 'status' : undefined}>
  <canvas bind:this={canvas}></canvas>
  {#if label}
    <span class="label">
      {#each running as s, i (s)}{#if i > 0}<b>·</b>{/if}<span style:color={`rgb(${COLOURS[s].join(',')})`}>{t(LABELS[s])}</span>{/each}
    </span>
  {/if}
</div>

<style>
  .brain {
    position: relative;
    flex: none;
    height: 210px;
    background: radial-gradient(ellipse 55% 60% at 50% 48%, color-mix(in srgb, var(--accent) 10%, transparent), transparent 70%);
    transition: height var(--dur-calm, 0.4s) var(--ease-out, ease);
    overflow: hidden;
  }
  .brain.medium { height: 150px; }
  .brain.small { height: 64px; }
  .brain.failed { display: none; }
  canvas { display: block; width: 100%; height: calc(100% - 20px); }
  .small canvas { height: 100%; }
  .label {
    position: absolute;
    left: 50%;
    bottom: 3px;
    transform: translateX(-50%);
    font-family: var(--ui-font);
    font-size: 0.72rem;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    white-space: nowrap;
  }
  .label span { text-shadow: 0 0 12px currentColor; }
  .label b { margin: 0 0.6em; color: var(--muted); font-weight: 400; }
  .small .label { display: none; }
  @media (prefers-reduced-motion: reduce) { .brain { transition: none; } }
</style>
