<script lang="ts">
  // The books as posters, then the chapters of the one picked.
  import Sheet from '../Sheet.svelte';
  import Row from './Row.svelte';
  import { SHELVES, picture } from './rows';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { t } from '../i18n/index.svelte';

  let { open = $bindable(false), books, current, go, all }: { open: boolean; books: Book[]; current: Place; go: (p: Place) => void; all: () => void } = $props();
  let picked: Book | null = $state(null);
  $effect(() => {
    if (open) picked = null;
  });
  const to = (book: number, chapter: number) => {
    go({ book, chapter });
    open = false;
  };
</script>

<Sheet bind:open label={t('Choose a book')}>
  {#if picked}
    {@const book = picked}
    <h2 class="rm-title">{book.name}</h2>
    <div class="rm-chapters">
      {#each { length: book.chapters } as _, i}<button class:on={current.book === book.id && current.chapter === i + 1} onclick={() => to(book.id, i + 1)}>{i + 1}</button>{/each}
    </div>
    <button class="rm-btn quiet rm-leave" onclick={() => (picked = null)}>{t('Back to the books')}</button>
  {:else}
    <h2 class="rm-title">{t('Choose a book')}</h2>
    <button class="rm-btn quiet" onclick={() => { open = false; all(); }}>{t('All {n} books', { n: books.length })}</button>
    {#each SHELVES as shelf (shelf.title)}
      <Row title={t(shelf.title)}>
        {#each shelf.books as [name, pic] (name)}
          {@const book = books.find((b) => b.name === name)}
          {#if book}<button class="rm-book" onclick={() => (book.chapters === 1 ? to(book.id, 1) : (picked = book))}><img class:bw={pic[0] !== 'p'} src={picture(pic)} alt="" loading="lazy" decoding="async" /><b>{book.name}</b></button>{/if}
        {/each}
      </Row>
    {/each}
  {/if}
</Sheet>
