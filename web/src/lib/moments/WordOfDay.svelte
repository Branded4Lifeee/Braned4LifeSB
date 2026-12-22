<script lang="ts">
  // Word of the day: one Hebrew or Greek word, its sound, a picture of a
  // story that uses it (when there is one), and three verses.
  import { t } from '../i18n/index.svelte';
  import { allEngravings, occurrences, type Book, type Engraving } from '../data';
  import type { Place } from '../settings.svelte';
  import { at } from '../base';
  import { dayNumber } from '../kids';
  import { placeName } from '../refs';
  import { say, voiceFor } from '../speech';
  import { verseText } from '../data';
  import { MOMENTS } from './moments';

  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
  const today = dayNumber();
  let back = $state(0);
  const word = $derived(MOMENTS.words[(today - back) % MOMENTS.words.length]);
  const greek = $derived(word[0].startsWith('G'));
  type Found = { places: { book: number; chapter: number; verse: number; text: string }[]; art: Engraving | null; count: number };
  let found: Found | null = $state(null);

  $effect(() => {
    const strong = word[0];
    let gone = false;
    found = null;
    void Promise.all([occurrences(strong), allEngravings().catch(() => [] as Engraving[])]).then(async ([all, art]) => {
      // Three verses, from the start, the middle and the end of its uses.
      const picks = [...new Map([0.12, 0.5, 0.88].map((k) => all[Math.floor(all.length * k)]).filter(Boolean).map((p) => [`${p.book}.${p.chapter}.${p.verse}`, p])).values()];
      const places = await Promise.all(picks.map(async (p) => ({ ...p, text: await verseText(p.book, p.chapter, p.verse) })));
      const pictures = art.filter((a) => all.some((p) => p.book === a.book && p.chapter === a.chapter && p.verse >= a.from && p.verse <= a.to));
      if (!gone) found = { places, art: pictures[today % (pictures.length || 1)] ?? null, count: all.length };
    }, () => {});
    return () => (gone = true);
  });
  const voice = $derived(greek ? 'el' : 'he');
</script>

<div class="hero" style={found?.art ? `--art: url(${at(`data/${found.art.image}`)})` : ''}>
  <p class="word" class:greek lang={voice} dir={greek ? 'ltr' : 'rtl'}>{word[1]}</p>
  <p class="say">{word[2]}</p>
</div>
<div class="line">
  <strong lang="en">{word[3]}</strong>
  {#if voiceFor(voice)}<button class="link" onclick={() => say(word[1], voice, 0.7)}>{t('Hear it')}</button>{/if}
</div>
<p class="text" lang="en">{word[4]}</p>
{#if found}
  <p class="quiet">{t('Used in {n} verses.', { n: found.count })}{#if found.art}{' '}{t('Picture: {name}', { name: found.art.title })}{/if}</p>
  {#each found.places as p (`${p.book}.${p.chapter}.${p.verse}`)}
    <button class="verse" onclick={() => go(p)}><span lang="en">{p.text}</span><small>{placeName(p, books)}</small></button>
  {/each}
{/if}
<div class="chips">
  <button onclick={() => back++}>{t('The day before')}</button>
  {#if back}<button onclick={() => (back = 0)}>{t('Today')}</button>{/if}
</div>

<style>
  .hero { position: relative; display: grid; place-content: center; justify-items: center; min-height: 290px; margin: var(--space-3) 0 var(--space-4); padding: var(--space-5); overflow: hidden; border-radius: var(--radius-lg); background: linear-gradient(rgb(11 8 7 / 0.55), rgb(11 8 7 / 0.82)), var(--art, none) center 30% / cover #17100c; color: #f6eee2; box-shadow: var(--elev-2); text-align: center; }
  .word { margin: 0; font: clamp(3.4rem, 17vw, 6.4rem) / 1.25 'Noto Serif Hebrew', 'Spectral', serif; color: #f3d9a4; text-shadow: 0 0 44px rgb(217 116 42 / 0.75); }
  .greek { font-family: 'Spectral', Georgia, serif; font-size: clamp(2.6rem, 12vw, 5rem); }
  .say { margin: 0; font: italic 1.4rem var(--reading-font); }
  .line { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); }
  .line strong { font: 500 1.4rem var(--reading-font); }
  .line .link { min-height: 44px; }
  .verse { display: grid; gap: 4px; width: 100%; margin-bottom: 10px; padding: var(--space-4); border-radius: 18px; border: 1px solid color-mix(in srgb, var(--accent) 14%, var(--line)); background: var(--surface); color: var(--text); font: 1.05rem / 1.55 var(--reading-font); text-align: left; cursor: pointer; }
  .verse small { color: var(--accent); font: 600 0.88rem var(--ui-font); }
</style>
