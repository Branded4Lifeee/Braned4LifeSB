<script lang="ts">
  // What did it cost: prices in the Bible, counted in days of work. Put in a
  // day of your own pay to see them in your money (kept on this device).
  import { t, lang } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { MOMENTS } from './moments';
  import { payWords } from './say';
  import Words from './Words.svelte';

  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
  const KEY = 'b4l.dayPay';
  let wage: number | null = $state(Number(localStorage.getItem(KEY)) || null);
  $effect(() => {
    if (wage && wage > 0) localStorage.setItem(KEY, String(wage));
    else localStorage.removeItem(KEY);
  });
  const money = (n: number) => n.toLocaleString(lang.code, { maximumFractionDigits: n < 10 ? 2 : 0 });
</script>

<p class="intro">{t('The Bible’s own measure is a day of work.')}</p>
<label>
  <span>{t('What you earn in a day, if you like')}</span>
  <input class="search" type="number" min="0" inputmode="decimal" bind:value={wage} />
  <small>{t('Kept on this device only.')}</small>
</label>
{#each MOMENTS.cost as c (c.title)}
  <article>
    <h2 lang="en">{c.title}</h2>
    <p class="price"><strong lang="en">{c.price}</strong>{#if c.days}<span>{payWords(c.days)}</span>{/if}</p>
    {#if c.days && wage && wage > 0}<p class="yours">{t('About {n} in your money', { n: money(c.days * wage) })}</p>{/if}
    <p class="text" lang="en">{c.about}</p>
    <Words ref={c.ref} {books} {go} />
  </article>
{/each}

<style>
  label { display: block; }
  label span { color: var(--muted); }
  label small { color: var(--muted); }
  article { margin-top: var(--space-4); padding: var(--space-4) var(--space-4) var(--space-2); border-radius: 18px; border: 1px solid color-mix(in srgb, var(--accent) 14%, var(--line)); background: var(--surface); box-shadow: var(--elev-1); }
  article h2 { margin: 0 !important; border: 0 !important; }
  .price { display: flex; flex-wrap: wrap; gap: 4px 12px; margin: 0; color: var(--accent); }
  .yours { margin: 6px 0 0; font: 500 1.5rem var(--reading-font); }
</style>
