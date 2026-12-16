<script lang="ts">
  import { t as tr } from '../i18n/index.svelte';
  // Themes and people (ArticlesScreen in lib/study/tyndale_views.dart).
  import { articles, TYNDALE_CREDIT, type Article } from '../tyndale';
  import type { Place } from '../settings.svelte';
  import type { Book } from '../data';
  import TyndaleText from '../TyndaleText.svelte';
  import PersonProfile from './PersonProfile.svelte';

  let {
    books,
    go,
    opened = null,
    onopen,
    openChart,
  }: { books: Book[]; go: (p: Place) => void; opened?: string | null; onopen: (k: string | null) => void; openChart: (id: string) => void } = $props();
  let all: Article[] = $state([]);
  let failed = $state(false);
  articles().then((a) => (all = a), () => (failed = true));
  let query = $state('');
  let kind: 'all' | 'person' | 'theme' = $state('all');
  const shown = $derived(all.filter((a) => (kind === 'all' || a.kind === kind) && a.title.toLowerCase().includes(query.trim().toLowerCase())));
  const article = $derived(opened ? (all.find((a) => String(a.id) === opened) ?? null) : null);
</script>

{#if article && article.kind === 'person'}
  <PersonProfile {article} {books} {go} back={() => onopen(null)} {openChart} />
{:else}
<div class="pg">
  {#if article}
    <button class="back" onclick={() => onopen(null)}>‹ {tr('Themes and people')}</button>
    <h1>{article.title}</h1>
    <TyndaleText body={article.body} {go} level={2} />
    <p class="credit">{TYNDALE_CREDIT}</p>
  {:else}
    <h1>{tr('Themes and people')}</h1>
    {#if failed}<p class="quiet">{tr('The articles could not be opened. Try again with a connection.')}</p>{/if}
    <input class="search" type="search" placeholder={tr('Search a theme or a person')} aria-label={tr('Search a theme or a person')} bind:value={query} />
    <div class="chips" role="radiogroup" aria-label={tr('Show')}>
      {#each [['all', tr('All')], ['person', tr('People')], ['theme', tr('Themes')]] as [k, label]}
        <button role="radio" aria-checked={kind === k} class:on={kind === k} onclick={() => (kind = k as typeof kind)}>{label}</button>
      {/each}
    </div>
    {#if all.length}
      <p class="quiet">{shown.length ? `${shown.length} articles from the Tyndale Open Study Notes, each with the passages to read for it.` : `Nothing matches “${query.trim()}”.`}</p>
    {/if}
    {#if kind === 'person'}
      <div class="people">
        {#each shown as a, i (a.id)}
          <button style="--d:{Math.min(i, 30)}" onclick={() => onopen(String(a.id))}><span class="m" aria-hidden="true">{a.title.charAt(0)}</span><strong>{a.title}</strong></button>
        {/each}
      </div>
    {:else}
      {#each shown as a (a.id)}
        <button class="row" onclick={() => onopen(String(a.id))}><strong>{a.title}</strong><span>{a.kind === 'person' ? tr('Person') : tr('Theme')}</span></button>
      {/each}
    {/if}
  {/if}
</div>
{/if}

<style>
  .people { display: grid; grid-template-columns: repeat(auto-fill, minmax(132px, 1fr)); gap: 10px; margin-top: var(--space-3); }
  .people button {
    position: relative; overflow: hidden; display: flex; align-items: flex-end; min-height: 104px; padding: 12px 14px;
    border-radius: 18px; border: 1px solid color-mix(in srgb, var(--accent) 25%, transparent);
    background: radial-gradient(120% 120% at 100% 0%, color-mix(in srgb, var(--accent) 18%, transparent), transparent 65%), color-mix(in srgb, var(--surface) 85%, transparent);
    color: var(--text); font: inherit; text-align: left; cursor: pointer;
    animation: tileIn 520ms cubic-bezier(0.22, 1, 0.36, 1) both; animation-delay: calc(var(--d) * 22ms);
    transition: transform 160ms cubic-bezier(0.22, 1, 0.36, 1), border-color 180ms;
  }
  .people button:hover { border-color: var(--accent); }
  .people button:active { transform: scale(0.97); }
  .people strong { position: relative; font-family: var(--heading-font, var(--reading-font)); font-size: 1.15rem; line-height: 1.1; }
  .people .m {
    position: absolute; right: 6px; top: -14px; font-family: var(--heading-font, var(--reading-font)); font-weight: 700; font-size: 5.4rem; line-height: 1;
    color: var(--accent); opacity: 0.2; transition: opacity 200ms, transform 300ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .people button:hover .m { opacity: 0.38; transform: translateY(4px); }
  @keyframes tileIn { from { opacity: 0; transform: translateY(12px) scale(0.98); } }
  @media (prefers-reduced-motion: reduce) { .people button { animation: none; } }
</style>
