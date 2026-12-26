<script lang="ts">
  // Posters and folded tracts to print at home and leave where people are.
  import { host, named, t, tongue, wordsOf } from '../host';
  import give from '../content/giveout.json';
  import Look from '../parts/Look.svelte';
  import Made from '../parts/Made.svelte';
  import { paper } from '../print/plain';
  import { folded, INKS, pictureFile, press, screen, sheetsPdf } from '../print/poster';
  let kind = $state<'poster' | 'tract'>('poster');
  let at = $state(0);
  let who = $state('');
  let ink = $state(INKS[0]);
  const list = $derived(kind === 'poster' ? give.posters : give.tracts);
  const size = paper();
  const NAMES = [() => t('Red'), () => t('Black'), () => t('Blue'), () => t('Green')];
  const site = host.site.replace(/\/StudyBible\/$/, '/');
  const plain = site.replace(/^https?:\/\//, '').replace(/\/$/, '');
  async function poster(k: number, dark = false) {
    const p = give.posters[at];
    const words = { big: p.big, line: p.x, verse: await wordsOf(p.ref), ref: named(p.ref), foot: who.trim() || plain, code: site, art: p.art, ink };
    return dark ? screen(1080, 1350, words) : press(size.w * k, size.h * k, words);
  }
  async function tract(k: number) {
    const p = give.tracts[at];
    return folded(size.w * k, size.h * k, { ...p, verse: await wordsOf(p.ref), ref: named(p.ref), prayHead: 'A prayer', code: site, back: [who.trim() || 'Free to keep, free to pass on', 'Scan the code for a free Bible to read or hear. No sign-up.', 'If you want to talk to someone:'] });
  }
  const draw = $derived.by(() => { void [at, kind, ink]; const [name] = [who]; return () => (void name, kind === 'poster' ? poster(1.4) : tract(1.4)); });
</script>

<p class="lead">{t('Print one and tape it up at work, at the laundry or by a coffee pot. They are free, and you may copy them as often as you like.')}</p>
<div class="two">{#each [['poster', t('Posters')], ['tract', t('Folded tracts')]] as [k, x] (k)}<button class="btn" class:soft={kind !== k} aria-pressed={kind === k} onclick={() => { kind = k as 'poster'; at = 0; }}>{x}</button>{/each}</div>
<Look {draw} label={list[at].big} />
<div class="reel" role="group" aria-label={kind === 'poster' ? t('Posters') : t('Folded tracts')}>{#each list as p, i (p.k)}<button aria-pressed={at === i} onclick={() => (at = i)}><img src={host.art(p.art)} alt="" loading="lazy" /><span lang={tongue()}>{p.big}</span></button>{/each}</div>
{#if kind === 'poster'}<div class="inks" role="group" aria-label={t('Color of the large words')}>{#each INKS as c, i (c)}<button style="--i:{c}" aria-pressed={ink === c} aria-label={NAMES[i]()} onclick={() => (ink = c)}></button>{/each}</div>{/if}
<label>{t('Your church or group, if you want it on there')}<input type="text" bind:value={who} maxlength="60" /></label>
{#if kind === 'poster'}
  <Made name="{list[at].k}.pdf" label={t('Make the poster')} make={async () => sheetsPdf([await poster(2.8)], size, list[at].big)} />
  <Made soft name="{list[at].k}.jpg" label={t('A picture to post instead')} make={async () => pictureFile(await poster(1, true))} />
{:else}
  <Made name="{list[at].k}.pdf" label={t('Make the tract')} make={async () => sheetsPdf([await tract(3)], size, list[at].big)} />
  <p class="note">{t('It is one sheet, printed on one side. Fold the top half behind, then fold it like a card with the large words in front.')}</p>
{/if}

<style>
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 14px 0; }
  .reel { display: flex; gap: 10px; overflow-x: auto; scroll-snap-type: x proximity; padding: 4px 2px 12px; }
  .reel button { position: relative; flex: 0 0 132px; height: 172px; padding: 0; border: 2px solid var(--line); border-radius: 16px; overflow: hidden; background: #0b0908; cursor: pointer; scroll-snap-align: start; transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1), border-color 160ms; }
  .reel button:active { transform: scale(0.98); } .reel [aria-pressed='true'] { border-color: var(--accent); }
  .reel img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; } .reel span { position: absolute; inset: auto 0 0; padding: 38px 10px 10px; background: linear-gradient(transparent, rgb(8 6 4 / 0.94) 60%); color: #fff; font: 600 0.95rem/1.15 var(--reading-font); text-align: left; }
  .inks { display: flex; gap: 12px; margin: 6px 0 12px; } .inks button { width: 48px; height: 48px; border-radius: 50%; border: 3px solid var(--surface); outline: 2px solid var(--line); background: var(--i); cursor: pointer; } .inks [aria-pressed='true'] { outline: 3px solid var(--accent); }
</style>
