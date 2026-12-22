<script lang="ts">
  // Echo reading: a phrase is read, then it waits for you to say it back.
  import { t } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import { placeName } from '../../refs';
  import { settings } from '../../settings.svelte';
  import type { Part } from '../listen';
  import { partSteps, type Step } from '../told.svelte';
  import Told from '../Told.svelte';

  let { books }: { books: Book[] } = $props();
  const here = $derived(books.find((b) => b.id === settings.place.book));
  let open: { title: string; steps: Step[] } | null = $state(null);
  const named = (p: Part) => placeName({ book: books.find((b) => b.code === p[0])!.id, chapter: p[1] }, books);
  async function start(p: Part) {
    open = { title: named(p), steps: await partSteps(p, books, t('Your turn')) };
  }
</script>

<p class="intro">{t('Hear a phrase, then say it back. It waits for you.')}</p>
<div class="big">
  {#if here}<button class="go" onclick={() => start([here.code, settings.place.chapter])}>{named([here.code, settings.place.chapter])}<small>{t('Where I am reading')}</small></button>{/if}
  {#each [['PSA', 23], ['PSA', 1], ['PSA', 121], ['1CO', 13]] as p}<button class="go" onclick={() => start(p as Part)}>{named(p as Part)}</button>{/each}
</div>
{#if open}<Told label={t('Echo reading')} title={open.title} steps={open.steps} rate={0.92} close={() => (open = null)} />{/if}

<style>
  .big { display: grid; gap: var(--space-3); max-width: 420px; }
  .go { min-height: 56px; padding: 10px var(--space-5); border: 1px solid color-mix(in srgb, var(--accent) 30%, var(--line)); border-radius: 28px; background: var(--surface); color: var(--text); font: 600 1.05rem var(--ui-font); cursor: pointer; }
  .go small { display: block; margin-top: 2px; color: var(--muted); font-weight: 400; }
</style>
