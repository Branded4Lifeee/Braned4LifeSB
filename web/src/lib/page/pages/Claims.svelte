<script lang="ts">
  import { t } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import type { Place } from '../../settings.svelte';
  import Words from '../../moments/Words.svelte';
  import { READING } from '../page';
  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
  const name = (id: number) => books.find((b) => b.id === id)?.name ?? '';
</script>

<p class="intro">{t('Other gospels were written later, and people make big claims about them. Read what they really say, beside the four.')}</p>
{#each READING.claims as c (c.title)}
  <article>
    <h2 lang="en">{c.title}</h2>
    <section class="later"><h3 lang="en">{name(c.book)}</h3><blockquote lang="en">{c.words}</blockquote><button class="link" onclick={() => go({ book: c.book, chapter: c.chapter, verse: parseInt(c.verse, 10) })}>{t('Read it there')}</button></section>
    <section><h3>{t('In the four Gospels')}</h3>{#each c.refs as r (r)}<Words ref={r} {books} {go} />{/each}</section>
    <p class="text" lang="en">{c.about}</p>
  </article>
{/each}

<style>
  article { margin-top: 14px; padding: 18px 20px 6px; border: 1px solid color-mix(in srgb, var(--accent) 16%, var(--line)); border-radius: 20px; background: var(--surface); box-shadow: var(--elev-1); content-visibility: auto; contain-intrinsic-size: auto 560px; }
  h2 { margin: 0 0 12px !important; border: 0 !important; padding: 0 !important; font-size: 1.5rem !important; }
  h3 { margin: 0; color: var(--accent); font: 600 0.9rem var(--ui-font); }
  .later { margin-bottom: 16px; padding: 14px 16px 4px; border-radius: 14px; background: color-mix(in srgb, var(--accent) 8%, transparent); }
  blockquote { margin: 8px 0; font: italic 1.05rem / 1.6 var(--reading-font); }
  .link { min-height: 44px; }
</style>
