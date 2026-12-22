<script lang="ts">
  // The hymn finder: old hymns for the chapter being read, with their words
  // and their tune.
  import { t } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import { placeName } from '../../refs';
  import { settings } from '../../settings.svelte';
  import { listen, pauseMusic, playMusic } from '../../listen.svelte';
  import { hymnsFor, LISTEN, type Hymn } from '../listen';

  let { books }: { books: Book[] } = $props();
  const here = $derived(books.find((b) => b.id === settings.place.book));
  const found = $derived(hymnsFor(here?.code ?? 'PSA', settings.place.chapter));
  const rest = $derived(LISTEN.hymns.filter((h) => !found.hymns.includes(h)));
  const place = $derived(placeName({ book: settings.place.book, chapter: settings.place.chapter }, books));
  const on = (h: Hymn) => listen.music?.id === `hymn-${h.tune}` && listen.music.playing && listen.music.name === h.title;
  function play(h: Hymn) {
    if (listen.music?.id === `hymn-${h.tune}` && listen.music.name === h.title) pauseMusic();
    else playMusic(`hymn-${h.tune}`, h.title);
  }
</script>

{#snippet card(h: Hymn, open: boolean)}
  <details {open}>
    <summary><span lang="en">{h.title}</span></summary>
    <div class="top">
      <p><span lang="en">{h.by}</span><br />{t('Tune: {name}', { name: h.tuneName })}</p>
      <button class="play" aria-label={on(h) ? t('Pause') : t('Play {name}', { name: h.title })} onclick={() => play(h)}>{on(h) ? '❚❚' : '▶'}</button>
    </div>
    <div class="words" lang="en">{#each h.words as verse}<p>{#each verse as line}{line}<br />{/each}</p>{/each}</div>
  </details>
{/snippet}

<h2>{found.named ? t('For {place}', { place }) : t('To sing after {place}', { place })}</h2>
{#each found.hymns as h, i (h.id)}{@render card(h, i === 0)}{/each}
<h2>{t('All the hymns')}</h2>
{#each rest as h (h.id)}{@render card(h, false)}{/each}
<p class="note">{t('The words and tunes are old enough to belong to everyone. The tunes are played by computer.')}</p>

<style>
  details { margin-top: var(--space-3); padding: 0 var(--space-4); border: 1px solid color-mix(in srgb, var(--accent) 14%, var(--line)); border-radius: 18px; background: var(--surface); }
  summary { display: flex; align-items: center; min-height: 56px; font: 500 1.25rem / 1.3 var(--reading-font); cursor: pointer; list-style: none; }
  summary::-webkit-details-marker { display: none; }
  .top { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); color: var(--muted); font-size: 0.92rem; }
  .top p { margin: 0; }
  .words { padding: var(--space-3) 0 var(--space-4); font: 1.15rem / 1.65 var(--reading-font); }
  .words p { margin: 0 0 1em; }
  .play { flex: none; width: 56px; height: 56px; border: 0; border-radius: 50%; background: var(--accent); color: var(--base); font-size: 1.1rem; cursor: pointer; }
  .note { margin-top: var(--space-5); color: var(--muted); font-size: 0.9rem; }
</style>
