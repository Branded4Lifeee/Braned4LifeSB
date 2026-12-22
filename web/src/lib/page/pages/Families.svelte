<script lang="ts">
  // A root grown into a tree: three letters at the foot, a word on each branch.
  import { t } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import type { Place } from '../../settings.svelte';
  import Words from '../../moments/Words.svelte';
  import { READING } from '../page';
  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
  let at = $state(0);
  let chosen = $state(0);
  const f = $derived(READING.families[at]);
  const hebrew = $derived(f.words[0][0][0] === 'H');
  // Branches leave the trunk left and right in turn, from the foot up.
  const spots = $derived(f.words.map((_, i) => ({ x: i % 2 ? 73 : 27, y: 78 - (i * 64) / Math.max(1, f.words.length - 1) })));
</script>

<p class="intro">{t('Hebrew grows words from three letters, and Greek from a stem. Pull one root and the whole family comes up.')}</p>
<div class="tree" style="--rows: {f.words.length}">
  <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <path class="trunk" d="M50 100 C49 70 51 50 50 10" vector-effect="non-scaling-stroke" />
    {#each spots as s, i (`${at}.${i}`)}<path class:on={i === chosen} style="--i: {i}" d="M50 {s.y + 9} C50 {s.y + 2} {s.x > 50 ? 60 : 40} {s.y} {s.x} {s.y}" vector-effect="non-scaling-stroke" />{/each}
  </svg>
  {#each f.words as [strong, word, letters], i (`${at}.${strong}`)}
    <button class="leaf" class:on={i === chosen} style="left: {spots[i].x}%; top: {spots[i].y}%; --i: {i}" onclick={() => (chosen = i)}><b lang={hebrew ? 'he' : 'el'}>{word}</b><span lang="en">{letters}</span></button>
  {/each}
  <div class="root"><b lang={hebrew ? 'he' : 'el'}>{f.written}</b><span lang="en">{f.means}</span></div>
</div>
<section class="card" aria-live="polite" lang="en">
  <strong>{f.words[chosen][2]}</strong><p>{f.words[chosen][3]}</p>
  {#key f.words[chosen][4]}<Words ref={f.words[chosen][4]} {books} {go} />{/key}
</section>
<h2>{t('Every family')}</h2>
<div class="chips">{#each READING.families as x, i (x.root)}<button aria-pressed={i === at} lang="en" onclick={() => ((at = i), (chosen = 0), scrollTo({ top: 0, behavior: 'smooth' }))}>{x.words[0][2]} · {x.words[0][3].split(',')[0]}</button>{/each}</div>

<style>
  .tree { position: relative; height: calc(150px + var(--rows) * 62px); margin: var(--space-3) 0; }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  path { fill: none; stroke: color-mix(in srgb, var(--accent) 55%, var(--line)); stroke-width: 2; stroke-linecap: round; animation: grow 700ms var(--ease-out) both; animation-delay: calc(180ms + var(--i, 0) * 90ms); }
  path.on { stroke: var(--accent); stroke-width: 3; }
  .trunk { stroke-width: 7; animation: none; opacity: 0.5; }
  @keyframes grow { from { opacity: 0; } }
  .leaf { position: absolute; translate: -50% -50%; display: grid; justify-items: center; min-width: 108px; padding: 8px 14px; border: 1px solid color-mix(in srgb, var(--accent) 34%, var(--line)); border-radius: 20px; background: var(--raised); color: var(--text); font: inherit; cursor: pointer; animation: leaf 500ms var(--ease-out) both; animation-delay: calc(380ms + var(--i) * 90ms); }
  @keyframes leaf { from { opacity: 0; transform: scale(0.6); } }
  .leaf.on { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 18%, var(--raised)); }
  .leaf b { font: 500 1.35rem / 1.4 var(--reading-font); }
  .leaf span { color: var(--muted); font-size: 0.84rem; }
  .root { position: absolute; bottom: 0; left: 50%; translate: -50% 0; display: grid; justify-items: center; width: 80%; text-align: center; }
  .root b { padding: 0 20px; background: var(--base); border-radius: 20px; color: var(--accent); font: 500 2.4rem / 1.4 var(--reading-font); }
  .root span { color: var(--muted); }
  .card { padding: 18px 20px 6px; border-radius: 20px; border: 1px solid color-mix(in srgb, var(--accent) 20%, var(--line)); background: var(--surface); box-shadow: var(--elev-1); }
  .card strong { font: 500 1.4rem var(--reading-font); color: var(--accent); }
  .card p { margin: 0; }
  @media (prefers-reduced-motion: reduce) { path, .leaf { animation: none; } }
  :global(html[data-calm]) :is(path, .leaf) { animation: none; }
</style>
