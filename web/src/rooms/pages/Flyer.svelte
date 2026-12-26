<script lang="ts">
  // Type the event once; get a poster, a picture to post and a slide.
  import { host, named, t, tongue, wordsOf } from '../host';
  import { keep } from '../keep.svelte';
  import give from '../content/giveout.json';
  import Look from '../parts/Look.svelte';
  import Made from '../parts/Made.svelte';
  import { paper } from '../print/plain';
  import { INKS, pictureFile, press, screen, sheetsPdf, type Words } from '../print/poster';
  const LIST = give.flyers;
  const s = keep('flyer', { k: 'cookout', big: '', line: '', when: '', where: '', who: '', ink: INKS[0] });
  let look = $state<'poster' | 'post' | 'slide'>('poster');
  let art = $state(0);
  const f = $derived(LIST.find((x) => x.k === s.k) ?? LIST[0]);
  const size = paper();
  const NAMES = [() => t('Red'), () => t('Black'), () => t('Blue'), () => t('Green')];
  const words = async (): Promise<Words> => ({ top: s.who.trim() || undefined, big: s.big.trim() || f.big, line: s.line.trim() || f.x, facts: [s.when.trim(), s.where.trim()].filter(Boolean), verse: await wordsOf(f.ref), ref: named(f.ref), art: art || f.art, ink: s.ink });
  const drawn = { poster: async (k: number) => press(size.w * k, size.h * k, await words()), post: async () => screen(1080, 1350, await words()), slide: async () => screen(1920, 1080, await words()) };
  let typed = $state(0);
  let wait: ReturnType<typeof setTimeout>;
  // Drawn again a moment after the last key.
  $effect(() => { void [s.big, s.line, s.when, s.where, s.who]; clearTimeout(wait); wait = setTimeout(() => typed++, 350); return () => clearTimeout(wait); });
  const draw = $derived.by(() => { void [typed, s.k, s.ink, art]; const l = look; return () => (l === 'poster' ? drawn.poster(1.4) : drawn[l]()); });
  const file = $derived((s.big.trim() || f.big).replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase());
  const MORE = [...new Set(LIST.map((x) => x.art))];
</script>

<div class="kinds" role="group" aria-label={t('What is it?')}>{#each LIST as x (x.k)}<button lang={tongue()} aria-pressed={s.k === x.k} onclick={() => { s.k = x.k; art = 0; }}>{x.big}</button>{/each}</div>
<label>{t('When')}<input type="text" bind:value={s.when} maxlength="50" placeholder="Saturday, June 6, 5 PM" /></label>
<label>{t('Where')}<input type="text" bind:value={s.where} maxlength="60" placeholder="12 Main Street, out back" /></label>
<label>{t('Who is putting it on')}<input type="text" bind:value={s.who} maxlength="50" /></label>
<Look {draw} wide={look === 'slide'} label={t('How it will look')} />
<div class="three" role="group" aria-label={t('How it will look')}>{#each [['poster', t('Poster')], ['post', t('Post')], ['slide', t('Slide')]] as [k, x] (k)}<button class="btn" class:soft={look !== k} aria-pressed={look === k} onclick={() => (look = k as 'post')}>{x}</button>{/each}</div>
{#if look === 'poster'}<Made name="{file}.pdf" label={t('Make the poster')} make={async () => sheetsPdf([await drawn.poster(2.8)], size, s.big || f.big)} />
{:else}<Made name="{file}-{look}.jpg" label={look === 'post' ? t('Make the picture to post') : t('Make the slide')} make={async () => pictureFile(await drawn[look as 'post']())} />{/if}
<details class="card"><summary>{t('Change the words, picture or color')}</summary>
  <label>{t('The large words')}<input type="text" bind:value={s.big} maxlength="48" placeholder={f.big} /></label>
  <label>{t('The line under them')}<input type="text" bind:value={s.line} maxlength="90" placeholder={f.x} /></label>
  <div class="arts" role="group" aria-label={t('Picture')}>{#each MORE as n (n)}<button aria-pressed={(art || f.art) === n} aria-label={t('Picture {n}', { n })} onclick={() => (art = n)}><img src={host.art(n)} alt="" loading="lazy" /></button>{/each}</div>
  <div class="inks" role="group" aria-label={t('Color of the large words')}>{#each INKS as c, i (c)}<button style="--i:{c}" aria-pressed={s.ink === c} aria-label={NAMES[i]()} onclick={() => (s.ink = c)}></button>{/each}</div>
</details>

<style>
  .kinds { display: flex; gap: 8px; overflow-x: auto; padding: 4px 2px 10px; } .kinds button { flex: none; min-height: 48px; padding: 0 18px; border-radius: 999px; border: 1.5px solid var(--line); background: var(--surface); color: var(--text); font: 600 1rem var(--ui-font); cursor: pointer; transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1); } .kinds button:active { transform: scale(0.98); }
  .kinds [aria-pressed='true'] { background: var(--accent); border-color: var(--accent); color: var(--on-accent, #1a0c04); }
  .three { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 12px; }
  summary { min-height: 48px; display: flex; align-items: center; font-weight: 600; cursor: pointer; } details { margin-top: 14px; }
  .arts { display: grid; grid-template-columns: repeat(auto-fill, minmax(72px, 1fr)); gap: 8px; margin: 12px 0; } .arts button { padding: 0; height: 92px; border: 3px solid transparent; border-radius: 12px; overflow: hidden; background: none; cursor: pointer; } .arts img { width: 100%; height: 100%; object-fit: cover; display: block; } .arts [aria-pressed='true'] { border-color: var(--accent); }
  .inks { display: flex; gap: 12px; margin: 12px 0; } .inks button { width: 48px; height: 48px; border-radius: 50%; border: 3px solid var(--surface); outline: 2px solid var(--line); background: var(--i); cursor: pointer; } .inks [aria-pressed='true'] { outline: 3px solid var(--accent); }
</style>
