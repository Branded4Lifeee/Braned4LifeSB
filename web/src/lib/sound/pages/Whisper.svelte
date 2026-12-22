<script lang="ts">
  // Whisper mode: a whispered voice where there is one, or the usual one held
  // low and slow, with nothing under it.
  import { msg, t } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import { placeName } from '../../refs';
  import { settings } from '../../settings.svelte';
  import { startSession } from '../../listen.svelte';
  import type { Part } from '../listen';

  let { books }: { books: Book[] } = $props();
  const here = $derived(books.find((b) => b.id === settings.place.book));
  function read(from: Part) {
    const book = books.find((b) => b.code === from[0]);
    const parts: Part[] = [];
    for (let c = from[1]; book && c <= book.chapters; c++) parts.push([book.code, c]);
    startSession({ name: msg('Whisper mode'), parts, beds: {}, speed: 0.88, volume: 0.45, voice: 'af_nicole' });
  }
</script>

<p class="intro">{t('Read low and slow, with nothing sudden, for late nights beside someone sleeping.')}</p>
<div class="big">
  {#if here}<button class="go" onclick={() => read([here.code, settings.place.chapter])}>{t('Whisper {place}', { place: placeName({ book: settings.place.book, chapter: settings.place.chapter }, books) })}</button>{/if}
  <button class="go" onclick={() => read(['PSA', 1])}>{t('Whisper the Psalms')}</button>
  <button class="go" onclick={() => read(['JHN', 1])}>{t('Whisper John')}</button>
</div>

<style>
  .big { display: grid; gap: var(--space-3); max-width: 420px; }
  .go { min-height: 56px; padding: 0 var(--space-5); border: 1px solid color-mix(in srgb, var(--accent) 30%, var(--line)); border-radius: 999px; background: var(--surface); color: var(--text); font: 600 1.05rem var(--ui-font); cursor: pointer; }
</style>
