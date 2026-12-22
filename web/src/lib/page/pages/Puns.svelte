<script lang="ts">
  import { t } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import type { Place } from '../../settings.svelte';
  import Words from '../../moments/Words.svelte';
  import { READING } from '../page';
  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
</script>

<p class="intro">{t('The Bible is full of wordplay, and nearly all of it disappears in English. When you read these verses, a small note tells you.')}</p>
{#each READING.puns as p (p.ref)}
  <article>
    <p class="pair" lang="en"><b>{p.one}</b><i aria-hidden="true">·</i><b>{p.two}</b></p>
    <p class="text" lang="en">{p.about}</p>
    <Words ref={p.ref} {books} {go} />
  </article>
{/each}

<style>
  article { margin-top: 14px; padding: 20px 20px 8px; border: 1px solid color-mix(in srgb, var(--accent) 16%, var(--line)); border-radius: 20px; background: var(--surface); box-shadow: var(--elev-1); content-visibility: auto; contain-intrinsic-size: auto 260px; }
  .pair { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 0.45em; margin: 0; color: var(--accent); font: 500 clamp(1.5rem, 6.4vw, 2rem) / 1.2 var(--reading-font); }
  .pair i { color: var(--muted); }
</style>
