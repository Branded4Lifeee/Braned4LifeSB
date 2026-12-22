<script lang="ts">
  // What a measure in the text comes to today: opened by tapping it.
  import { t } from '../i18n/index.svelte';
  import Sheet from '../Sheet.svelte';
  import { reckon, tidy, type Tapped } from './moments';
  import { payWords, sized } from './say';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import type { Instrument } from '../sound/listen';
  import InstrumentCard from '../sound/pages/InstrumentCard.svelte';
  let { open = $bindable(false), tapped, book, books, go }: { open: boolean; tapped: (Tapped & { instrument?: Instrument }) | null; book: number; books: Book[]; go: (p: Place) => void } = $props();
  const now = $derived(tapped?.measure ? reckon(tapped.measure, tapped.amount ?? 1, book) : null);
</script>

<Sheet bind:open label={tapped?.instrument ? t('Hear it') : t('What this comes to')}>
  {#if tapped?.instrument}
    <InstrumentCard instrument={tapped.instrument} {books} go={(p) => ((open = false), go(p))} />
  {:else if tapped}
    <p class="was" lang="en">{tapped.text}</p>
    {#if tapped.hour}
      <p class="is" lang="en">{tapped.hour}</p>
      <p class="about">{t('Hours were counted from sunrise, about 6 in the morning.')}</p>
    {:else if now && tapped.measure}
      {#if now.days}<p class="is">{payWords(now.days)}</p>{:else if now.us && now.metric}<p class="is">{t('about {size}', { size: sized(now.us) })}<small>{sized(now.metric)}</small></p>{/if}
      {#if now.like}<p class="like" lang="en">{now.like.times < 1.25 ? `About ${now.like.what}` : `${now.like.what[0].toUpperCase()}${now.like.what.slice(1)} × ${tidy(now.like.times).toLocaleString('en')}`}</p>{/if}
      <p class="about" lang="en">{tapped.measure.about}</p>
      <p class="about">{t('Ancient measures varied from place to place, so these are close, not exact.')}</p>
    {/if}
  {/if}
</Sheet>

<style>
  .was { margin: 0; color: var(--accent); font-weight: 600; }
  .is { margin: 2px 0 8px; font: 500 2.1rem / 1.15 var(--reading-font); }
  .is small { display: block; color: var(--muted); font: 1.05rem var(--ui-font); }
  .like { margin: 0 0 10px; font-size: 1.1rem; }
  .about { margin: 0 0 6px; color: var(--muted); }
</style>
