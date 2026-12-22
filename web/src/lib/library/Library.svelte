<script lang="ts">
  import { t, msg } from '../i18n/index.svelte';
  // The Library tab (lib/library/library_screen.dart): the story books, every
  // book by section with the canons that hold it, the timeline and your shelf.
  import type { Book } from '../data';
  import { settings, type Place } from '../settings.svelte';
  import { READING } from '../page/page';
  import { SECTION_NOTES, DATE_NOTE, acceptance } from '../sections';
  import { onChange } from '../user/store';
  import AddToList from '../AddToList.svelte';
  import { chaptersSeen } from '../seen';

  let { books, go, open }: { books: Book[]; go: (p: Place) => void; open: (view: string, key?: string | null) => void } = $props();

  const CANONS: [string, string][] = [['J', msg('Jewish')], ['P', msg('Protestant')], ['C', msg('Catholic')], ['O', msg('Orthodox')], ['E', msg('Ethiopian')]];
  // The chosen canon is kept, and puts the shelves in that church's order (lib/page).
  const canon = $derived(settings.canon);
  const lit = $derived(canon ? books.filter((b) => b.canons.includes(canon!)).length : books.length);
  const shelves = $derived.by((): { title: string; note: string; books: Book[] }[] => {
    const chosen = READING.canons.find((c) => c.letter === canon);
    if (chosen) return chosen.groups.map(([title, codes]) => ({ title, note: '', books: codes.map((c) => books.find((b) => b.code === c)).filter((b): b is Book => !!b) }));
    return [...new Set(books.map((b) => b.section))].map((s) => ({ title: s, note: SECTION_NOTES[s] ?? '', books: books.filter((b) => b.section === s) }));
  });
  let openBook: number | null = $state(null);
  let seen: Set<string> = $state(new Set());
  const refresh = () => chaptersSeen(books).then((s) => (seen = s));
  void refresh();
  $effect(() => onChange((w) => (w === 'read' || w === 'kv') && void refresh()));
  const readIn = (b: Book) => Array.from({ length: b.chapters }, (_, i) => i + 1).filter((c) => seen.has(`${b.id}.${c}`)).length;
  let adding = $state(false);
</script>

<div class="pg">
  <button class="back" onclick={() => open('explore')}>‹ {t('Explore')}</button>
  <h1>{t('Every book')}</h1>

  <p class="count">{canon ? t('{n} of {all} in the {name} canon', { n: lit, all: books.length, name: t(CANONS.find(([l]) => l === canon)?.[1] ?? '') }) : t('{n} books', { n: books.length })}</p>
  <div class="chips" role="radiogroup" aria-label={t('Canon')}>
    <button role="radio" aria-checked={canon === null} class:on={canon === null} onclick={() => (settings.canon = null)}>{t('All')}</button>
    {#each CANONS as [letter, title]}
      <button role="radio" aria-checked={canon === letter} class:on={canon === letter} onclick={() => (settings.canon = letter)}>{t(title)}</button>
    {/each}
  </div>
  <button class="row" onclick={() => open('timeline')}><strong>{t('See them on a timeline')}</strong><span>{t(DATE_NOTE)}</span></button>
  <button class="row" onclick={() => open('shelf')}><strong>{t('Your bookshelf')}</strong><span>{t('How far you have read in each book')}</span></button>

  {#each shelves as shelf (shelf.title)}
    <h2>{t(shelf.title)}</h2>
    {#if shelf.note}<p class="quiet">{shelf.note}</p>{/if}
    {#each shelf.books as b (b.id)}
      {@const read = readIn(b)}
      <button class="row book" aria-expanded={openBook === b.id} onclick={() => ((openBook = openBook === b.id ? null : b.id), (adding = false))}>
        <strong>{b.name}</strong>
        <span>{b.date}{read ? ` · ${read === b.chapters ? t('All read') : t('{n} of {all} read', { n: read, all: b.chapters })}` : ''}</span>
      </button>
      {#if openBook === b.id}
        <div class="details">
          {#if b.intro}<p class="text">{b.intro}</p>{/if}
          <p class="quiet">{acceptance(b, t)}</p>
          <div class="chips">
            <button onclick={() => open('guides', b.code)}>{t('Read the book guide')}</button>
            <button aria-expanded={adding} onclick={() => (adding = !adding)}>{t('Add book to a list')}</button>
          </div>
          {#if adding}<AddToList book={b.id} />{/if}
          <div class="chapters" aria-label={t('Chapters of {name}', { name: b.name })}>
            {#each Array.from({ length: b.chapters }, (_, i) => i + 1) as c}
              <button class:read={seen.has(`${b.id}.${c}`)} onclick={() => go({ book: b.id, chapter: c })} aria-label={seen.has(`${b.id}.${c}`) ? t('Chapter {n}, read', { n: c }) : t('Chapter {n}', { n: c })}>{c}</button>
            {/each}
          </div>
        </div>
      {/if}
    {/each}
  {/each}
</div>

<style>
  .count { color: var(--accent); margin: 0; }
  .details { padding: var(--space-2) 0 var(--space-4); animation: pg-rise var(--dur-calm) var(--ease-out) both; }
  .chapters { display: grid; grid-template-columns: repeat(auto-fill, minmax(44px, 1fr)); gap: 6px; margin-top: var(--space-3); }
  .chapters button { min-height: 44px; border-radius: 10px; border: 1px solid var(--line); background: var(--surface); color: var(--text); font: inherit; cursor: pointer; }
  .chapters button.read { background: var(--accent); border-color: var(--accent); color: var(--base); font-weight: 600; }
</style>
