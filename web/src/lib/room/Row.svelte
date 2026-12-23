<script lang="ts">
  // One row of posters. On a wide screen it has arrows as well.
  import type { Snippet } from 'svelte';
  import { t } from '../i18n/index.svelte';
  import { calm } from '../motion';

  let { title, wide = false, children }: { title: string; wide?: boolean; children: Snippet } = $props();
  let reel: HTMLElement;
  const roll = (way: number) => reel.scrollBy({ left: way * reel.clientWidth * 0.8, behavior: calm() ? 'auto' : 'smooth' });
</script>

<section class="rm-row" class:wide>
  <h2>{title}</h2>
  <div class="rm-arrows">
    <button onclick={() => roll(-1)} aria-label={t('Back along the row')}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>
    <button onclick={() => roll(1)} aria-label={t('Along the row')}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>
  </div>
  <div class="rm-reel" bind:this={reel}>{@render children()}</div>
</section>
