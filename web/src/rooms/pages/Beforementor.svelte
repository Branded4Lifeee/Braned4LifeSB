<script lang="ts">
  // Four short lessons before walking with someone.
  import { host, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import m from '../content/mentor.json';
  import Reading from '../parts/Reading.svelte';
  const s = keep<{ done: number[]; say: Record<number, string> }>('beforementor', { done: [], say: {} });
  let at = $state(Math.min(3, s.done.length));
  const l = $derived(m.before[at]);
  const US = host.country === 'US' || !host.country;
</script>

<div class="hero"><img src={host.art(38, true)} alt="" /><h2>{t('Before you walk with someone')}</h2><p>{t('Four lessons, about ten minutes each. They protect the person, and they protect you.')}</p></div>
<div class="tabs" role="group" aria-label={t('Lessons')}>{#each m.before as x, i (i)}<button class="btn" class:soft={at !== i} aria-pressed={at === i} aria-label={x.t} onclick={() => (at = i)}>{s.done.includes(i) ? '✓' : i + 1}</button>{/each}</div>
<article lang={tongue()}>
  <h2>{l.t}</h2>
  <Reading at={l.ref} />
  {#each l.x as p (p)}<p class="lead">{p}</p>{/each}
  <div class="card"><h3>{l.ask}</h3><textarea rows="3" value={s.say[at] ?? ''} oninput={(e) => (s.say = { ...s.say, [at]: e.currentTarget.value })} aria-label={l.ask} maxlength="1000"></textarea></div>
</article>
{#if at === 2}<a class="btn wide" href="tel:{US ? '988' : host.country === 'GB' ? '116123' : '112'}">{t('Call the crisis line now')}</a><button class="btn soft wide gap" onclick={() => host.visit('sober/calls')}>{t('Set up who to call')}</button>{/if}
<button class="btn wide gap" onclick={() => { if (!s.done.includes(at)) s.done = [...s.done, at]; if (at < 3) at++; scrollTo(0, 0); }}>{at < 3 ? t('Next lesson') : t('I am ready')}</button>
{#if s.done.length === 4}<p class="good" role="status">{t('All four done. Talk to your pastor before you begin, and then begin.')}</p><button class="btn wide" onclick={() => host.visit('parish/mentor')}>{t('Start the twelve weeks')}</button>{/if}

<style>
  .tabs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 16px 0; } .gap { margin-top: 10px; } .good { color: var(--accent); font-weight: 600; margin: 16px 0; }
</style>
