<script lang="ts">
  import Hero from './Hero.svelte';
  import Posters from './Posters.svelte';
  import Row from './Row.svelte';
  import Poster from './Poster.svelte';
  import Looks from './Looks.svelte';
  import Sheet from '../Sheet.svelte';
  import { CHANNELS, ROWS, SHELVES } from './rows';
  import { PAINTINGS, PHOTOS } from './pictures';
  import { roomLook } from './looks';
  import { room } from './state.svelte';
  import { settings } from '../settings.svelte';
  import { play } from '../listen.svelte';
  import type { Book } from '../data';
  import { t } from '../i18n/index.svelte';
  import { calm } from '../motion';

  let { books, open, leave }: { books: Book[]; open: (view: string) => void; leave: () => void } = $props();

  let picking = $state(false);
  let chips: HTMLElement;
  const look = $derived(roomLook(settings.room)!);
  const place = $derived(settings.place);
  const book = $derived(books.find((b) => b.id === place.book));
  const here = $derived(book ? `${book.name}${book.chapters > 1 ? ` ${place.chapter}` : ''}` : '');

  /** "MRK 4:38" as its book and chapter, and as people say it. */
  function placed(ref: string) {
    const [code, at = '1'] = ref.split(' ');
    const b = books.find((x) => x.code === code);
    return { book: b?.id ?? 0, chapter: Number(at.split(':')[0]), name: b ? `${b.name} ${at}` : ref };
  }
  // A new painting each day, starting with the storm.
  const START = PAINTINGS.findIndex((p) => p[0] === '436176');
  const now = new Date();
  const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5);
  const today = PAINTINGS[(START + ((day - 20810) % PAINTINGS.length) + PAINTINGS.length) % PAINTINGS.length];

  // For the looks with scenery: pictures of the chapter you are in, then of its book.
  const near = <T extends string[]>(list: T[]) => {
    const mine = list.filter((p) => placed(p[1]).book === place.book);
    return [...mine.filter((p) => placed(p[1]).chapter === place.chapter), ...mine.filter((p) => placed(p[1]).chapter !== place.chapter)];
  };
  const paintings = $derived(near(PAINTINGS));
  const photos = $derived(near(PHOTOS));
  const cover = $derived(SHELVES.flatMap((s) => s.books).find(([name]) => name === book?.name)?.[1] ?? 'd63');
  const exact = $derived(paintings.length > 0 && placed(paintings[0][1]).chapter === place.chapter);
  const heroPic = $derived(exact ? `p${paintings[0][0]}` : cover);

  const channel = $derived(CHANNELS.find((c) => c.key === room.channel) ?? CHANNELS[0]);
  function choose(key: string, e: MouseEvent) {
    room.channel = key;
    const behavior = calm() ? 'auto' : 'smooth';
    (e.currentTarget as HTMLElement).scrollIntoView({ inline: 'center', block: 'nearest', behavior });
    const top = chips.getBoundingClientRect().top + scrollY - 8;
    if (scrollY > top) scrollTo({ top, behavior: 'instant' });
  }
</script>

{#snippet corner()}
  <button class="rm-round" onclick={() => (picking = true)} aria-label={t('Change the theme')} aria-haspopup="dialog">
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.5-2.2-.6-1.5.3-2.8 2-2.8H18a3 3 0 0 0 3-3c0-5.5-4-10-9-10z M7.5 12v.01 M9.500 8v.01 M14.500 8v.01" /></svg>
  </button>
{/snippet}

<div class="rm-home">
  {#if look.scenic}
    <Hero pic={heroPic} look={look.key} {corner} title={here} under={exact ? `${paintings[0][2]}. ${t('Painted by {by}', { by: paintings[0][3] })}.` : t('Where you left off')}>
      <button class="rm-btn" onclick={() => open('read')}>{t('Read')}</button>
      <button class="rm-btn quiet" onclick={() => void play({ book: place.book, chapter: place.chapter })}>{t('Listen')}</button>
    </Hero>
    {#if paintings.length || photos.length}
      <Row title={t('Pictures from {book}', { book: book?.name ?? '' })}>
        {#each paintings as p (p[0])}<Poster pic={`p${p[0]}`} title={p[2]} onclick={() => open('sight/paintings')} />{/each}
        {#each photos as p (p[0])}<Poster pic={`t${p[0]}`} title={p[2]} onclick={() => open('sight/then')} />{/each}
      </Row>
    {/if}
  {:else}
    <Hero pic={`p${today[0]}`} look={look.key} {corner} title={today[2]} under={t('{ref}, painted by {by}. Walk through it, one detail at a time.', { ref: placed(today[1]).name, by: today[3] })}>
      <button class="rm-btn" onclick={() => open('sight/paintings')}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M8 5l11 7-11 7z" /></svg>{t('Walk in')}</button>
      <button class="rm-btn quiet" onclick={() => open('read')}>{t('Keep reading {place}', { place: here })}</button>
    </Hero>
  {/if}

  <div class="rm-chips" role="group" aria-label={t('What to show')} bind:this={chips}>
    {#each CHANNELS as c (c.key)}<button aria-pressed={channel.key === c.key} onclick={(e) => choose(c.key, e)}>{t(c.title)}</button>{/each}
  </div>
  {#each channel.rows as key, n (key)}
    <Posters title={t(ROWS[key].title)} pages={ROWS[key].pages} wide={n % 3 === 1} {open} />
  {/each}
</div>

<Sheet bind:open={picking} label={t('Pick a theme')}>
  <h2 class="rm-title">{t('Pick a theme')}</h2>
  <Looks leave={() => { picking = false; leave(); }} />
</Sheet>
