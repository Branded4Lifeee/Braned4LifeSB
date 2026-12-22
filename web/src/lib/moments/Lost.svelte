<script lang="ts">
  // Why isn't this in my Bible: one honest page for every book outside the 66.
  import { t } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { acceptance } from '../sections';
  import { MOMENTS } from './moments';

  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
  let picked: number | null = $state(null);
  const book = $derived(books.find((b) => b.id === picked));
  const shelves = $derived.by(() => {
    const out = new Map<string, Book[]>();
    for (const b of books) if (b.section !== 'Old Testament' && b.section !== 'New Testament') out.set(b.section, [...(out.get(b.section) ?? []), b]);
    return [...out];
  });
  function pick(id: number | null) {
    picked = id;
    scrollTo({ top: 0, behavior: 'instant' });
  }
</script>

{#if book}
  <button class="link" onclick={() => pick(null)}>{t('All of these books')}</button>
  <h2>{book.name}</h2>
  <p class="keeps">{acceptance(book, t)}</p>
  {#if book.date}<p class="quiet" lang="en">{book.date}</p>{/if}
  <p class="text" lang="en">{MOMENTS.lost[book.section] ?? MOMENTS.lost.other}</p>
  {#if book.intro}<p class="text" lang="en">{book.intro}</p>{/if}
  <button class="open" onclick={() => go({ book: book.id, chapter: 1 })}>{t('Read it for yourself')}</button>
{:else}
  <p class="intro">{t('Who kept each book, who did not, and why.')}</p>
  {#each shelves as [section, list] (section)}
    <h2>{t(section)}</h2>
    <p class="text" lang="en">{MOMENTS.lost[section] ?? MOMENTS.lost.other}</p>
    <div class="chips">{#each list as b (b.id)}<button onclick={() => pick(b.id)}>{b.name}</button>{/each}</div>
  {/each}
{/if}

<style>
  .keeps { color: var(--accent); font-weight: 600; }
  .open { width: 100%; min-height: 54px; margin-top: var(--space-4); border: 0; border-radius: 999px; background: var(--accent); color: var(--base); font: inherit; font-weight: 600; cursor: pointer; }
</style>
