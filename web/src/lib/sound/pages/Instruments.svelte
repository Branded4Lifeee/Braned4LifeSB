<script lang="ts">
  // The instruments of the Bible: what each was, how it may have sounded, and
  // the verses that name it.
  import { t } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import type { Place } from '../../settings.svelte';
  import { LISTEN } from '../listen';
  import InstrumentCard from './InstrumentCard.svelte';

  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
</script>

<p class="intro">{t('These sounds are made by computer from what is known of each instrument. No one can be sure of the tunes.')}</p>
{#each LISTEN.instruments as i (i.id)}<article><InstrumentCard instrument={i} {books} {go} /></article>{/each}

<style>
  article { margin-top: var(--space-4); padding: var(--space-4); border-radius: 18px; border: 1px solid color-mix(in srgb, var(--accent) 14%, var(--line)); background: var(--surface); box-shadow: var(--elev-1); }
</style>
