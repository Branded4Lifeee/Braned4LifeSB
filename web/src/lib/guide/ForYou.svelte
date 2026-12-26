<script lang="ts">
  // On Today: what changed in the last update, the first seven days, and the
  // pages for what brought someone here.
  import { t } from '../i18n/index.svelte';
  import news from '../../../../assets/guide/news.json';
  import { leaf } from '../doors';
  import { settings } from '../settings.svelte';
  import { g, myPath, WEEK } from './guide.svelte';

  let { open }: { open: (view: string) => void } = $props();
  const today = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5);
  type Kept = { first: number; news: string; done: number[] };
  let kept: Kept = $state((() => {
    try {
      const got = JSON.parse(localStorage.getItem('b4l.guide') ?? 'null') as Kept | null;
      if (got) return got;
      // Someone who has been here a while is told what is new; a newcomer gets the first week.
      const old = !!localStorage.getItem('b4l.toured') || settings.place.book !== 1 || settings.place.chapter !== 1;
      return { first: old && !settings.why ? 0 : today, news: old && !settings.why ? '' : news.version, done: [] };
    } catch {
      return { first: 0, news: news.version, done: [] };
    }
  })());
  $effect(() => {
    try {
      localStorage.setItem('b4l.guide', JSON.stringify(kept));
    } catch {}
  });
  const day = $derived(today - kept.first);
  const small = $derived(day >= 0 && day < 7 && !kept.done.includes(day) ? WEEK[day] : null);
  const mine = $derived((myPath()?.pages ?? []).map(leaf).filter((x) => !!x));
</script>

{#if kept.news !== news.version}
  <section class="card">
    <h2>{t('What’s new')}: {g(news.title)}</h2>
    <p>{g(news.body)}</p>
    <div><button class="go" onclick={() => { kept.news = news.version; open(news.open); }}>{t('Show me')}</button><button onclick={() => (kept.news = news.version)}>{t('Got it')}</button></div>
  </section>
{:else if small}
  <section class="card">
    <h2>{t('Day {n} of 7', { n: day + 1 })}: {g(small.title)}</h2>
    <p>{g(small.body)}</p>
    <div><button class="go" onclick={() => { kept.done = [...kept.done, day]; open(small.open); }}>{t('Do it now')}</button><button onclick={() => (kept.done = [...kept.done, day])}>{t('Not today')}</button></div>
  </section>
{/if}
{#if mine.length}
  <nav class="mine" aria-label={t('For you')}>
    {#each mine as p (p.view)}
      <button onclick={() => open(p.view)}><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d={p.icon} /></svg><span>{t(p.title)}</span></button>
    {/each}
  </nav>
{/if}

<style>
  .card { margin: var(--space-4) 0; padding: var(--space-4) var(--space-5); border: 1px solid color-mix(in srgb, var(--accent) 30%, var(--line)); border-radius: var(--radius-lg); background: var(--surface); }
  h2 { margin: 0 0 var(--space-1); font-family: var(--reading-font); font-weight: 500; font-size: 1.3rem; }
  p { margin: 0 0 var(--space-3); line-height: 1.5; }
  div { display: flex; flex-wrap: wrap; gap: var(--space-2); }
  button { min-height: 46px; padding: 0 var(--space-4); border: 1px solid var(--line); border-radius: 999px; background: none; color: var(--text); font: inherit; cursor: pointer; }
  button:active { opacity: 0.7; }
  .go { border-color: var(--accent); background: var(--accent); color: var(--base); font-weight: 600; }
  .mine { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-2); margin: var(--space-4) 0; }
  .mine button { display: grid; justify-items: start; align-content: space-between; gap: var(--space-3); min-height: 96px; padding: var(--space-3); border-radius: var(--radius); background: var(--surface); text-align: left; line-height: 1.2; overflow-wrap: anywhere; }
  svg { fill: none; stroke: var(--accent); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
</style>
