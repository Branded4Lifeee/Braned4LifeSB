<script module lang="ts">
  // The paths Siege has used on this device, so they show a little stronger each time.
  const KEY = 'siege-paths';
  let paths: Record<string, number> | null = null;
  function known(): Record<string, number> {
    if (paths) return paths;
    try {
      const kept = JSON.parse(localStorage.getItem(KEY) ?? '{}');
      paths = kept && typeof kept === 'object' && !Array.isArray(kept) ? Object.fromEntries(Object.entries(kept).filter((e): e is [string, number] => typeof e[1] === 'number')) : {};
    } catch {
      paths = {};
    }
    return paths;
  }
  function keep() {
    try {
      localStorage.setItem(KEY, JSON.stringify(known()));
    } catch {}
  }
</script>

<script lang="ts">
  import { calm } from '../motion';
  // Siege's brain over the conversation: its areas light in their own colours
  // while Siege really works in them, and sparks run where one piece of work
  // set off another. What lights it is in brain.ts, the drawing in brainGL.ts.
  // It stops drawing while the tab is hidden or the brain is off screen, and
  // stands still for people who ask for less motion.
  import { onMount, untrack } from 'svelte';
  import { t } from '../i18n/index.svelte';
  import { AREAS, LIT, Mind, type Fired, type Stage } from './brain';
  import { BrainRenderer, guessQuality } from './brainGL';

  let { stage = 'idle', fired = [], size = 'large' }: { stage?: Stage; fired?: Fired[]; size?: 'full' | 'large' | 'medium' | 'small' } = $props();

  let canvas: HTMLCanvasElement | undefined = $state();
  let renderer: BrainRenderer | null = $state.raw(null);
  let failed = $state(false);
  /** The areas at work, by their place in AREAS. */
  let lit: number[] = $state([]);

  onMount(() => {
    if (!canvas) return;
    const mind = new Mind(known());
    let r: BrainRenderer;
    try {
      r = new BrainRenderer(canvas, guessQuality(), calm(), mind);
    } catch (e) {
      console.warn('brain', e);
      failed = true;
      return;
    }
    renderer = r;
    let seen = true;
    const run = () => (seen && !document.hidden ? r.start() : r.stop());
    const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); });
    watch.observe(canvas);
    document.addEventListener('visibilitychange', run);
    run();
    const names = setInterval(() => {
      const now = working ? mind.lit().slice(0, 6).sort((a, b) => a - b) : [];
      if (now.join() !== lit.join()) lit = now;
    }, 220);
    return () => {
      clearInterval(names);
      watch.disconnect();
      document.removeEventListener('visibilitychange', run);
      r.dispose();
      renderer = null;
      keep();
    };
  });

  const working = $derived(stage !== 'idle' && stage !== 'done');
  $effect(() => {
    renderer?.setStage(stage);
    if (!working) untrack(keep);
  });

  // Each thread is told once; a shorter list is a new question.
  let told = 0;
  $effect(() => {
    const all = fired;
    const count = all.length;
    if (!renderer) return;
    if (count < told) (told = 0), renderer.mind.forget();
    while (told < count) renderer.fire(all[told++]);
  });

  // Without the drawing the names still say what is going on.
  const names = $derived(failed ? LIT[stage].map((c) => AREAS.findIndex((a) => a.code === c)) : lit);
</script>

<div class="brain {size}" class:failed aria-hidden={!working}>
  <canvas bind:this={canvas}></canvas>
  {#if working && size !== 'small'}
    <span class="label">
      {#each names as i (i)}<span style:color={`rgb(${AREAS[i].colour.join(',')})`}><i></i>{t(AREAS[i].label)}</span>{/each}
    </span>
  {/if}
</div>

<style>
  .brain {
    position: relative;
    flex: none;
    display: flex;
    flex-direction: column;
    height: 230px;
    /* The glow is light added to dark, so it keeps a dark ground on light themes. */
    background: radial-gradient(ellipse 50% 50%, #0b0806 50%, transparent 100%);
    transition: height var(--dur-calm, 0.4s) var(--ease-out, ease);
    overflow: hidden;
  }
  .brain.full { height: min(46vh, 400px); }
  .brain.medium { height: 190px; }
  .brain.small { height: 64px; }
  .brain.failed { height: 48px; background: none; }
  .failed canvas { display: none; }
  canvas { display: block; width: 100%; flex: 1; min-height: 0; }
  .label {
    flex: none;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-content: flex-start;
    gap: 2px 14px;
    height: 44px;
    padding: 0 12px;
    overflow: hidden;
    font-family: var(--ui-font);
    font-size: 0.82rem;
    line-height: 20px;
  }
  .label span { white-space: nowrap; animation: come 0.5s var(--ease-out, ease) both; }
  .label i { display: inline-block; width: 6px; height: 6px; margin-right: 6px; border-radius: 50%; background: currentColor; vertical-align: 2px; }
  :global(html[style*='color-scheme: light']) .label span { filter: brightness(0.55) saturate(1.3); }
  @keyframes come { from { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .brain { transition: none; } .label span { animation: none; } }
</style>
