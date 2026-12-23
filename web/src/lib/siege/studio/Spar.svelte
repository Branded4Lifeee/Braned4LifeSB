<script lang="ts">
  // Argue with me: Siege plays the skeptic so a person can practice giving an
  // answer, then scores them on Scripture and on kindness.
  import './studio.css';
  import { tick } from 'svelte';
  import { t } from '../../i18n/index.svelte';
  import { msg } from '../../i18n/msg';
  import type { Book } from '../../data';
  import UrgentHelp from '../../UrgentHelp.svelte';
  import Brain from '../Brain.svelte';
  import Verse from '../Verse.svelte';
  import { failedText, ring, make, StudioError, type Score } from './studio.svelte';

  let { byCode, nameOf, open, country, back }: { byCode: Map<string, Book>; nameOf: (ref: string) => string; open: (ref: string) => void; country: string | null; back: () => void } = $props();

  const MOST = 6;
  const IDEAS = [msg('The resurrection is just a legend'), msg('A loving God would not allow this much pain'), msg('The Bible has been changed too many times'), msg('All religions lead to the same place'), msg('Science has made God unnecessary'), msg('Christians are hypocrites')];
  const LEVELS = [['gentle', msg('A curious friend')], ['fair', msg('A fair skeptic')], ['tough', msg('A tough critic')]] as const;

  let list: HTMLElement | undefined = $state();
  const mine = $derived(ring.said.filter((s) => s.who === 'me').length);

  const down = async () => {
    await tick();
    list?.scrollTo({ top: list.scrollHeight, behavior: 'smooth' });
  };

  async function turn(end = false) {
    const last = end || mine >= MOST;
    ring.busy = last ? 'score' : 'turn';
    ring.problem = '';
    void down();
    try {
      // A score needs the person's words last; the skeptic's unanswered line is left out.
      const sent = last && ring.said.at(-1)?.who === 'siege' ? ring.said.slice(0, -1) : ring.said;
      const r = await make<{ text: string } | Score>('spar', { topic: ring.topic, level: ring.level, said: sent, end: last });
      if ('scripture' in r) ring.score = r;
      else ring.said.push({ who: 'siege', text: r.text });
    } catch (e) {
      if (e instanceof StudioError && e.code === 'crisis') ring.crisis = true;
      else ring.problem = failedText(e);
    }
    ring.busy = '';
    if (ring.score) list?.scrollTo({ top: 0 });
    else void down();
  }
  function begin() {
    if (ring.topic.trim().length < 4) return;
    ring.said = [];
    ring.score = null;
    ring.crisis = false;
    ring.started = true;
    void turn();
  }
  function reply() {
    if (!ring.draft.trim() || ring.busy) return;
    ring.said.push({ who: 'me', text: ring.draft.trim() });
    ring.draft = '';
    void turn();
  }
</script>

{#snippet dial(n: number, name: string)}
  <div class="dial" style:--n={n / 10} role="img" aria-label={t('{name}: {n} out of 10', { name, n })}>
    <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" /><circle class="fill" cx="60" cy="60" r="52" pathLength="1" /></svg>
    <b>{n}</b><span>{name}</span>
  </div>
{/snippet}

<div class="studio" bind:this={list}>
  {#if !ring.started}
    <button class="backlink" onclick={back}>‹ {t('Back')}</button>
    <h3>{t('Argue with me')}</h3>
    <p class="soft">{t('Siege plays the skeptic so you can practice your answer, then scores you on Scripture and kindness.')}</p>
    <div class="pills">{#each IDEAS as x (x)}<button aria-pressed={ring.topic === t(x)} onclick={() => (ring.topic = t(x))}>{t(x)}</button>{/each}</div>
    <input bind:value={ring.topic} maxlength="300" placeholder={t('Or write the challenge yourself')} aria-label={t('Or write the challenge yourself')} />
    <div class="levels" role="group" aria-label={t('Who you face')}>{#each LEVELS as [k, name] (k)}<button aria-pressed={ring.level === k} onclick={() => (ring.level = k)}>{t(name)}</button>{/each}</div>
    <button class="main" disabled={ring.topic.trim().length < 4} onclick={begin}>{t('Start')}</button>
  {:else if ring.score}
    <h3>{t('How you did')}</h3>
    <div class="dials">{@render dial(ring.score.scripture, t('Scripture'))}{@render dial(ring.score.kindness, t('Kindness'))}</div>
    {#if ring.score.scriptureWhy}<p>{ring.score.scriptureWhy}</p>{/if}
    {#if ring.score.kindnessWhy}<p>{ring.score.kindnessWhy}</p>{/if}
    {#if ring.score.best}<section class="note"><h4>{t('Your best moment')}</h4><p>{ring.score.best}</p></section>{/if}
    {#if ring.score.stronger}<section class="note strong"><h4>{t('A stronger answer for next time')}</h4><p class="say">{ring.score.stronger}</p></section>{/if}
    {#each ring.score.verses as v (v.ref)}<div><p>{v.why}</p><Verse ref={v.ref} name={nameOf(v.ref)} {byCode} quote open={() => open(v.ref)} /></div>{/each}
    <button class="main" onclick={begin}>{t('Try it again')}</button>
    <button class="side" onclick={() => ((ring.started = false), (ring.score = null))}>{t('Another challenge')}</button>
  {:else if ring.busy === 'score'}
    <div class="working"><Brain stage="checking" also={['reading']} size="large" /><h3>{t('Siege is scoring you')}</h3></div>
  {:else}
    <button class="backlink" onclick={() => (ring.started = false)}>‹ {t('Back')}</button>
    <p class="topic"><span>{t('Practice')}</span> {ring.topic}</p>
    {#each ring.said as s, i (i)}<p class={s.who === 'me' ? 'me' : 'them'}>{s.text}</p>{/each}
    {#if ring.busy}<p class="soft" role="status">{t('Thinking…')}</p>{/if}
    {#if ring.crisis}<UrgentHelp {country} />{/if}
    {#if ring.problem}<p class="bad" role="alert">{ring.problem} <button class="backlink" onclick={() => turn(ring.said.at(-1)?.who === 'siege')}>{t('Try again')}</button></p>{/if}
  {/if}
</div>
{#if ring.started && !ring.score && ring.busy !== 'score' && !ring.crisis}
  <form class="answer" onsubmit={(e) => { e.preventDefault(); reply(); }}>
    <textarea bind:value={ring.draft} rows="2" maxlength="1200" placeholder={t('Your answer')} aria-label={t('Your answer')} disabled={!!ring.busy || ring.said.at(-1)?.who !== 'siege'}></textarea>
    <div>
      <span>{t('Answer {n} of {all}', { n: Math.min(MOST, mine + 1), all: MOST })}</span>
      {#if mine}<button type="button" class="score" disabled={!!ring.busy} onclick={() => turn(true)}>{t('Score me now')}</button>{/if}
      <button class="go" disabled={!ring.draft.trim() || !!ring.busy}>{t('Answer')}</button>
    </div>
  </form>
{/if}

<style>
  .levels { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .levels button { min-height: 64px; padding: 8px; border-radius: 18px; border: 1px solid var(--line); background: none; color: var(--text); font: inherit; line-height: 1.25; cursor: pointer; }
  .levels button[aria-pressed='true'] { border-color: #e0705c; background: color-mix(in srgb, #e0705c 20%, transparent); font-weight: 700; }
  .topic { padding-bottom: var(--space-3); border-bottom: 1px solid var(--line); font-weight: 600; }
  .topic span { color: #e0705c; margin-right: 0.4em; }
  .me, .them { max-width: 88%; padding: 12px 16px; border-radius: 20px; white-space: pre-wrap; animation: in 320ms var(--ease-out) both; }
  .me { align-self: flex-end; border-bottom-right-radius: 5px; background: color-mix(in srgb, var(--accent) 24%, var(--surface)); }
  .them { align-self: flex-start; border-bottom-left-radius: 5px; background: color-mix(in srgb, #e0705c 20%, var(--surface)); font-family: var(--reading-font); font-size: 1.08rem; }
  @keyframes in { from { opacity: 0; transform: translateY(8px); } }
  .answer { display: grid; gap: 8px; padding: var(--space-3) var(--space-4); border-top: 1px solid var(--line); }
  .answer textarea { width: 100%; box-sizing: border-box; padding: 12px 16px; border-radius: 18px; border: 1px solid var(--line); background: var(--surface); color: var(--text); font: inherit; font-size: 16px; resize: none; }
  .answer div { display: flex; align-items: center; gap: 10px; }
  .answer span { flex: 1; color: var(--muted); font-size: 0.86rem; }
  .answer button { min-height: 46px; padding: 0 20px; border-radius: 999px; border: 1px solid var(--line); background: none; color: var(--text); font: inherit; cursor: pointer; }
  .answer .go { background: var(--accent); border-color: var(--accent); color: var(--base, #000); font-weight: 700; }
  .answer button:disabled { opacity: 0.45; }
  .dials { display: flex; justify-content: space-evenly; }
  .dial { position: relative; display: grid; justify-items: center; gap: 6px; width: 132px; }
  .dial svg { width: 100%; transform: rotate(-90deg); }
  .dial circle { fill: none; stroke: var(--line); stroke-width: 9; }
  .dial .fill { stroke: var(--accent); stroke-linecap: round; stroke-dasharray: var(--n) 1; animation: fill 1100ms var(--ease-out) both; }
  @keyframes fill { from { stroke-dasharray: 0 1; } }
  .dial b { position: absolute; top: 66px; transform: translateY(-50%); font: 500 3rem / 1 var(--reading-font); }
  .note { display: grid; gap: 6px; padding: var(--space-4); border-radius: 20px; background: color-mix(in srgb, var(--surface) 70%, transparent); }
  .note.strong { background: color-mix(in srgb, var(--accent) 14%, transparent); }
  .note h4 { color: var(--accent); }
  @media (prefers-reduced-motion: reduce) { .me, .them, .dial .fill { animation: none; } }
</style>
