<script lang="ts">
  // Pass the verse: hand one on, and see how far it goes. Only numbers.
  import { t } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { resolveRef } from '../refs';
  import { make, put, thing, send, linkTo, type At } from './api';
  import Verse from './Verse.svelte';

  let { id, books, go, open }: { id: string | null; books: Book[]; go: (p: Place) => void; open: (key: string) => void } = $props();
  let got: { data: { at: At; note: string }; people: number; cities: number; countries: number } | null = $state(null);
  let where = $state('');
  let note = $state('');
  let problem = $state('');
  let copied = $state(false);

  $effect(() => {
    if (!id) return;
    (async () => {
      try {
        await put(id, 'open');
        got = await thing(id);
      } catch (e) {
        problem = t((e as Error).message);
      }
    })();
  });
  async function begin(e: SubmitEvent) {
    e.preventDefault();
    const p = resolveRef(where, books);
    if (!p?.verse) return void (problem = t('That verse was not found.'));
    try {
      const made = await make('new/pass', { at: { book: p.book, chapter: p.chapter, verse: p.verse }, note });
      open(`pass-${made.id}`);
    } catch (x) {
      problem = t((x as Error).message);
    }
  }
</script>

{#if id && got}
  <header class="hero">
    <Verse at={got.data.at} {books} {go} />
    {#if got.data.note}<p>{got.data.note}</p>{/if}
    <button class="go" onclick={async () => (copied = await send(linkTo(`pass-${id}`), t('A verse for you')).catch(() => false))}>{copied ? t('Copied') : t('Pass it on')}</button>
  </header>
  <div class="far"><p><b>{got.people}</b>{t('people')}</p><p><b>{got.cities}</b>{t('cities')}</p><p><b>{got.countries}</b>{t('countries')}</p></div>
  <p class="quiet">{t('This is how far it has traveled. No names are kept, and no one can see who opened it.')}</p>
{:else if !id}
  <header class="hero"><h1>{t('Pass the verse')}</h1><p>{t('Send one verse to one person. They pass it on. Watch how many people and cities it reaches.')}</p></header>
  <form class="card" onsubmit={begin}>
    <label class="field">{t('Verse')}<input bind:value={where} placeholder={t('John 3:16')} required /></label>
    <label class="field">{t('A few words, if you like')}<input bind:value={note} maxlength="200" /></label>
    <button class="go">{t('Start it moving')}</button>
  </form>
{/if}
{#if problem}<p class="bad" role="alert">{problem}</p>{/if}

<style>
  .far { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin: 0 0 14px; }
  .far p { display: grid; margin: 0; padding: 18px 8px; border-radius: 20px; background: var(--surface); text-align: center; color: var(--muted); }
  .far b { font-family: var(--reading-font); font-size: 2.6rem; font-weight: 400; line-height: 1.1; color: var(--accent); }
</style>
