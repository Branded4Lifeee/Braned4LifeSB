<script lang="ts">
  // Switch my canon: the same books walk to their places on another church's
  // shelf. The choice also orders "Every book" in the library.
  import { flip } from 'svelte/animate';
  import { fade } from 'svelte/transition';
  import { calm } from '../../motion';
  import { t } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import { settings, type Place } from '../../settings.svelte';
  import { READING } from '../page';
  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
  const chosen = $derived(READING.canons.find((c) => c.letter === settings.canon) ?? READING.canons[1]);
  const spines = $derived(chosen.groups.flatMap(([title, codes], g) => codes.map((code, i) => ({ code, g, title: i === 0 ? title : '', book: books.find((b) => b.code === code)! }))));
  const ms = () => (calm() ? 0 : 700);
</script>

<p class="intro">{t('Whose Bible is it? Every church and synagogue keeps its own shelf. Choose one and watch the books move.')}</p>
<div class="chips" role="radiogroup" aria-label={t('Canon')}>
  {#each READING.canons as c (c.letter)}<button role="radio" aria-checked={c === chosen} class:on={c === chosen} onclick={() => (settings.canon = c.letter)}>{t(c.name)}</button>{/each}
</div>
<p class="text" lang="en">{chosen.about}</p>
<p class="count">{t('{n} books here', { n: spines.length })}</p>
<div class="shelf">
  {#each spines as s (s.code)}
    <button class="g{s.g % 6}" style="--tall: {Math.min(1, Math.sqrt((s.book?.chapters ?? 1) / 60))}" animate:flip={{ duration: ms() }} transition:fade={{ duration: ms() / 2 }} onclick={() => go({ book: s.book.id, chapter: 1 })} aria-label={s.book?.name}><span>{s.book?.name}</span></button>
  {/each}
</div>
<ul lang="en">{#each chosen.groups as [title, codes], g (title)}<li class="g{g % 6}">{title} <small>{codes.length}</small></li>{/each}</ul>
<p class="quiet">{t('“Every book” in Explore now follows this order. Choose “All” there to see all 232 again.')}</p>

<style>
  .count { margin: 0; color: var(--accent); font-weight: 600; }
  .shelf { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 10px 3px; margin: var(--space-4) 0; }
  .shelf button { position: relative; width: 26px; height: calc(104px + var(--tall) * 46px); padding: 0; border: 0; border-radius: 4px 4px 2px 2px; background: linear-gradient(90deg, rgb(255 255 255 / 0.16), transparent 30%, rgb(0 0 0 / 0.28)), var(--c); color: #fdf3df; cursor: pointer; box-shadow: 0 10px 0 -4px color-mix(in srgb, var(--line) 80%, #000); }
  .shelf span { position: absolute; left: 50%; top: 50%; translate: -50% -50%; writing-mode: vertical-rl; max-height: 94%; overflow: hidden; white-space: nowrap; font: 500 0.74rem var(--ui-font); }
  .g0 { --c: #7a2c1e; } .g1 { --c: #2d4f6b; } .g2 { --c: #6b5320; } .g3 { --c: #3c5a37; } .g4 { --c: #5b3566; } .g5 { --c: #1f5a5c; }
  ul { display: flex; flex-wrap: wrap; gap: 6px 18px; margin: 0; padding: 0; list-style: none; }
  li::before { content: ''; display: inline-block; width: 12px; height: 12px; margin-right: 6px; border-radius: 3px; background: var(--c); }
  li small { color: var(--muted); }
</style>
