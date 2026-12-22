<script lang="ts">
  import { t } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import type { Place } from '../../settings.svelte';
  import Words from '../../moments/Words.svelte';
  import { READING } from '../page';
  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
  let open: string | null = $state(null);
</script>

<p class="intro">{t('Every translation has to let something go. These words lose the most.')}</p>
<div class="hall">
  {#each READING.untranslatable as w (w.strong)}
    {@const isOpen = open === w.strong}
    <article class:open={isOpen}>
      <button aria-expanded={isOpen} onclick={() => (open = isOpen ? null : w.strong)}>
        <b lang={w.strong[0] === 'H' ? 'he' : 'el'}>{w.word}</b>
        <strong lang="en">{w.letters}</strong><span lang="en">{w.say}</span>
      </button>
      <p class="english" lang="en">{w.english.join(', ')}</p>
      {#if isOpen}
        <p class="text" lang="en">{w.about}</p>
        {#each w.refs as r (r)}<Words ref={r} {books} {go} />{/each}
      {/if}
    </article>
  {/each}
</div>

<style>
  .hall { display: grid; gap: 14px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 270px), 1fr)); }
  article { padding: 22px 20px 16px; border: 1px solid color-mix(in srgb, var(--accent) 20%, var(--line)); border-radius: 20px; background: radial-gradient(90% 70% at 50% 0%, color-mix(in srgb, var(--glow) 16%, transparent), transparent), var(--surface); box-shadow: var(--elev-1); }
  article.open { grid-column: 1 / -1; }
  button { display: grid; justify-items: center; gap: 2px; width: 100%; padding: 0; border: 0; background: none; color: var(--text); font: inherit; cursor: pointer; }
  b { color: var(--accent); font: 500 3rem / 1.35 var(--reading-font); }
  strong { font: 500 1.35rem var(--reading-font); }
  span { color: var(--muted); font-size: 0.9rem; }
  .english { margin: 10px 0 0; text-align: center; color: var(--muted); font-size: 0.95rem; }
</style>
