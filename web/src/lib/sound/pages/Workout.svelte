<script lang="ts">
  // Workout Word: strong passages over a beat. Pick a pace, or tap your steps.
  import { msg, t } from '../../i18n/index.svelte';
  import { startSession } from '../../listen.svelte';
  import { LISTEN } from '../listen';

  const NAMES = { walk: msg('Walk'), jog: msg('Jog'), run: msg('Run') };
  let taps: number[] = $state([]);
  const steps = $derived(taps.length < 4 ? 0 : Math.round((60_000 * (taps.length - 1)) / (taps[taps.length - 1] - taps[0])));
  function tap() {
    const now = performance.now();
    taps = [...taps.filter((x) => now - x < 6000), now].slice(-9);
  }
  // Someone tapping every other step is counted at twice that.
  const near = $derived.by(() => {
    const pace = steps && steps < 90 ? steps * 2 : steps;
    return pace ? LISTEN.workout.reduce((a, b) => (Math.abs(b.bpm - pace) < Math.abs(a.bpm - pace) ? b : a)) : null;
  });
  const go = (w: (typeof LISTEN.workout)[number]) => startSession({ name: msg('Workout Word'), parts: w.parts, round: true, beds: { [`beat-${w.bpm}`]: 0.3 }, speed: w.id === 'walk' ? 1 : 1.1 });
</script>

<p class="intro">{t('Pick your pace, or tap along with your steps.')}</p>
<div class="paces">
  {#each LISTEN.workout as w (w.id)}
    <button class:near={near === w} onclick={() => go(w)}><strong>{t(NAMES[w.id])}</strong><span>{t('{n} beats a minute', { n: w.bpm })}</span></button>
  {/each}
</div>
<button class="tap" onpointerdown={tap} onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && !e.repeat && tap()}>{steps ? t('{n} steps a minute', { n: steps }) : t('Tap your steps here')}</button>

<style>
  .paces { display: grid; gap: var(--space-3); grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); }
  .paces button { display: grid; gap: 4px; padding: var(--space-4); border-radius: 18px; border: 1px solid color-mix(in srgb, var(--accent) 18%, var(--line)); background: var(--surface); color: var(--text); font: inherit; text-align: left; cursor: pointer; }
  .paces strong { font: 500 1.6rem var(--reading-font); }
  .paces span { color: var(--muted); }
  .paces .near { border-color: var(--accent); box-shadow: 0 0 0 2px var(--accent); }
  .tap { width: 100%; min-height: 96px; margin-top: var(--space-4); border-radius: 18px; border: 2px dashed color-mix(in srgb, var(--accent) 45%, var(--line)); background: none; color: var(--text); font: 600 1.1rem var(--ui-font); touch-action: manipulation; cursor: pointer; }
</style>
