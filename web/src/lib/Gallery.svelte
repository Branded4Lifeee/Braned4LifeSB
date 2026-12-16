<script lang="ts">
  // Public studies: the studies people chose to list (worker/public.ts). Search,
  // newest or most followed, and open one to read it before following it.
  import { t } from './i18n/index.svelte';
  import type { Book } from './data';
  import { calm } from './motion';
  import { listPublic, markPublic, type Listed } from './shares';

  let { books, onopen }: { books: Book[]; onopen: (id: string) => void } = $props();

  const still = calm();
  let q = $state('');
  let sort: 'new' | 'popular' = $state('new');
  let items: Listed[] = $state([]);
  let more = $state(false);
  let loading = $state(true);
  let problem = $state('');
  let reported: Record<string, boolean> = $state({});
  let asked = 0;

  const nameOf = (code: string) => books.find((b) => b.code === code)?.name ?? code;

  async function load(append = false) {
    const ask = ++asked;
    loading = true;
    problem = '';
    try {
      const got = await listPublic(q, sort, append ? items.length : 0);
      if (ask !== asked) return;
      items = append ? [...items, ...got.studies] : got.studies;
      more = got.more;
    } catch (e) {
      if (ask === asked) problem = e instanceof Error ? t(e.message) : t('Could not open the gallery. Check the connection and try again.');
    } finally {
      if (ask === asked) loading = false;
    }
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  $effect(() => {
    void sort;
    void q;
    clearTimeout(timer);
    timer = setTimeout(() => load(), q ? 300 : 0);
    return () => clearTimeout(timer);
  });

  async function report(s: Listed) {
    if (!confirm(t('Report “{title}” as wrong or hurtful? Studies reported by several people are taken out.', { title: s.title }))) return;
    reported[s.id] = true;
    await markPublic(s.id, 'report');
  }
</script>

<div class="pg gallery" class:still>
  <header class="hero">
    <p class="kicker">{t('Public studies')}</p>
    <h1>{t('Paths laid by others')}</h1>
    <p class="lede">{t('Studies people everywhere have shared for anyone to walk. Open one to read it, then follow it step by step.')}</p>
    <input type="search" bind:value={q} placeholder={t('Search by title, book or theme')} aria-label={t('Search public studies')} maxlength="80" />
    <div class="sorts" role="radiogroup" aria-label={t('Order')}>
      <button role="radio" aria-checked={sort === 'new'} class:on={sort === 'new'} onclick={() => (sort = 'new')}>{t('Newest')}</button>
      <button role="radio" aria-checked={sort === 'popular'} class:on={sort === 'popular'} onclick={() => (sort = 'popular')}>{t('Most followed')}</button>
    </div>
  </header>

  {#if problem}<p class="problem" role="alert">{problem}</p>{/if}
  <ul class="cards" aria-busy={loading}>
    {#each items as s, i (s.id)}
      <li style="--i:{Math.min(i, 8)}">
        <button class="open" onclick={() => onopen(s.id)}>
          <span class="steps">{t('{n} steps', { n: s.steps })}</span>
          <strong>{s.title}</strong>
          {#if s.intro}<span class="intro">{s.intro}</span>{/if}
          <span class="books">{#each s.books.split(' ').filter(Boolean).slice(0, 5) as code}<em>{nameOf(code)}</em>{/each}</span>
          <span class="follows">{s.follows === 1 ? t('1 follower') : t('{n} followers', { n: s.follows })}</span>
        </button>
        <button class="report" disabled={reported[s.id]} onclick={() => report(s)}>{reported[s.id] ? t('Reported') : t('Report')}</button>
      </li>
    {/each}
  </ul>
  <p class="quiet" aria-live="polite">
    {#if loading}{t('Loading…')}{:else if !items.length && !problem}{q.trim() ? t('No public study matches that yet.') : t('No one has listed a study yet. Make one in Your studies and list it to be the first.')}{/if}
  </p>
  {#if more && !loading}<button class="more" onclick={() => load(true)}>{t('Show more')}</button>{/if}
</div>

<style>
  .gallery { max-width: 760px; margin: 0 auto; padding: 8px 16px 120px; }
  .hero {
    position: relative;
    margin: 8px 0 24px;
    padding: 34px 22px 22px;
    border-radius: 28px;
    overflow: hidden;
    background:
      radial-gradient(70% 60% at 10% 0%, color-mix(in srgb, var(--accent) 40%, transparent), transparent 70%),
      radial-gradient(60% 50% at 100% 100%, color-mix(in srgb, var(--accent) 18%, transparent), transparent 70%),
      linear-gradient(170deg, color-mix(in srgb, var(--surface) 80%, #000), var(--base));
    border: 1px solid color-mix(in srgb, var(--accent) 35%, transparent);
    animation: unveil 700ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }
  .hero::before {
    /* A path of lamps across the top. */
    content: '';
    position: absolute;
    inset: 14px 22px auto;
    height: 6px;
    background: radial-gradient(circle, var(--accent) 0 2px, transparent 3px) 0 0 / 26px 6px repeat-x;
    opacity: 0.55;
    mask: linear-gradient(90deg, transparent, #000 30%, #000 70%, transparent);
  }
  @keyframes unveil { from { opacity: 0; transform: translateY(18px); clip-path: inset(0 0 30% 0 round 28px); } to { opacity: 1; transform: none; clip-path: inset(0 0 0 0 round 28px); } }
  @keyframes rise { from { opacity: 0; transform: translateY(14px) scale(0.98); } to { opacity: 1; transform: none; } }
  .still .hero, .still .cards li { animation: none; }
  .kicker { margin: 0; font-size: 0.74rem; letter-spacing: 0.18em; text-transform: uppercase; color: var(--accent); }
  h1 { margin: 6px 0 10px; font-family: var(--heading-font, Spectral, serif); font-size: clamp(2.2rem, 9vw, 3.2rem); line-height: 1; }
  .lede { margin: 0 0 18px; color: var(--muted); max-width: 34em; line-height: 1.5; }
  input[type='search'] { inline-size: 100%; min-height: 48px; padding: 0 16px; border-radius: 999px; border: 1px solid var(--line); background: color-mix(in srgb, var(--base) 70%, transparent); color: var(--text); font: inherit; }
  input[type='search']:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .sorts { display: flex; gap: 8px; margin-top: 12px; }
  .sorts button { min-height: 44px; padding: 0 16px; border-radius: 999px; border: 1px solid var(--line); background: transparent; color: var(--muted); font: inherit; cursor: pointer; transition: background 0.2s, color 0.2s, border-color 0.2s; }
  .sorts button.on { background: var(--accent); border-color: var(--accent); color: var(--base); font-weight: 700; }
  .cards { list-style: none; margin: 0; padding: 0; display: grid; gap: 14px; }
  .cards li { position: relative; animation: rise 520ms cubic-bezier(0.22, 1, 0.36, 1) both; animation-delay: calc(var(--i) * 55ms); }
  .open {
    display: grid; gap: 8px; inline-size: 100%; text-align: start; padding: 20px 18px 16px; border-radius: 20px; cursor: pointer; color: inherit; font: inherit;
    border: 1px solid var(--line);
    background: linear-gradient(160deg, color-mix(in srgb, var(--surface) 92%, var(--accent)), var(--surface));
    transition: transform 0.18s cubic-bezier(0.2, 0.8, 0.2, 1), border-color 0.2s;
  }
  .open:active { transform: scale(0.98); }
  @media (hover: hover) { .open:hover { border-color: color-mix(in srgb, var(--accent) 60%, transparent); } }
  .steps { font-size: 0.72rem; letter-spacing: 0.16em; text-transform: uppercase; color: var(--accent); }
  .open strong { font-family: var(--heading-font, Spectral, serif); font-size: 1.4rem; line-height: 1.15; padding-inline-end: 64px; }
  .intro { color: var(--muted); line-height: 1.45; display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  .books { display: flex; flex-wrap: wrap; gap: 6px; }
  .books em { font-style: normal; font-size: 0.8rem; padding: 3px 10px; border-radius: 999px; border: 1px solid color-mix(in srgb, var(--accent) 35%, transparent); }
  .follows { font-size: 0.85rem; color: var(--muted); }
  .report { position: absolute; top: 6px; right: 6px; min-height: 44px; padding: 0 12px; border-radius: 999px; border: 0; background: transparent; color: var(--muted); font: inherit; font-size: 0.8rem; cursor: pointer; }
  .report:disabled { opacity: 0.6; cursor: default; }
  .quiet { color: var(--muted); text-align: center; margin: 18px 0; }
  .problem { color: var(--danger, #e57373); }
  .more { display: block; margin: 0 auto; min-height: 48px; padding: 0 24px; border-radius: 999px; border: 1px solid var(--accent); background: transparent; color: var(--accent); font: inherit; font-weight: 700; cursor: pointer; }
</style>
