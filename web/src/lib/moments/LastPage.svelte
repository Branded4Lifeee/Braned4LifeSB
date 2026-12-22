<script lang="ts">
  // The last page: a closing scene when the last chapter of a book is read.
  // How long it took, what was highlighted, and what comes next.
  import { t } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import { verseText } from '../data';
  import type { Place } from '../settings.svelte';
  import { placeName } from '../refs';
  import { allMarks, chaptersRead } from '../user/store';
  import Embers from '../Embers.svelte';
  import { minutesFor } from './moments';
  import { bookDays } from './finish';
  import Stage from './Stage.svelte';

  let { books, book, close, go }: { books: Book[]; book: Book; close: () => void; go: (p: Place) => void } = $props();
  let days = $state(0);
  let lit: { ref: string; text: string }[] = $state([]);
  let marked = $state(0);
  const next = $derived(books.find((b) => b.id === book.id + 1));

  void chaptersRead().then((read) => (days = bookDays(read, book)), () => {});
  void allMarks().then(async (all) => {
    const mine = all.filter((m) => m.book === book.id && m.highlight !== null).sort((a, b) => a.chapter - b.chapter || a.verse - b.verse);
    marked = mine.length;
    const some = mine.length <= 3 ? mine : [mine[0], mine[mine.length >> 1], mine[mine.length - 1]];
    lit = await Promise.all(some.map(async (m) => ({ ref: placeName({ book: m.book, chapter: m.chapter, verse: m.verse }, books), text: await verseText(m.book, m.chapter, m.verse) })));
  }, () => {});
</script>

<Stage label={t('The last page')} {close}>
  <Embers glow="#d9742a" />
  <div class="mid">
    <p class="kick">{t('You finished')}</p>
    <h1>{book.name}</h1>
    <dl>
      {#if book.chapters > 1}<div><dt>{t('Chapters')}</dt><dd>{book.chapters}</dd></div>{/if}
      {#if days > 1}<div><dt>{t('Days')}</dt><dd>{days}</dd></div>{/if}
      {#if marked}<div><dt>{t('Highlights')}</dt><dd>{marked}</dd></div>{/if}
    </dl>
    {#each lit as l, i (l.ref)}<blockquote style="--i: {i}"><span lang="en">{l.text}</span><small>{l.ref}</small></blockquote>{/each}
  </div>
  <div class="foot">
    {#if next}<button class="pill main" onclick={() => go({ book: next.id, chapter: 1 })}>{t('Next: {book}, {n} min', { book: next.name, n: minutesFor(next.id) })}</button>{/if}
    <button class="pill" onclick={close}>{t('Stay here')}</button>
  </div>
</Stage>

<style>
  .mid { position: relative; flex: 1; display: flex; flex-direction: column; justify-content: safe center; width: 100%; max-width: 640px; margin: 0 auto; padding: 72px 24px 16px; text-align: center; overflow-y: auto; }
  .kick { margin: 0; color: var(--gold); font-weight: 600; animation: rise 900ms var(--ease-out) both; }
  h1 { margin: 6px 0 24px; font: 400 clamp(3rem, 15vw, 6rem) / 1 var(--reading-font); text-shadow: 0 0 60px rgb(217 116 42 / 0.6); animation: rise 1200ms var(--ease-out) 150ms both; }
  dl { display: flex; justify-content: center; gap: 34px; margin: 0 0 20px; animation: rise 900ms var(--ease-out) 600ms both; }
  dl div { display: flex; flex-direction: column-reverse; }
  dt { color: var(--soft); font-size: 0.92rem; }
  dd { margin: 0; font: 2.2rem / 1.1 var(--reading-font); color: var(--gold); }
  blockquote { margin: 8px 0; padding: 14px 18px; border-radius: 16px; background: rgb(255 214 120 / 0.08); text-align: left; font: 1.08rem / 1.5 var(--reading-font); animation: rise 900ms var(--ease-out) calc(900ms + var(--i) * 160ms) both; }
  small { display: block; margin-top: 4px; color: var(--gold); font: 600 0.85rem var(--ui-font); }
  .foot { position: relative; display: flex; justify-content: center; flex-wrap: wrap; gap: 12px; padding: 12px 16px calc(28px + env(safe-area-inset-bottom, 0px)); }
  @keyframes rise { from { opacity: 0; transform: translateY(24px); } }
  @media (prefers-reduced-motion: reduce) { .kick, h1, dl, blockquote { animation: none; } }
</style>
