<script lang="ts">
  // Hear the original first: each verse in Hebrew or Greek, then in English.
  import { t } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import { placeName } from '../../refs';
  import { settings } from '../../settings.svelte';
  import { voiceFor } from '../../speech';
  import type { Part } from '../listen';
  import { speakable, versesOf, type Step } from '../told.svelte';
  import Told from '../Told.svelte';

  let { books }: { books: Book[] } = $props();
  const here = $derived(books.find((b) => b.id === settings.place.book));
  let open: { title: string; steps: Step[]; missing: string } | null = $state(null);
  let none = $state(false);
  const named = (p: Part) => placeName({ book: books.find((b) => b.code === p[0])!.id, chapter: p[1] }, books);
  async function start(p: Part) {
    const verses = await versesOf(p, books);
    none = !verses.some((v) => v.verse.original);
    if (none) return;
    const steps: Step[] = [];
    let missing = '';
    for (const { book, chapter, ord, verse } of verses) {
      const over = `${chapter}:${verse.label}`;
      if (verse.original) {
        const lang = verse.lang === 'el' ? 'el' : 'he';
        const can = voiceFor(lang);
        if (!can) missing = lang === 'el' ? t('This device has no Greek voice, so only the English is heard. You can add one in its text-to-speech settings.') : t('This device has no Hebrew voice, so only the English is heard. You can add one in its text-to-speech settings.');
        steps.push({ say: can ? speakable(verse) : '', show: verse.original, lang, over });
      }
      steps.push({ say: verse.english, verse: { book, chapter, ord, from: 0, to: verse.english.length }, ...(verse.original ? {} : { over }) });
    }
    open = { title: named(p), steps, missing };
  }
</script>

<p class="intro">{t('Each verse in Hebrew or Greek, then in English. The accent is a modern one.')}</p>
<div class="big">
  {#if here}<button class="go" onclick={() => start([here.code, settings.place.chapter])}>{named([here.code, settings.place.chapter])}<small>{t('Where I am reading')}</small></button>{/if}
  {#each [['GEN', 1], ['PSA', 23], ['JHN', 1], ['MAT', 5]] as p}<button class="go" onclick={() => start(p as Part)}>{named(p as Part)}</button>{/each}
</div>
{#if none}<p role="alert">{t('There is no Hebrew or Greek for this chapter here. Choose another.')}</p>{/if}
{#if open}
  <Told label={t('The original first')} title={open.title} steps={open.steps} rate={0.9} gap={0.6} close={() => (open = null)}>
    {#snippet before()}{#if open?.missing}<p class="miss">{open.missing}</p>{/if}{/snippet}
  </Told>
{/if}

<style>
  .big { display: grid; gap: var(--space-3); max-width: 420px; }
  .go { min-height: 56px; padding: 10px var(--space-5); border: 1px solid color-mix(in srgb, var(--accent) 30%, var(--line)); border-radius: 28px; background: var(--surface); color: var(--text); font: 600 1.05rem var(--ui-font); cursor: pointer; }
  .go small { display: block; margin-top: 2px; color: var(--muted); font-weight: 400; }
  .miss { padding: 12px 16px; border: 1px solid var(--gold); border-radius: 14px; color: var(--soft); }
</style>
