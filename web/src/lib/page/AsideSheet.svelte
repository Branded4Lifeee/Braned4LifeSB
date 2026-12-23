<script lang="ts">
  // What opens when a note beside the text is tapped: a pun, an echo of an
  // older book, Josephus, a question, a pronoun, or a note of your own.
  import Sheet from '../Sheet.svelte';
  import { t } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { placeName } from '../refs';
  import Words from '../moments/Words.svelte';
  import { siege, openSiege, newConversation, ask } from '../siege/siege.svelte';
  import { READING, type Aside } from './page';
  import { aroundOf } from './around.svelte';

  let { open = $bindable(false), aside, book, chapter, books, go, study }: { open: boolean; aside: Aside | null; book: Book; chapter: number; books: Book[]; go: (p: Place) => void; study: (verse: number) => void } = $props();
  const here = $derived(aside ? `${book.code} ${chapter}:${aside.verse}` : '');
  const named = $derived(aside ? placeName({ book: book.id, chapter, verse: aside.verse }, books) : '');
  const codeOf = (id: number) => books.find((b) => b.id === id)?.code ?? '';
  function askSiege(question: string) {
    open = false;
    openSiege({ ref: `${book.code}.${chapter}.${aside!.verse}`, name: named });
    newConversation();
    void ask(READING.siege.margin.replace('{ref}', () => named).replace('{words}', () => question));
  }
  const TITLE = $derived(
    !aside ? '' : aside.kind === 'around' ? t('Read around it') : aside.kind === 'pun' ? t('A pun you missed') : aside.kind === 'josephus' ? t('Josephus was there') : aside.kind === 'question' ? t('People often ask') : aside.kind === 'echo' ? t('A long-distance echo') : aside.kind === 'ghost' ? (aside.years === 1 ? t('About a year ago, you wrote') : t('About {n} years ago, you wrote', { n: aside.years })) : t('Who is “{word}”?', { word: aside.word }),
  );
</script>

<Sheet bind:open label={TITLE}>
  {#if aside}
    <h2>{TITLE}</h2>
    {#if aside.kind === 'around'}
      {@const said = aroundOf(here)}
      <Words ref={here} {books} />
      {#if said}<dl><dt>{t('Who is speaking, and to whom')}</dt><dd>{said[0]}</dd><dt>{t('Just before')}</dt><dd>{said[1]}</dd><dt>{t('Just after')}</dt><dd>{said[2]}</dd></dl>{/if}
    {:else if aside.kind === 'pun'}
      <p class="pair" lang="en"><b>{aside.pun.one}</b><i>·</i><b>{aside.pun.two}</b></p>
      <p class="text" lang="en">{aside.pun.about}</p>
      <Words ref={here} {books} />
    {:else if aside.kind === 'josephus'}
      <div class="two">
        <section><h3>{t('The Bible')}</h3><Words ref={here} {books} /></section>
        <section><h3 lang="en">Josephus</h3><blockquote lang="en">{aside.story.words}</blockquote></section>
      </div>
      <p class="text" lang="en">{aside.story.about}</p>
      <button class="main" onclick={() => aside?.kind === 'josephus' && go({ book: aside.story.book, chapter: aside.story.chapter, verse: parseInt(aside.story.verse, 10) })}>{t('Read his whole account')}</button>
    {:else if aside.kind === 'question'}
      {@const q = aside.question}
      <p class="ask" lang="en">{q}</p>
      <Words ref={here} {books} />
      <div class="both">
        {#if siege.on}<button class="main" onclick={() => askSiege(q)}>{t('Ask Siege')}</button>{/if}
        <button onclick={() => study(aside!.verse)}>{t('Open the study notes')}</button>
      </div>
    {:else if aside.kind === 'echo'}
      {@const to = aside.to}
      <p class="text">{aside.read ? t('You have already read where this comes from.') : t('This verse quotes an older book.')}</p>
      <div class="two">
        <section><h3>{t('First said')}</h3><Words ref={`${codeOf(to.book)} ${to.chapter}:${to.verse}`} {books} /></section>
        <section><h3>{t('Echoed here')}</h3><Words ref={here} {books} /></section>
      </div>
      <button class="main" onclick={() => go(to)}>{t('Jump to the first')}</button>
    {:else if aside.kind === 'ghost'}
      <blockquote class="mine">{aside.note}</blockquote>
      <Words ref={here} {books} />
    {:else}
      <p class="ask" lang="en">{aside.names[0][0]}</p>
      {#if !aside.sure}
        <p class="text">{aside.names.length > 1 ? t('Most likely. It could also be {names}.', { names: aside.names.slice(1).map((n) => n[0]).join(', ') }) : t('Most likely.')}</p>
      {/if}
      {#if aside.names[0][1] !== chapter || aside.names[0][2] !== aside.verse}
        <p class="quiet">{t('Last named here:')}</p>
        <Words ref={`${book.code} ${aside.names[0][1]}:${aside.names[0][2]}`} {books} {go} />
      {/if}
      <p class="quiet">{t('Worked out from the Hebrew and Greek, which mark who is meant more often than English does.')}</p>
    {/if}
  {/if}
</Sheet>

<style>
  h2 { font-family: var(--reading-font); font-weight: 400; font-size: 1.6rem; margin: 0 0 var(--space-3); }
  h3 { margin: 0; font: 600 0.8rem var(--ui-font); color: var(--accent); }
  dl { margin: var(--space-4) 0 0; } dt { font: 600 0.8rem var(--ui-font); color: var(--accent); } dd { margin: 2px 0 var(--space-4); font-family: var(--reading-font); font-size: 1.07rem; line-height: 1.55; }
  .pair { display: flex; align-items: baseline; gap: 0.5em; margin: 0; font: 500 clamp(1.7rem, 8vw, 2.4rem) / 1.1 var(--reading-font); color: var(--accent); }
  .pair i { color: var(--muted); }
  .ask { margin: 0; font: 500 clamp(1.4rem, 6vw, 2rem) / 1.25 var(--reading-font); text-wrap: balance; }
  .text { font-family: var(--reading-font); font-size: 1.07rem; line-height: 1.6; }
  .quiet { color: var(--muted); font-size: 0.9rem; }
  .two { display: grid; gap: 0 var(--space-5); }
  @media (min-width: 640px) { .two { grid-template-columns: 1fr 1fr; } }
  blockquote { margin: var(--space-3) 0; font-family: var(--reading-font); font-size: 1.05rem; line-height: 1.6; }
  .mine { font-size: 1.3rem; font-style: italic; }
  .both { display: flex; flex-wrap: wrap; gap: 10px; }
  button { min-height: 52px; padding: 0 var(--space-5); border: 1px solid var(--line); border-radius: 26px; background: none; color: var(--text); font: 600 1rem var(--ui-font); cursor: pointer; }
  .main { border-color: var(--accent); background: var(--accent); color: var(--base); }
</style>
