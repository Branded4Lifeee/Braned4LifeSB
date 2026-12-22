<script lang="ts">
  // Translation time travel: one verse from its first language through six
  // hundred years of English.
  import { t } from '../../i18n/index.svelte';
  import { chapter as loadChapter, direction, translated, type Book, type Lang } from '../../data';
  import type { Place } from '../../settings.svelte';
  import { placeName, resolveRef } from '../../refs';
  import { placed } from '../../moments/say';
  import { OLD, oldVerse, READING, taken } from '../page';
  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
  let ref = $state(taken('verse') ?? READING.travel[0]);
  let typed = $state('');
  let wrong = $state(false);
  const place = $derived(resolveRef(ref, books));
  type Stop = { name: string; year: string; text: string; lang: string; dir: 'ltr' | 'rtl' };
  const stops = $derived.by(async (): Promise<Stop[]> => {
    const p = place;
    if (!p?.verse) return [];
    const book = books.find((b) => b.id === p.book)!;
    const v = (await loadChapter(p.book, p.chapter)).find((x) => parseInt(x.label, 10) === p.verse);
    const out: Stop[] = [];
    if (v?.original) out.push({ name: v.lang === 'el' ? t('In Greek') : v.lang === 'arc' ? t('In Aramaic') : t('In Hebrew'), year: book.date, text: v.original, lang: v.lang ?? 'he', dir: direction(v.lang as Lang) });
    for (const o of OLD) {
      const text = await oldVerse(o.code, p);
      if (text) out.push({ name: o.name, year: o.year, text, lang: 'en', dir: 'ltr' });
    }
    for (const [code, name, year] of [['kjv', 'King James Version', '1611'], ['asv', 'American Standard Version', '1901']]) {
      const text = (await translated(code, p.book, p.chapter).catch(() => new Map<number, string>())).get(p.verse);
      if (text) out.push({ name, year, text, lang: 'en', dir: 'ltr' });
    }
    if (v) out.push({ name: 'Berean Standard Bible', year: '2023', text: v.english, lang: 'en', dir: 'ltr' });
    return out;
  });
  function travel() {
    const p = resolveRef(typed, books);
    const code = p && books.find((b) => b.id === p.book)?.code;
    wrong = !p?.verse || !(p.book <= 39 || (p.book >= 55 && p.book <= 81));
    if (!wrong) ref = `${code} ${p!.chapter}:${p!.verse}`;
  }
</script>

<p class="intro">{t('Follow one verse from the language it was written in to the English of today.')}</p>
<form onsubmit={(e) => (e.preventDefault(), travel())}>
  <input class="search" bind:value={typed} placeholder={t('A verse, such as John 3:16')} aria-label={t('A verse, such as John 3:16')} />
  <button disabled={!typed.trim()}>{t('Go')}</button>
</form>
{#if wrong}<p role="alert">{t('Type one verse from the 66 books, such as Psalm 23:1.')}</p>{/if}
<div class="chips">{#each READING.travel as r (r)}<button aria-pressed={r === ref} onclick={() => (ref = r)}>{placed(r, books)}</button>{/each}</div>
{#if place}<h2><button class="link" onclick={() => go(place)}>{placeName(place, books)}</button></h2>{/if}
{#key ref}
  {#await stops then all}
    <ol>
      {#each all as s, i (s.name)}
        <li style="--i: {i}"><small>{s.year}</small><strong>{s.name}</strong><p lang={s.lang} dir={s.dir} class:old={i === 0}>{s.text}</p></li>
      {/each}
    </ol>
    <p class="quiet">{t('Tyndale finished only part of the Old Testament before he was killed for translating, and this copy has some of his books. So he is missing from many verses.')}</p>
  {/await}
{/key}

<style>
  form { display: flex; gap: 10px; align-items: center; }
  form button { min-height: 54px; padding: 0 22px; border: 0; border-radius: 27px; background: var(--accent); color: var(--base); font: 600 1rem var(--ui-font); cursor: pointer; }
  form button:disabled { opacity: 0.45; }
  ol { position: relative; margin: 0; padding: 0 0 0 28px; list-style: none; }
  ol::before { content: ''; position: absolute; left: 6px; top: 12px; bottom: 30px; width: 2px; background: linear-gradient(var(--accent), color-mix(in srgb, var(--accent) 15%, transparent)); }
  li { position: relative; padding-bottom: 26px; animation: arrive 620ms var(--ease-out) both; animation-delay: calc(var(--i) * 130ms); }
  li::before { content: ''; position: absolute; left: -28px; top: 5px; width: 14px; height: 14px; border-radius: 50%; background: var(--base); border: 2px solid var(--accent); box-sizing: border-box; }
  @keyframes arrive { from { opacity: 0; transform: translateY(18px); } }
  small { display: block; color: var(--accent); font-weight: 600; }
  strong { font: 500 1.05rem var(--ui-font); }
  li p { margin: 4px 0 0; font: 1.22rem / 1.55 var(--reading-font); }
  li p.old { font-size: 1.55rem; line-height: 1.8; }
  @media (prefers-reduced-motion: reduce) { li { animation: none; } }
</style>
