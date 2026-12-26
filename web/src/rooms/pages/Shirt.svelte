<script lang="ts">
  // Any verse, set for a shirt: shown on cloth, and saved as a file any print
  // shop can use.
  import { host, named, refAt, t, tongue, typed } from '../host';
  import { keep } from '../keep.svelte';
  import give from '../content/wear.json';
  import Look from '../parts/Look.svelte';
  import Made from '../parts/Made.svelte';
  import Shelf from '../parts/Shelf.svelte';
  import { onCloth, printFile, wearable, type Wear } from '../print/poster';
  const s = keep('shirt', { at: 'Daniel 6:22', layout: 'both' as Wear['layout'], art: 52, cloth: 0, spot: 0, from: -1, to: -1 });
  const CLOTH: [string, () => string, boolean][] = [['#17150f', () => t('Black'), true], ['#4a1518', () => t('Oxblood'), true], ['#22352a', () => t('Forest'), true], ['#1f2c40', () => t('Navy'), true], ['#8d8a84', () => t('Gray'), false], ['#e6dcc6', () => t('Bone'), false]];
  const SPOTS = ['#d99a3c', '#c8402a', ''];
  const ARTS = [52, 64, 75, 59, 78, 88, 91, 92, 63, 44, 46, 58, 38, 31, 82, 84, 93, 57];
  let said = $state(s.at);
  let wrong = $state(false);
  let words = $state<string[]>([]);
  const place = $derived(typed(s.at));
  const dark = $derived(CLOTH[s.cloth][2]);
  const spot = $derived(SPOTS[s.spot] ? (dark ? SPOTS[s.spot] : ['#9a5b12', '#8c1f12'][s.spot]) : dark ? '#f6ebd6' : '#14110e');
  $effect(() => {
    const p = place;
    if (!p?.verse) return;
    void host.verses(p.book, p.chapter).then((all) => { words = all.filter((v) => v.n >= p.verse! && v.n <= (p.to ?? p.verse!)).map((v) => v.text).join(' ').split(/\s+/); if (s.from < 0 || s.to >= words.length) { s.from = 0; s.to = Math.min(words.length, 5) - 1; } });
  });
  function find(e: Event) { e.preventDefault(); const p = typed(said); wrong = !p?.verse; if (p?.verse) { s.from = -1; s.at = said; } }
  // The large words are always the Bible's own, one run of them.
  let half = $state(false);
  function tap(i: number) { if (!half || i < s.from) { s.from = s.to = i; half = true; } else { s.to = i; half = false; } }
  const large = $derived(words.slice(s.from, s.to + 1).join(' ').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}!?]+$/gu, ''));
  const name = $derived(place ? named(refAt(place)) + (place.to && place.to !== place.verse ? `-${place.to}` : '') : '');
  const art = (w: number) => wearable(w, Math.round(w * 1.2), { layout: s.layout, big: large, verse: words.join(' '), ref: name, art: s.art, light: dark, spot });
  const draw = $derived.by(() => { void [large, s.layout, s.art, s.cloth, s.spot, words.length]; const c = CLOTH[s.cloth][0]; return async () => onCloth(await art(560), c); });
</script>

<Shelf />
<form class="line" onsubmit={find}><label class="grow">{t('Any verse')}<input type="text" bind:value={said} maxlength="40" enterkeyhint="done" /></label><button class="btn">{t('Use it')}</button></form>
{#if wrong}<p class="warn" role="alert">{t('Write a book, a chapter and a verse, such as Daniel 6:22.')}</p>{/if}
{#if large}<Look {draw} label={t('{words} on cloth', { words: large })} />{/if}
<div class="three" role="group" aria-label={t('Layout')}>{#each [['both', t('Both')], ['words', t('Words')], ['picture', t('Picture')]] as [k, x] (k)}<button class="btn" class:soft={s.layout !== k} aria-pressed={s.layout === k} onclick={() => (s.layout = k as Wear['layout'])}>{x}</button>{/each}</div>
<div class="dots" role="group" aria-label={t('Shirt color')}>{#each CLOTH as [c, x], i (c)}<button style="--i:{c}" aria-pressed={s.cloth === i} aria-label={x()} onclick={() => (s.cloth = i)}></button>{/each}</div>
{#if s.layout !== 'picture'}
  <h2>{t('Which words are large?')}</h2>
  <p class="note">{half ? t('Now tap the last word.') : t('Tap the first word, then the last.')}</p>
  <div class="words" lang={tongue()}>{#each words as w, i (i)}<button aria-pressed={i >= s.from && i <= s.to} onclick={() => tap(i)}>{w}</button>{/each}</div>
{/if}
{#if s.layout !== 'words'}
  <h2>{t('Which picture?')}</h2>
  <div class="arts" role="group" aria-label={t('Which picture?')}>{#each ARTS as n (n)}<button aria-pressed={s.art === n} aria-label={give.find((x) => x.art === n)?.t ?? t('Picture {n}', { n })} onclick={() => (s.art = n)}><img src={host.art(n)} alt="" loading="lazy" /></button>{/each}</div>
{/if}
<h2>{t('The second color')}</h2>
<div class="dots" role="group" aria-label={t('The second color')}>{#each [['#d99a3c', t('Gold')], ['#c8402a', t('Red')], ['#f6ebd6', t('None')]] as [c, x], i (c)}<button style="--i:{c}" aria-pressed={s.spot === i} aria-label={x} onclick={() => (s.spot = i)}></button>{/each}</div>
<Made name="{name.replace(/[^\w]+/g, '-').toLowerCase()}-shirt.png" label={t('Save the file for a print shop')} make={async () => printFile(await art(3600))} />
<p class="note">{t('A clear picture, 12 by 14.4 inches at 300 dots an inch, in two inks. Any shirt printer can use it. It is free, for you or your group.')}</p>
<div class="line even"><button class="btn soft" onclick={() => host.visit('wear/crew')}>{t('Collect sizes for a group')}</button><button class="btn soft" onclick={() => host.visit('wear/story')}>{t('Put the story in the collar')}</button></div>

<style>
  .grow { flex: 1; } form { align-items: end; } .three { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .dots { display: flex; flex-wrap: wrap; gap: 12px; margin: 16px 0; } .dots button { width: 48px; height: 48px; border-radius: 50%; border: 3px solid var(--surface); outline: 2px solid var(--line); background: var(--i); cursor: pointer; } .dots [aria-pressed='true'] { outline: 3px solid var(--accent); }
  .words { display: flex; flex-wrap: wrap; gap: 6px; } .words button { min-height: 44px; padding: 0 10px; border: 0; border-radius: 10px; background: transparent; color: var(--text); font: 500 1.2rem var(--reading-font); cursor: pointer; } .words [aria-pressed='true'] { background: color-mix(in srgb, var(--accent) 26%, transparent); font-weight: 600; }
  .arts { display: grid; grid-template-columns: repeat(auto-fill, minmax(78px, 1fr)); gap: 8px; } .arts button { padding: 0; height: 100px; border: 3px solid transparent; border-radius: 14px; overflow: hidden; background: none; cursor: pointer; } .arts img { width: 100%; height: 100%; object-fit: cover; display: block; } .arts [aria-pressed='true'] { border-color: var(--accent); }
</style>
