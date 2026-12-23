<script lang="ts">
  // Weigh it in Scripture: a hard question, with two views side by side, the
  // passages each rests on, and then what they share and what the Bible says
  // plainly. Nobody votes: the owner had the jury and the verdict taken out.
  import './studio.css';
  import { t } from '../../i18n/index.svelte';
  import { msg } from '../../i18n/msg';
  import type { Book } from '../../data';
  import UrgentHelp from '../../UrgentHelp.svelte';
  import Brain from '../Brain.svelte';
  import Verse from '../Verse.svelte';
  import { failedText, views, make, ring, StudioError, type Confessed, type Trial } from './studio.svelte';

  let { byCode, nameOf, open, country, back, talkOver, argue }: { byCode: Map<string, Book>; nameOf: (ref: string) => string; open: (ref: string) => void; country: string | null; back: () => void; argue: () => void; talkOver: (question: string) => void } = $props();

  const IDEAS = [msg('If God is good, why is there suffering?'), msg('Can a saved person ever be lost?'), msg('Do we choose God, or does God choose us?'), msg('Should Christians ever go to war?'), msg('Does God still do miracles today?')];

  let top: HTMLElement | undefined = $state();

  const PARTS = $derived(views.found ? [views.found.sides[0].name, views.found.sides[1].name, t('What they share')] : []);

  async function begin() {
    if (views.question.trim().length < 4 || views.busy) return;
    views.busy = true;
    views.problem = '';
    views.crisis = false;
    try {
      const r = await make<Trial | Confessed | { refused: string }>('trial', { question: views.question });
      if ('refused' in r) views.problem = r.refused;
      else if ('core' in r) views.sure = r;
      else {
        views.found = r;
        views.part = 0;
      }
    } catch (e) {
      if (e instanceof StudioError && e.code === 'crisis') views.crisis = true;
      else views.problem = failedText(e);
    }
    views.busy = false;
  }
  function to(n: number) {
    views.part = n;
    top?.scrollTo({ top: 0 });
  }
</script>

<div class="studio" bind:this={top}>
  {#if views.busy}
    <div class="working"><Brain stage="searching" also={['reading', 'deciding']} size="large" /><h3>{t('Siege is gathering the passages')}</h3><p class="soft">{t('This takes up to a minute.')}</p></div>
  {:else if views.sure}
    <button class="backlink" onclick={() => (views.sure = null)}>‹ {t('Back')}</button>
    <h3>{views.sure.question || views.question}</h3>
    <section class="speech">
      <h4>{t('What Christians everywhere confess')}</h4>
      <p class="say">{views.sure.core}</p>
      {#each views.sure.evidence as e (e.ref)}
        <div class="exhibit">
          <p>{e.says}</p>
          <Verse ref={e.ref} name={nameOf(e.ref)} {byCode} quote open={() => open(e.ref)} />
        </div>
      {/each}
      {#if views.sure.stake}<h4>{t('Why it matters')}</h4><p>{views.sure.stake}</p>{/if}
    </section>
    <button class="main" onclick={() => { ring.topic = views.question; argue(); }}>{t('Practice answering it')}</button>
    <div class="pills"><button onclick={() => ((views.sure = null), (views.question = ''))}>{t('Another question')}</button></div>
  {:else if !views.found}
    <button class="backlink" onclick={back}>‹ {t('Back')}</button>
    <h3>{t('Weigh it in Scripture')}</h3>
    <p class="soft">{t('Bring a question Christians answer differently. Siege lays out both views with their verses, then what they share.')}</p>
    {#if views.crisis}<UrgentHelp {country} />{/if}
    {#if views.problem}<p class="bad" role="alert">{views.problem}</p>{/if}
    <form onsubmit={(e) => { e.preventDefault(); void begin(); }}>
      <textarea bind:value={views.question} rows="2" maxlength="300" placeholder={t('Your question')} aria-label={t('Your question')}></textarea>
      <button class="main" disabled={views.question.trim().length < 4}>{t('Show me both views')}</button>
    </form>
    <div class="pills">{#each IDEAS as x (x)}<button aria-pressed={views.question === t(x)} onclick={() => (views.question = t(x))}>{t(x)}</button>{/each}</div>
  {:else}
    <button class="backlink" onclick={() => (views.found = null)}>‹ {t('Back')}</button>
    <header class="bench">
      <h3>{views.found.question || views.question}</h3>
      <nav aria-label={t('Both views')}>{#each PARTS as a, i (i)}<button class="s{i}" aria-current={views.part === i ? 'step' : undefined} onclick={() => to(i)}>{a}</button>{/each}</nav>
    </header>

    {#if views.part < 2}
      {@const side = views.found.sides[views.part]}
      <section class="speech s{views.part}">
        <p class="say">{side.opening}</p>
        <h4>{t('Its passages')}</h4>
        {#each side.evidence as e (e.ref)}
          <div class="exhibit">
            <p>{e.says}</p>
            <Verse ref={e.ref} name={nameOf(e.ref)} {byCode} quote open={() => open(e.ref)} />
          </div>
        {/each}
        {#if side.cross}
          <div class="exhibit">
            <h4>{t('A hard question for this view')}</h4>
            <p class="say">{side.cross}</p>
            {#if side.answer}<p>{side.answer}</p>{/if}
          </div>
        {/if}
      </section>
      <button class="main" onclick={() => to(views.part + 1)}>{views.part === 0 ? t('See the other view') : t('What they share')}</button>
    {:else}
      <section class="shared">
        {#if views.found.common}<h4>{t('What both sides hold together')}</h4><p class="say">{views.found.common}</p>{/if}
        {#if views.found.plain}<h4>{t('What the Bible says plainly')}</h4><p class="say">{views.found.plain}</p>{/if}
        {#if views.found.stake}<h4>{t('Why it matters')}</h4><p>{views.found.stake}</p>{/if}
      </section>
      <button class="main" onclick={() => talkOver(t('I just read both views on this question: “{q}”. Help me think it through with Scripture.', { q: views.found!.question || views.question }))}>{t('Talk it over with Siege')}</button>
      <div class="pills"><button onclick={() => ((views.found = null), (views.question = ''))}>{t('Another question')}</button></div>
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
  nav { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; width: 100%; }
  nav button:last-child { grid-column: 1 / -1; }
  nav button { min-height: 46px; padding: 6px 10px; border-radius: 14px; border: 1px solid var(--line); background: none; color: var(--muted); font: inherit; font-size: 0.9rem; line-height: 1.2; cursor: pointer; }
  nav button[aria-current] { border-color: var(--side, var(--accent)); color: var(--side, var(--accent)); background: color-mix(in srgb, var(--side, var(--accent)) 12%, transparent); font-weight: 700; }
  .speech:not(.s0, .s1) { --side: var(--accent); }
  .speech { display: grid; gap: var(--space-3); padding: var(--space-4); border-radius: 22px; background: linear-gradient(180deg, color-mix(in srgb, var(--side) 15%, transparent), color-mix(in srgb, var(--side) 3%, transparent)); }
  .speech h4 { color: var(--side); }
  .exhibit { display: grid; gap: 10px; padding-top: var(--space-3); border-top: 1px solid color-mix(in srgb, var(--side) 30%, transparent); }
  .exhibit :global(figure) { margin: 0; }
  .shared { display: grid; gap: var(--space-3); padding: var(--space-4); border-radius: 22px; border: 1px solid color-mix(in srgb, var(--accent) 40%, transparent); }
</style>
