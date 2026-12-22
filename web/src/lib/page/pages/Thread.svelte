<script lang="ts">
  // The thread puller: one theme drawn through the arcs of the whole Bible,
  // Genesis at the left and Revelation at the right, step by step.
  import { t } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import type { Place } from '../../settings.svelte';
  import { resolveRef } from '../../refs';
  import { placed } from '../../moments/say';
  import Words from '../../moments/Words.svelte';
  import { ask, newConversation, openSiege, siege } from '../../siege/siege.svelte';
  import { READING, taken } from '../page';
  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
  let which = $state(Math.max(0, READING.threads.findIndex((x) => x.title === taken('topic'))));
  let step = $state(0);
  let own = $state('');
  const thread = $derived(READING.threads[which]);
  // Where each chapter stands on the line, by chapters of the 66 books.
  const line = $derived.by(() => {
    const start = new Map<number, number>();
    let n = 0;
    for (const b of books) if (b.id <= 39 || (b.id >= 55 && b.id <= 81)) {
      start.set(b.id, n);
      n += b.chapters;
    }
    return { start, n };
  });
  const dots = $derived(thread.refs.map((r) => {
    const p = resolveRef(r, books);
    return p ? (((line.start.get(p.book) ?? 0) + p.chapter) / line.n) * 960 + 20 : 0;
  }));
  const arc = (a: number, b: number) => `M${a} 300 A${Math.abs(b - a) / 2} ${Math.min(270, Math.abs(b - a) / 2 + 26)} 0 0 1 ${b} 300`;
  function trace(topic: string) {
    if (!topic.trim()) return;
    newConversation();
    openSiege(null);
    void ask(READING.siege.thread.replace('{topic}', () => topic.trim()));
  }
</script>

<p class="intro">{t('Pull one thread and see where it runs, from the first garden to the last.')}</p>
<div class="chips">{#each READING.threads as x, i (x.title)}<button aria-pressed={i === which} lang="en" onclick={() => ((which = i), (step = 0))}>{x.title}</button>{/each}</div>
<div class="arcs" aria-hidden="true">
  <svg viewBox="0 0 1000 320">
    {#each { length: 40 } as _, i}<path class="faint" d={arc(20 + ((i * 137) % 900), 60 + ((i * 337) % 900))} />{/each}
    {#key which}{#each dots.slice(1) as x, i (i)}<path class="pulled" class:done={i < step} style="--i: {i}" pathLength="1" d={arc(dots[i], x)} />{/each}{/key}
    {#each dots as x, i (i)}<circle class:on={i === step} cx={x} cy="300" r={i === step ? 9 : 5} />{/each}
  </svg>
</div>
<section class="card">
  <p class="n">{t('{n} of {all}', { n: step + 1, all: thread.refs.length })}</p>
  {#key thread.refs[step]}<Words ref={thread.refs[step]} {books} {go} big />{/key}
  <div class="both">
    <button disabled={!step} onclick={() => step--}>{t('Back')}</button>
    <button class="main" disabled={step === thread.refs.length - 1} onclick={() => step++}>{t('Pull')}</button>
  </div>
</section>
<ol>{#each thread.refs as r, i (r)}<li><button aria-current={i === step} onclick={() => ((step = i), scrollTo({ top: 0, behavior: 'smooth' }))}>{placed(r, books)}</button></li>{/each}</ol>
{#if siege.on}
  <h2>{t('Any theme')}</h2>
  <form onsubmit={(e) => (e.preventDefault(), trace(own))}>
    <input class="search" bind:value={own} maxlength="120" placeholder={t('Salt, dreams, left-handed people…')} aria-label={t('Any theme')} />
    <button class="main" disabled={!own.trim() || siege.busy}>{t('Trace it')}</button>
  </form>
{/if}

<style>
  .arcs { margin: var(--space-4) calc(-1 * var(--space-4)) 0; border-radius: 20px; background: #0b1330; overflow: hidden; }
  svg { display: block; width: 100%; }
  path { fill: none; }
  .faint { stroke: rgb(114 174 255 / 0.13); stroke-width: 1; }
  .pulled { stroke: #e6bd62; stroke-width: 2.5; opacity: 0.35; stroke-dasharray: 1; animation: pull 700ms var(--ease-out) both; animation-delay: calc(var(--i) * 90ms); }
  .pulled.done { opacity: 1; stroke-width: 4; }
  @keyframes pull { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
  circle { fill: #e6bd62; }
  circle.on { fill: #fff; }
  .card { margin-top: 14px; padding: 16px 20px 20px; border: 1px solid color-mix(in srgb, var(--accent) 24%, var(--line)); border-radius: 20px; background: var(--surface); box-shadow: var(--elev-1); min-height: 260px; }
  .n { margin: 0; color: var(--muted); }
  .both, form { display: flex; gap: 10px; align-items: center; }
  .both button, form button { min-height: 52px; padding: 0 24px; border: 1px solid var(--line); border-radius: 26px; background: none; color: var(--text); font: 600 1rem var(--ui-font); cursor: pointer; }
  .both .main { flex: 1; }
  .both .main, form .main { border-color: var(--accent); background: var(--accent); color: var(--base); }
  button:disabled { opacity: 0.45; }
  ol { display: flex; flex-wrap: wrap; gap: 0 16px; margin: var(--space-4) 0 0; padding: 0; list-style: none; }
  ol button { min-height: 44px; padding: 0; border: 0; background: none; color: var(--muted); font: inherit; cursor: pointer; }
  ol button[aria-current='true'] { color: var(--accent); font-weight: 600; }
  @media (prefers-reduced-motion: reduce) { .pulled { animation: none; } }
</style>
