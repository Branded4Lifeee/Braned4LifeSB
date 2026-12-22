<script lang="ts">
  import { t } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import type { Place } from '../../settings.svelte';
  import Words from '../../moments/Words.svelte';
  import { READING } from '../page';
  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
</script>

<p class="intro">{t('Josephus was born in Jerusalem a few years after the crucifixion, fought Rome, lost, and wrote it all down. Here he is beside the Bible.')}</p>
{#each READING.josephus as s (s.ref + s.title)}
  <article>
    <h2 lang="en">{s.title}</h2>
    <div class="two">
      <section><h3>{t('The Bible')}</h3><Words ref={s.ref} {books} {go} /></section>
      <section><h3 lang="en">Josephus</h3><blockquote lang="en">{s.words}</blockquote><button class="link" onclick={() => go({ book: s.book, chapter: s.chapter, verse: parseInt(s.verse, 10) })}>{t('Read his whole account')}</button></section>
    </div>
    <p class="text" lang="en">{s.about}</p>
  </article>
{/each}

<style>
  article { margin-top: 14px; padding: 18px 20px 6px; border: 1px solid color-mix(in srgb, var(--accent) 16%, var(--line)); border-radius: 20px; background: var(--surface); box-shadow: var(--elev-1); content-visibility: auto; contain-intrinsic-size: auto 480px; }
  h2 { margin: 0 0 10px !important; border: 0 !important; padding: 0 !important; }
  h3 { margin: 0; color: var(--accent); font: 600 0.9rem var(--ui-font); }
  .two { display: grid; gap: 14px 26px; }
  @media (min-width: 620px) { .two { grid-template-columns: 1fr 1fr; } }
  blockquote { margin: var(--space-3) 0 6px; font: 1.05rem / 1.6 var(--reading-font); }
  .link { min-height: 44px; }
</style>
