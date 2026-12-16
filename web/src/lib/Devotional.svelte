<script lang="ts">
  import { t, lang } from './i18n/index.svelte';
  // Today's devotional, full page: the passage, a reflection, a prayer and two
  // questions, written for today by Siege, an AI trained on the Bible.
  import type { Book } from './data';
  import type { Place } from './settings.svelte';
  import Answer from './siege/Answer.svelte';
  import { parseToken } from './siege/answer';
  import { devotional, ODB, type Devotional } from './devotional';

  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
  let d = $state<Devotional | null>(null);
  let state_: 'loading' | 'ready' | 'none' = $state('loading');
  const byCode = $derived(new Map(books.map((b) => [b.code, b])));

  $effect(() => {
    const code = lang.code;
    state_ = 'loading';
    void devotional(code).then((got) => {
      d = got;
      state_ = got ? 'ready' : 'none';
    });
  });

  function nameOf(tok: string): string {
    const p = parseToken(tok);
    const b = p && byCode.get(p.code);
    if (!p || !b) return tok;
    const one = b.chapters === 1;
    const place = (c: number, v: number | null) => (v === null ? `${c}` : one ? `${v}` : `${c}:${v}`);
    let s = `${b.code === 'PSA' && p.c1 === p.c2 ? t('Psalm') : b.name} ${place(p.c1, p.v1)}`;
    if (p.c2 !== p.c1) s += `–${place(p.c2, p.v2)}`;
    else if (p.v2 !== null && p.v2 !== p.v1) s += `–${p.v2}`;
    return s;
  }
  function open(tok: string) {
    const p = parseToken(tok);
    const b = p && byCode.get(p.code);
    if (p && b) go(p.v1 ? { book: b.id, chapter: p.c1, verse: p.v1 } : { book: b.id, chapter: p.c1 });
  }
  const when = $derived(d ? new Date(`${d.day}T12:00:00`).toLocaleDateString(lang.code, { weekday: 'long', month: 'long', day: 'numeric' }) : '');
</script>

<div class="pg devo">
  <header>
    <div class="glow" aria-hidden="true"></div>
    <p class="kicker">{t('Today’s devotional')}{when ? ` · ${when}` : ''}</p>
    {#if d}
      <h1>{d.title || d.passage}</h1>
      <p class="passage">{d.passage}</p>
    {:else}
      <h1>{t('Today’s devotional')}</h1>
    {/if}
  </header>
  {#if state_ === 'loading'}
    <p class="quiet">{t('Opening…')}</p>
  {:else if d}
    <div class="body"><Answer text={d.text} {nameOf} {byCode} {open} /></div>
    {#if d.credits.length}<p class="credits">{d.credits.join(' · ')}</p>{/if}
    <p class="who">{t('Written for today by Siege, an AI trained on the Bible, from the day’s passage. Check it against the verses, and talk it over with your church.')}</p>
  {:else}
    <p class="quiet">{t('Today’s devotional is not ready yet. Check your connection, or come back a little later.')}</p>
  {/if}
  <a class="odb" href={ODB} target="_blank" rel="noopener noreferrer">
    <span><strong>{t('Also read Our Daily Bread')}</strong><small>{t('Their devotional, on their own website.')}</small></span>
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" /></svg>
  </a>
</div>

<style>
  .devo { max-width: 720px; margin: 0 auto; }
  header { position: relative; padding: var(--space-6) 0 var(--space-4); overflow: visible; }
  .glow { position: absolute; inset: -40px -60px auto -60px; height: 260px; background: radial-gradient(60% 70% at 20% 30%, rgba(255, 140, 50, 0.28), transparent 70%); pointer-events: none; z-index: -1; animation: breathe 7s ease-in-out infinite; }
  @keyframes breathe { 50% { opacity: 0.6; } }
  .kicker { margin: 0; font-family: var(--ui-font); font-size: 0.78rem; letter-spacing: 0.2em; text-transform: uppercase; color: var(--accent); }
  h1 { margin: var(--space-2) 0 var(--space-1); font-family: var(--heading-font, var(--reading-font)); font-size: clamp(2.3rem, 9vw, 3.6rem); line-height: 1.05; animation: up 700ms cubic-bezier(0.23, 1, 0.32, 1) both; }
  .passage { margin: 0; color: var(--muted); font-family: var(--ui-font); }
  .body { font-family: var(--reading-font); font-size: 1.15rem; line-height: 1.7; animation: up 700ms cubic-bezier(0.23, 1, 0.32, 1) 120ms both; }
  .body :global(h3) { font-family: var(--heading-font, var(--reading-font)); font-size: 1.4rem; font-weight: 500; color: var(--accent); margin: 1.4em 0 0.4em; }
  .credits, .who { color: var(--muted); font-size: 0.85rem; font-family: var(--ui-font); }
  .who { margin-top: var(--space-4); padding-top: var(--space-3); border-top: 1px solid color-mix(in srgb, var(--line) 60%, transparent); }
  .odb { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); margin: var(--space-5) 0 var(--space-6); padding: var(--space-3) var(--space-4); border-radius: 18px; border: 1px solid var(--line); color: var(--text); text-decoration: none; transition: border-color 160ms; }
  .odb:hover { border-color: var(--accent); }
  .odb span { display: grid; gap: 2px; }
  .odb small { color: var(--muted); }
  .odb svg { fill: none; stroke: var(--accent); stroke-width: 2; stroke-linecap: round; flex: none; }
  @keyframes up { from { opacity: 0; transform: translateY(16px); } }
  @media (prefers-reduced-motion: reduce) { h1, .body, .glow { animation: none; } }
</style>
