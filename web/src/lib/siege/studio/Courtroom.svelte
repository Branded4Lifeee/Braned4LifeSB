<script lang="ts">
  // The courtroom: a hard question on trial. Siege argues both sides from
  // Scripture; the person is the jury. Evidence they find persuasive goes on
  // the scales, and the verdict is theirs.
  import './studio.css';
  import { t } from '../../i18n/index.svelte';
  import { msg } from '../../i18n/msg';
  import type { Book } from '../../data';
  import UrgentHelp from '../../UrgentHelp.svelte';
  import Brain from '../Brain.svelte';
  import Verse from '../Verse.svelte';
  import { failedText, court, lean, make, StudioError, type Trial } from './studio.svelte';

  let { byCode, nameOf, open, country, back, talkOver }: { byCode: Map<string, Book>; nameOf: (ref: string) => string; open: (ref: string) => void; country: string | null; back: () => void; talkOver: (question: string) => void } = $props();

  const IDEAS = [msg('If God is good, why is there suffering?'), msg('Can a saved person ever be lost?'), msg('Do we choose God, or does God choose us?'), msg('Should Christians ever go to war?'), msg('Does God still do miracles today?')];

  let top: HTMLElement | undefined = $state();

  const count = (s: 0 | 1) => Object.entries(court.weight).filter(([k, on]) => on && k.startsWith(`${s}.`)).length;
  const tilt = $derived(court.verdict === 0 ? -1 : court.verdict === 1 ? 1 : lean(count(0), count(1)));
  const ACTS = $derived(court.trial ? [court.trial.sides[0].name, court.trial.sides[1].name, t('Cross-examination'), t('Your verdict')] : []);

  async function begin() {
    if (court.question.trim().length < 4 || court.busy) return;
    court.busy = true;
    court.problem = '';
    court.crisis = false;
    try {
      const r = await make<Trial | { refused: string }>('trial', { question: court.question });
      if ('refused' in r) court.problem = r.refused;
      else {
        court.trial = r;
        court.act = 0;
        court.weight = {};
        court.verdict = null;
      }
    } catch (e) {
      if (e instanceof StudioError && e.code === 'crisis') court.crisis = true;
      else court.problem = failedText(e);
    }
    court.busy = false;
  }
  function to(n: number) {
    court.act = n;
    top?.scrollTo({ top: 0 });
  }
</script>

<div class="studio" bind:this={top}>
  {#if court.busy}
    <div class="working"><Brain stage="searching" also={['reading', 'deciding']} size="large" /><h3>{t('The court is gathering evidence')}</h3><p class="soft">{t('This takes up to a minute.')}</p></div>
  {:else if !court.trial}
    <button class="backlink" onclick={back}>‹ {t('Back')}</button>
    <h3>{t('Courtroom')}</h3>
    <p class="soft">{t('Put a hard question on trial. Siege argues both sides from Scripture, and you give the verdict.')}</p>
    {#if court.crisis}<UrgentHelp {country} />{/if}
    {#if court.problem}<p class="bad" role="alert">{court.problem}</p>{/if}
    <form onsubmit={(e) => { e.preventDefault(); void begin(); }}>
      <textarea bind:value={court.question} rows="2" maxlength="300" placeholder={t('Your question')} aria-label={t('Your question')}></textarea>
      <button class="main" disabled={court.question.trim().length < 4}>{t('Open the trial')}</button>
    </form>
    <div class="pills">{#each IDEAS as x (x)}<button aria-pressed={court.question === t(x)} onclick={() => (court.question = t(x))}>{t(x)}</button>{/each}</div>
  {:else}
    <button class="backlink" onclick={() => (court.trial = null)}>‹ {t('Back')}</button>
    <header class="bench">
      <svg class="scales" viewBox="0 0 200 104" role="img" aria-label={t('{a}: {n}. {b}: {m}.', { a: court.trial.sides[0].name, n: count(0), b: court.trial.sides[1].name, m: count(1) })}>
        <path class="post" d="M100 16v74M72 94h56" />
        <g class="beam" style:transform={`rotate(${tilt * 13}deg)`}>
          <path class="bar" d="M34 24h132" />
          {#each [0, 1] as s (s)}
            <g class="pan s{s}" style:transform={`translate(${s ? 166 : 34}px, 24px) rotate(${tilt * -13}deg)`}>
              <path d="M0 0L-22 38M0 0L22 38" /><path class="dish" d="M-26 38h52a26 15 0 0 1-52 0z" />
              {#each Array.from({ length: count(s as 0 | 1) }) as _, k (k)}<circle cx={(k % 3) * 13 - 13} cy={32 - Math.floor(k / 3) * 11} r="5" />{/each}
            </g>
          {/each}
        </g>
        <circle class="pin" cx="100" cy="22" r="5" />
      </svg>
      <h3>{court.trial.question || court.question}</h3>
      <nav aria-label={t('Parts of the trial')}>{#each ACTS as a, i (i)}<button class="s{i}" aria-current={court.act === i ? 'step' : undefined} onclick={() => to(i)}>{a}</button>{/each}</nav>
    </header>

    {#if court.act < 2}
      {@const side = court.trial.sides[court.act]}
      <section class="speech s{court.act}">
        <h4>{t('Opening statement')}</h4>
        <p class="say">{side.opening}</p>
        <h4>{t('Evidence')}</h4>
        {#each side.evidence as e, i (e.ref)}
          <div class="exhibit">
            <p>{e.says}</p>
            <Verse ref={e.ref} name={nameOf(e.ref)} {byCode} quote open={() => open(e.ref)} />
            <button class="weigh" aria-pressed={!!court.weight[`${court.act}.${i}`]} onclick={() => (court.weight[`${court.act}.${i}`] = !court.weight[`${court.act}.${i}`])}>{court.weight[`${court.act}.${i}`] ? t('On the scales') : t('This persuades me')}</button>
          </div>
        {/each}
      </section>
      <button class="main" onclick={() => to(court.act + 1)}>{court.act === 0 ? t('Hear the other side') : t('Go to cross-examination')}</button>
    {:else if court.act === 2}
      {#each court.trial.sides as side, s (s)}
        {#if side.cross}
          <section class="speech s{s}">
            <h4>{t('Asked of “{side}”', { side: side.name })}</h4>
            <p class="say">{side.cross}</p>
            {#if side.answer}<h4>{t('Its answer')}</h4><p>{side.answer}</p>{/if}
          </section>
        {/if}
      {/each}
      <button class="main" onclick={() => to(3)}>{t('Give your verdict')}</button>
    {:else if court.verdict === null}
      <h4>{t('Members of the jury, which case was stronger?')}</h4>
      <div class="votes">
        {#each court.trial.sides as side, s (s)}<button class="vote s{s}" onclick={() => (court.verdict = s as 0 | 1)}><strong>{side.name}</strong><span>{t('{n} on the scales', { n: count(s as 0 | 1) })}</span></button>{/each}
        <button class="vote out" onclick={() => (court.verdict = 'out')}><strong>{t('The jury is still out')}</strong></button>
      </div>
    {:else}
      <section class="ruling">
        <h4>{t('Your verdict')}</h4>
        <p class="stamp s{court.verdict}">{court.verdict === 'out' ? t('The jury is still out') : court.trial.sides[court.verdict].name}</p>
        {#if court.trial.common}<h4>{t('What both sides hold together')}</h4><p class="say">{court.trial.common}</p>{/if}
        {#if court.trial.stake}<h4>{t('Why it matters')}</h4><p>{court.trial.stake}</p>{/if}
      </section>
      <button class="main" onclick={() => talkOver(t('I just weighed this question: “{q}”. My verdict was “{v}”. What should I think about next?', { q: court.trial!.question || court.question, v: court.verdict === 'out' ? t('The jury is still out') : court.trial!.sides[court.verdict as 0 | 1].name }))}>{t('Talk it over with Siege')}</button>
      <div class="pills"><button onclick={() => (court.verdict = null)}>{t('Change my verdict')}</button><button onclick={() => ((court.trial = null), (court.question = ''))}>{t('Another trial')}</button></div>
    {/if}
  {/if}
</div>

<style>
  .studio { --a: #e5b04a; --b: #7fb8e6; }
  :global(html[style*='color-scheme: light']) .studio { --a: #8a5a00; --b: #1c5f99; }
  form { display: grid; gap: var(--space-3); }
  .s0 { --side: var(--a); }
  .s1 { --side: var(--b); }
  .bench { display: grid; justify-items: center; gap: var(--space-3); text-align: center; }
  .scales { width: min(260px, 74%); overflow: visible; }
  .scales path { fill: none; stroke: var(--muted); stroke-width: 2.5; stroke-linecap: round; }
  .beam { transform-origin: 100px 22px; transition: transform 700ms var(--ease-spring, ease-out); }
  .bar { stroke: var(--text) !important; }
  .pan { transition: transform 700ms var(--ease-spring, ease-out); }
  .pan path { stroke: var(--side); stroke-width: 1.6; }
  .pan .dish { fill: color-mix(in srgb, var(--side) 35%, transparent); }
  .pan circle { fill: var(--side); animation: drop 420ms var(--ease-out) both; }
  @keyframes drop { from { opacity: 0; translate: 0 -34px; } }
  .pin { fill: var(--accent); }
  nav { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; width: 100%; }
  nav button { min-height: 46px; padding: 6px 10px; border-radius: 14px; border: 1px solid var(--line); background: none; color: var(--muted); font: inherit; font-size: 0.9rem; line-height: 1.2; cursor: pointer; }
  nav button[aria-current] { border-color: var(--side, var(--accent)); color: var(--side, var(--accent)); background: color-mix(in srgb, var(--side, var(--accent)) 12%, transparent); font-weight: 700; }
  .speech { display: grid; gap: var(--space-3); padding: var(--space-4); border-radius: 22px; background: linear-gradient(180deg, color-mix(in srgb, var(--side) 15%, transparent), color-mix(in srgb, var(--side) 3%, transparent)); }
  .speech h4 { color: var(--side); }
  .exhibit { display: grid; gap: 10px; padding-top: var(--space-3); border-top: 1px solid color-mix(in srgb, var(--side) 30%, transparent); }
  .exhibit :global(figure) { margin: 0; }
  .weigh { justify-self: start; min-height: 44px; padding: 0 18px; border-radius: 999px; border: 1px solid var(--side); background: none; color: var(--side); font: inherit; font-weight: 600; cursor: pointer; transition: transform 160ms var(--ease-out); }
  .weigh:active { transform: scale(0.96); }
  .weigh[aria-pressed='true'] { background: var(--side); color: var(--base, #000); }
  .votes { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .vote { display: grid; gap: 6px; align-content: center; min-height: 128px; padding: 14px; border-radius: 22px; border: 1px solid var(--side, var(--line)); background: color-mix(in srgb, var(--side, var(--surface)) 16%, transparent); color: var(--text); font: inherit; cursor: pointer; transition: transform 160ms var(--ease-out); }
  .vote:active { transform: scale(0.97); }
  .vote strong { font: 500 1.25rem / 1.2 var(--reading-font); }
  .vote span { color: var(--muted); font-size: 0.88rem; }
  .vote.out { grid-column: 1 / -1; min-height: 60px; }
  .vote.out strong { font: inherit; }
  .ruling { display: grid; gap: var(--space-3); }
  .stamp { --side: var(--accent); padding: 18px; border-radius: 18px; border: 2px solid var(--side); color: var(--side); font: 500 1.7rem / 1.15 var(--reading-font) !important; text-align: center; animation: stamp 420ms var(--ease-out) both; }
  .stamp.s0 { --side: var(--a); }
  .stamp.s1 { --side: var(--b); }
  @keyframes stamp { from { opacity: 0; transform: scale(1.25); } }
  @media (prefers-reduced-motion: reduce) { .beam, .pan { transition: none; } .pan circle, .stamp { animation: none; } }
</style>
