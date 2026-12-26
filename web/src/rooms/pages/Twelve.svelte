<script lang="ts">
  // Twelve verses for the fight, one a week, a small thing a day.
  import { daysTo, host, isoDay, named, placeOf, t, tongue } from '../host';
  import { FIGHTS, heart } from '../heart';
  import Ref from '../parts/Ref.svelte';
  const s = heart();
  const week = $derived(s.since ? Math.min(11, Math.max(0, Math.floor(daysTo(s.since, isoDay()) / 7))) : 0);
  let look = $state(-1);
  const on = $derived(look < 0 ? week : look);
  const f = $derived(FIGHTS[on]);
  const DAYS: [string, string][] = $derived([
    [t('Find out what each line means'), 'heart/meaning'],
    [t('Let the verse track go round for ten minutes'), 'heart/tracks'],
    [t('Record it in your own voice'), 'heart/myvoice'],
    [t('Do a road drill'), 'heart/drills'],
    [t('Work on the words you miss'), 'heart/slips'],
    [t('Say it to someone on a call'), 'heart/reciting'],
    [t('Say it when the fight comes. That is what it is for.'), ''],
  ]);
  const doneIn = (w: number) => DAYS.filter((_, d) => s.steps[`${w}.${d}`]).length;
  function begin() { s.since = isoDay(); s.at = FIGHTS[0].ref; void host.learn([placeOf(FIGHTS[0].ref)!]); }
  function tick(d: number) { const k = `${on}.${d}`; if (s.steps[k]) delete s.steps[k]; else { s.steps[k] = 1; void host.learn([placeOf(f.ref)!]); } }
  function go(d: number, to: string) { s.at = f.ref; if (!s.steps[`${on}.${d}`]) tick(d); host.visit(to); }
</script>

<div class="hero tall"><img src={host.art(f.art, true)} alt="" /><p class="wk">{s.since ? t('Week {n} of 12', { n: on + 1 }) : t('Twelve weeks')}</p><h2>{s.since ? t(f.name) : t('Have the words before you need them')}</h2><p>{s.since ? t(f.when) : t('Anger, fear, lust, pride, despair and seven more. One verse for each, one week at a time.')}</p></div>
{#if !s.since}
  <button class="btn wide" onclick={begin}>{t('Start with anger')}</button>
{:else}
  <Ref at={f.ref} big />
  <ol>{#each DAYS as [what, to], d (d)}
    <li class:did={s.steps[`${on}.${d}`]}><label class="tick"><input type="checkbox" checked={!!s.steps[`${on}.${d}`]} onchange={() => tick(d)} />{what}</label>{#if to}<button onclick={() => go(d, to)} aria-label={t('Open: {what}', { what })}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>{/if}</li>
  {/each}</ol>
{/if}
<h2>{t('The twelve')}</h2>
<div class="twelve">
  {#each FIGHTS as x, w (x.ref)}
    <button class:on={s.since && w === on} onclick={() => { if (!s.since) begin(); look = w; scrollTo({ top: 0, behavior: host.calm ? 'auto' : 'smooth' }); }}><img src={host.art(x.art, true)} alt="" loading="lazy" /><span><strong>{t(x.name)}</strong><b lang={tongue()}>{named(x.ref)}</b></span>{#if doneIn(w)}<em aria-label={t('{n} of {all}', { n: doneIn(w), all: 7 })}>{doneIn(w)}/7</em>{/if}</button>
  {/each}
</div>

<style>
  .tall { min-height: min(92vw, 480px); }
  .wk { margin: 0; color: #e8c37a !important; font: 600 1rem var(--ui-font) !important; }
  ol { list-style: none; margin: var(--space-4) 0; padding: 0; }
  li { display: flex; align-items: center; gap: 8px; border-bottom: 1px solid var(--line); }
  li label { flex: 1; padding: 10px 0; align-items: center; }
  li.did label { color: var(--muted); }
  li button { display: grid; place-items: center; width: 48px; height: 48px; border: 0; background: none; color: var(--accent); cursor: pointer; flex: none; }
  .twelve { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .twelve button { position: relative; min-height: 116px; padding: 0; border: 2px solid transparent; border-radius: 16px; overflow: hidden; background: #14100b; color: #f6ecd8; font: inherit; text-align: start; cursor: pointer; transition: transform 160ms var(--ease-out); }
  .twelve button:active { transform: scale(0.98); }
  .twelve .on { border-color: var(--accent); }
  .twelve img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0.55; }
  .twelve span { position: absolute; inset: auto 0 0; padding: 40px 12px 10px; background: linear-gradient(to top, rgb(6 5 4 / 0.95), transparent); }
  .twelve strong { display: block; font: 600 1.25rem/1.1 var(--reading-font); } .twelve b { font-weight: 500; font-size: 0.86rem; color: #ddcfb6; }
  .twelve em { position: absolute; top: 10px; inset-inline-end: 12px; font: 600 0.9rem var(--ui-font); color: #f0bf62; }
  @media (min-width: 720px) { .twelve { grid-template-columns: repeat(4, 1fr); } }
</style>
