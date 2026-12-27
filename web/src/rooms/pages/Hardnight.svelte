<script lang="ts">
  // One hard question for a whole evening, step by step, large enough to pass round.
  import { onDestroy } from 'svelte';
  import { host, msg, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import type { Part } from '../siege';
  import { passage, ranged } from '../passage';
  import Helper from '../parts/Helper.svelte';
  const s = keep<{ q: string; title: string; parts: Part[] }>('hardnight', { q: '', title: '', parts: [] });
  const SOME = [msg('Why does God let children suffer?'), msg('Is there really a hell?'), msg('Can someone who killed a man be forgiven?'), msg('Why do some people get healed and others not?'), msg('What about people who never heard of Jesus?'), msg('Can I lose my salvation?')];
  let at = $state(-1), left = $state(0), timer: ReturnType<typeof setInterval> | undefined;
  const of = (k: string) => s.parts.filter((p) => p.k === k);
  interface Step { head: string; words: string; ref?: string; mins: number }
  const steps = $derived<Step[]>([...of('SAY').map((p) => ({ head: t('To begin'), words: p.t, mins: 5 })), { head: t('The rules of tonight'), words: t('Nobody has to talk. Nobody is laughed at. We tell each side the way its own people would. We do not have to finish it.'), mins: 2 }, ...of('READ').map((p) => ({ head: t('Read it together'), words: p.t, ref: p.refs[0], mins: 8 })), ...of('SIDE').map((p, i) => ({ head: t('One side, number {n}', { n: i + 1 }), words: p.t, ref: p.refs[0], mins: 7 })), ...of('ASK').map((p) => ({ head: t('Ask the room'), words: p.t, mins: 8 })), ...of('END').map((p) => ({ head: t('To close'), words: p.t, mins: 5 }))]);
  const step = $derived(steps[at]);
  function go(i: number) { at = i; left = (steps[i]?.mins ?? 0) * 60; clearInterval(timer); if (i >= 0) timer = setInterval(() => (left = Math.max(0, left - 1)), 1000); host.awake(i >= 0); }
  onDestroy(() => { clearInterval(timer); host.awake(false); });
</script>

<div class="hero"><img src={host.art(37, true)} alt="" /><h2>{t('One hard question, one evening')}</h2><p>{t('Each side gets heard, fairly. Nobody has to win.')}</p></div>
<Helper which="hard" file="hard-question" title={s.title} full names={[['SAY', t('To begin')], ['CARE', t('Look after')], ['READ', t('Read it together')], ['SIDE', t('Each side')], ['ASK', t('Ask the room')], ['END', t('To close')]]} lead={['SAY']} ok={s.q.trim().length > 8} ask={() => { s.title = s.q.trim(); return { text: s.q }; }} label={t('Plan the evening')} wait={t('Hearing each side…')} kept={s.parts} keepIt={(p) => (s.parts = p)}>
  <label>{t('The question')}<textarea rows="2" bind:value={s.q} maxlength="300"></textarea></label>
  <div class="seg" role="group" aria-label={t('Some to start with')}>{#each SOME as q (q)}<button aria-pressed={s.q === t(q)} onclick={() => (s.q = t(q))}>{t(q)}</button>{/each}</div>
  {#snippet more(_)}<button class="btn wide lead-it" onclick={() => go(0)}>{t('Lead the evening, about {n} minutes', { n: steps.reduce((a, b) => a + b.mins, 0) })}</button>{/snippet}
</Helper>

{#if step}
  <div class="full night" role="dialog" aria-modal="true" aria-label={s.title}><button class="shut" aria-label={t('Close')} onclick={() => go(-1)}>✕</button>
    <div class="top"><span>{at + 1} / {steps.length}</span><span class:low={!left}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span></div>
    <div class="mid"><small>{step.head}</small><p>{step.words}</p>{#if step.ref}<blockquote lang={tongue()}>{#await passage(step.ref, 8) then w}{w}{/await}<cite>{ranged(step.ref)}</cite></blockquote>{/if}</div>
    <div class="keys"><button class="btn soft" disabled={!at} onclick={() => go(at - 1)}>{t('Back')}</button><button class="btn" onclick={() => go(at + 1 < steps.length ? at + 1 : -1)}>{at + 1 < steps.length ? t('Next') : t('Amen')}</button></div></div>
{/if}

<style>
  :global(.lead-it) { margin: 16px 0 10px; } .night { grid-template-rows: auto 1fr auto; padding: max(18px, env(safe-area-inset-top)) 24px max(26px, env(safe-area-inset-bottom)); background: radial-gradient(90% 50% at 50% 0%, #4a2a10, #0b0705 70%); } .top { display: flex; gap: 22px; padding-inline-end: 60px; min-height: 48px; align-items: center; color: #cbb27f; font: 600 1.1rem var(--ui-font); font-variant-numeric: tabular-nums; } .low { color: #ff9a70; } .mid { align-self: center; } .mid small { color: #e2b35c; font: 600 1.1rem var(--ui-font); } .mid p { margin: 10px 0 0; font: 600 clamp(1.7rem, 7.4vw, 3.6rem)/1.24 var(--reading-font); text-wrap: pretty; } blockquote { margin: 22px 0 0; font: 500 clamp(1.15rem, 4.8vw, 1.9rem)/1.45 var(--reading-font); color: #dccaa6; } cite { display: block; margin-top: 8px; color: #e2b35c; font: 600 1rem var(--ui-font); } .keys { display: grid; grid-template-columns: 1fr 2fr; gap: 12px; }
</style>
