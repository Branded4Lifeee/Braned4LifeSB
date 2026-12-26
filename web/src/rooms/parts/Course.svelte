<script lang="ts">
  // One small step a day: the day's page, and the days behind it. Nothing is
  // lost by missing one; the next step waits.
  import type { Snippet } from 'svelte';
  import { host, isoDay, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import Ref from './Ref.svelte';
  export interface Step { t: string; ref: string; x: string; do: string }
  let { id, steps, art, start, end, before, first = 1 }: { id: string; steps: Step[]; art: number[]; start: string; end: string; before?: Snippet; /** The number of the first day. */ first?: number } = $props();
  const c = keep<{ begun: boolean; done: Record<number, string>; words: Record<number, string> }>(`course.${id}`, { begun: false, done: {}, words: {} });
  const next = $derived.by(() => { const i = steps.findIndex((_, n) => !c.done[n]); return i < 0 ? steps.length : i; });
  let picked = $state<number | null>(null);
  const i = $derived(picked ?? Math.min(next, steps.length - 1));
  const s = $derived(steps[i]);
  const count = $derived(Object.keys(c.done).length);
  const rested = $derived(next > 0 && c.done[next - 1] === isoDay() && picked === null && next < steps.length);
  /** Long paths show their days thirty at a time. */
  const SPAN = 30;
  let part = $state<number | null>(null);
  const here = $derived(steps.length > 60 ? (part ?? Math.floor(i / SPAN)) * SPAN : 0);
  const shown = $derived(steps.length > 60 ? steps.slice(here, here + SPAN) : steps);
  function finish() {
    c.done[i] = isoDay();
    picked = i;
    scrollTo({ top: 0, behavior: host.calm ? 'auto' : 'smooth' });
  }
</script>

{#if !c.begun}
  <div class="hero" lang={tongue()}><img src={host.art(art[0], true)} alt="" /><h2>{t(start)}</h2></div>
  {@render before?.()}
  <button class="btn wide go" onclick={() => (c.begun = true)}>{first === 1 ? t('Begin day 1') : t('Begin day {n}', { n: first })}</button>
{:else}
  <div class="bar"><i style="width:{(count / steps.length) * 100}%"></i></div>
  <p class="note">{t('{n} of {all} days', { n: count, all: steps.length })}</p>
  {#if count === steps.length && picked === null}
    <p class="lead">{t(end)}</p>
  {:else if rested}
    <p class="lead">{t('That is enough for today. Tomorrow’s step is ready when you are.')}</p>
  {/if}
  {#key i}
    <article lang={tongue()}>
      <div class="hero"><img src={host.art(art[i % art.length], true)} alt="" /><span class="eyebrow">{t('Day {n}', { n: i + first })}</span><h2>{s.t}</h2></div>
      <p class="lead">{s.x}</p>
      <div class="card"><Ref at={s.ref} big /></div>
      <div class="card do"><span class="eyebrow">{t('Do this')}</span><p>{s.do}</p>
        <textarea aria-label={t('Your notes for this day')} placeholder={t('Write here if it helps. It stays on this device.')} value={c.words[i] ?? ''} oninput={(e) => (c.words[i] = e.currentTarget.value)}></textarea>
      </div>
    </article>
  {/key}
  {#if c.done[i]}
    <p class="note">{t('Done')} ✓</p>
    {#if i + 1 < steps.length}<button class="btn soft wide" onclick={() => { picked = i + 1; scrollTo(0, 0); }}>{t('Look at the next day')}</button>{/if}
  {:else}
    <button class="btn wide" onclick={finish}>{t('I did this one')}</button>
  {/if}
  {@render before?.()}
  <h2>{t('Every day')}</h2>
  {#if steps.length > 60}<label>{t('Which days')}<select value={here / SPAN} onchange={(e) => (part = Number(e.currentTarget.value))}>{#each Array(Math.ceil(steps.length / SPAN)) as _, n}<option value={n}>{t('Days {a} to {b}', { a: n * SPAN + first, b: Math.min(steps.length, (n + 1) * SPAN) + first - 1 })}</option>{/each}</select></label>{/if}
  <div class="days">
    {#each shown as step, k}{@const n = here + k}<button class:done={c.done[n]} class:on={n === i} onclick={() => { picked = n; scrollTo(0, 0); }} aria-label={t('Day {n}', { n: n + first }) + `: ${step.t}`}>{n + first}</button>{/each}
  </div>
{/if}

<style>
  .go { margin-top: 12px; }
  article { display: grid; gap: 12px; margin-bottom: 14px; }
  .days { display: grid; grid-template-columns: repeat(auto-fill, minmax(46px, 1fr)); gap: 8px; }
  .days button { aspect-ratio: 1; border-radius: 14px; border: 1px solid var(--line); background: var(--surface); color: var(--muted); font: 600 0.95rem var(--ui-font); cursor: pointer; }
  .days .done { background: color-mix(in srgb, var(--accent) 24%, var(--surface)); color: var(--text); border-color: transparent; }
  .days .on { border-color: var(--accent); color: var(--accent); }
</style>
