<script lang="ts">
  // The acrostic reveal: the alphabet hidden in the Hebrew of a poem, lit a
  // letter at a time.
  import { t } from '../i18n/index.svelte';
  import type { Book, Verse } from '../data';
  import type { Place } from '../settings.svelte';
  import { resolveRef } from '../refs';
  import { placed } from './say';
  import { MOMENTS, versesOf } from './moments';

  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
  const HEBREW = 'אבגדהוזחטיכלמנסעפצקרשת';
  let n = $state(1);
  const poem = $derived(MOMENTS.acrostics[n]);
  const place = $derived(resolveRef(poem.ref, books));
  let verses: Verse[] = $state([]);
  let lit = $state(false);

  $effect(() => {
    const p = place;
    let gone = false;
    lit = false;
    verses = [];
    if (p) versesOf(p).then((v) => !gone && (verses = v), () => {});
    return () => (gone = true);
  });
  /** Verses under each letter, in the poem's order. */
  const groups = $derived.by(() => {
    const out: { letter: string; from: number; to: number }[] = [];
    for (const [v, letter] of poem.letters) {
      const last = out[out.length - 1];
      if (last?.letter === letter) last.to = v;
      else out.push({ letter, from: v, to: v });
    }
    return out;
  });
  const text = (v: number) => verses.find((x) => parseInt(x.label, 10) === v)?.english ?? '';
</script>

<div class="chips">
  {#each MOMENTS.acrostics as a, i (a.ref)}<button aria-pressed={n === i} onclick={() => (n = i)}>{placed(a.ref, books)}</button>{/each}
</div>
<p class="intro" lang="en">{poem.about}</p>
{#if !lit}<button class="light" onclick={() => (lit = true)}>{t('Light the letters')}</button>{/if}
<ol class:lit>
  {#each groups as g, i (`${n}.${g.from}`)}
    <li style="--i: {Math.min(i, 24)}">
      <span class="letter" lang="he" aria-hidden="true">{g.letter}</span>
      <button onclick={() => place && go({ ...place, verse: g.from })}>
        <small>{MOMENTS.letterNames[HEBREW.indexOf(g.letter)]} · {g.from}{g.to > g.from ? `–${g.to}` : ''}</small>
        <span lang="en">{text(g.from)}</span>
      </button>
    </li>
  {/each}
</ol>

<style>
  .light { width: 100%; min-height: 54px; border: 0; border-radius: 999px; background: var(--accent); color: var(--base); font: inherit; font-weight: 600; cursor: pointer; }
  ol { list-style: none; margin: var(--space-4) 0; padding: 0; display: grid; gap: 4px; }
  li { display: grid; grid-template-columns: 76px 1fr; align-items: center; content-visibility: auto; contain-intrinsic-size: auto 90px; }
  .letter { font: 3.2rem / 1.3 'Noto Serif Hebrew', serif; text-align: center; color: var(--muted); opacity: 0.35; }
  .lit .letter { animation: light 900ms var(--ease-out) both; animation-delay: calc(var(--i) * 130ms); }
  @keyframes light {
    from { opacity: 0.35; transform: scale(0.85); color: var(--muted); }
    45% { opacity: 1; transform: scale(1.14); color: #fff0c9; }
    to { opacity: 1; transform: none; color: var(--accent); }
  }
  li button { display: grid; gap: 2px; min-height: 56px; padding: 10px 0; border: 0; background: none; color: var(--text); font: 1.02rem / 1.5 var(--reading-font); text-align: left; cursor: pointer; }
  small { color: var(--accent); font: 600 0.82rem var(--ui-font); }
  @media (prefers-reduced-motion: reduce) { .lit .letter { animation: none; opacity: 1; color: var(--accent); } }
</style>
