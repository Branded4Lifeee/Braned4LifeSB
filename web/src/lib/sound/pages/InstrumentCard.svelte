<script lang="ts">
  import { t } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import type { Place } from '../../settings.svelte';
  import { resolveRef } from '../../refs';
  import { placed } from '../../moments/say';
  import { playOnce, wake } from '../engine';
  import type { Instrument } from '../listen';

  let { instrument, books, go }: { instrument: Instrument; books: Book[]; go: (p: Place) => void } = $props();
  let sounding = $state(false);
  function play() {
    wake();
    sounding = true;
    void playOnce(instrument.id, 0.7, () => (sounding = false));
  }
</script>

<div class="top">
  <div><h2 lang="en">{instrument.name}</h2><span lang="en">{instrument.hebrew}</span></div>
  <button class="play" class:sounding disabled={sounding} onclick={play} aria-label={t('Hear it')}>▶</button>
</div>
<p lang="en">{instrument.about}</p>
<div class="refs">
  {#each instrument.refs as ref (ref)}<button onclick={() => { const p = resolveRef(ref, books); if (p) go(p); }}>{placed(ref, books)}</button>{/each}
</div>

<style>
  .top { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); }
  h2 { margin: 0 !important; border: 0 !important; padding: 0; font: 500 1.4rem var(--reading-font); }
  span { color: var(--accent); font-style: italic; }
  p { margin: var(--space-3) 0 var(--space-2); font: 1.08rem / 1.6 var(--reading-font); }
  .play { flex: none; width: 56px; height: 56px; border: 0; border-radius: 50%; background: var(--accent); color: var(--base); font-size: 1.1rem; cursor: pointer; }
  .sounding { box-shadow: 0 0 0 6px color-mix(in srgb, var(--accent) 30%, transparent); }
  .refs { display: flex; flex-wrap: wrap; gap: 0 var(--space-4); }
  .refs button { min-height: 44px; padding: 0; border: 0; background: none; color: var(--accent); font: 600 0.92rem var(--ui-font); text-decoration: underline; text-underline-offset: 4px; cursor: pointer; }
</style>
