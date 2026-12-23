<script lang="ts">
  // One small step a day: the day's page, and the days behind it. Nothing is
  // lost by missing one; the next step waits.
  import type { Snippet } from 'svelte';
  import { host, t, isoDay } from '../host';
  import { keep } from '../keep.svelte';
  import Ref from './Ref.svelte';
  export interface Step { t: string; ref: string; x: string; do: string }
  let { id, steps, art, start, end, before }: { id: string; steps: Step[]; art: number[]; start: string; end: string; before?: Snippet } = $props();
  const c = keep<{ begun: boolean; done: Record<number, string>; words: Record<number, string> }>(`course.${id}`, { begun: false, done: {}, words: {} });
  const next = $derived.by(() => { const i = steps.findIndex((_, n) => !c.done[n]); return i < 0 ? steps.length : i; });
  let picked = $state<number | null>(null);
  const i = $derived(picked ?? Math.min(next, steps.length - 1));
  const s = $derived(steps[i]);
  const count = $derived(Object.keys(c.done).length);
  const rested = $derived(next > 0 && c.done[next - 1] === isoDay() && picked === null && next < steps.length);
  function finish() {
    c.done[i] = isoDay();
    picked = i;
    scrollTo({ top: 0, behavior: host.calm ? 'auto' : 'smooth' });
  }
</script>

{#if !c.begun}
  <div class="hero" lang="en"><img src={host.art(art[0], true)} alt="" /><h2>{t(start)}</h2></div>
  {@render before?.()}
  <button class="btn wide" onclick={() => (c.begun = true)}>{t('Begin day 1')}</button>
{:else}
  <div class="bar"><i style="width:{(count / steps.length) * 100}%"></i></div>
  <p class="note">{t('{n} of {all} days', { n: count, all: steps.length })}</p>
  {#if count === steps.length && picked === null}
    <p class="lead">{t(end)}</p>
  {:else if rested}
    <p class="lead">{t('That is enough for today. Tomorrow’s step is ready when you are.')}</p>
  {/if}
  {#key i}
    <article lang="en">
      <div class="hero"><img src={host.art(art[i % art.length], true)} alt="" /><span class="eyebrow">{t('Day {n}', { n: i + 1 })}</span><h2>{s.t}</h2></div>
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
  <div class="days">
    {#each steps as step, n}<button class:done={c.done[n]} class:on={n === i} onclick={() => { picked = n; scrollTo(0, 0); }} aria-label={t('Day {n}', { n: n + 1 }) + `: ${step.t}`}>{n + 1}</button>{/each}
  </div>
{/if}

<style>
  article { display: grid; gap: 12px; margin-bottom: 14px; }
  .days { display: grid; grid-template-columns: repeat(auto-fill, minmax(46px, 1fr)); gap: 8px; }
  .days button { aspect-ratio: 1; border-radius: 14px; border: 1px solid var(--line); background: var(--surface); color: var(--muted); font: 600 0.95rem var(--ui-font); cursor: pointer; }
  .days .done { background: color-mix(in srgb, var(--accent) 24%, var(--surface)); color: var(--text); border-color: transparent; }
  .days .on { border-color: var(--accent); color: var(--accent); }
</style>
