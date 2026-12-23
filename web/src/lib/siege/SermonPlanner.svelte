<script lang="ts">
  import Support from '../Support.svelte';
  // Plan a sermon with Siege: a topic or passage, who it is for and how long;
  // Siege studies first, then drafts the plan, which can be saved to Sermon notes.
  import { t } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import { siege, sermonPlan, planSermon, AUDIENCE_NAMES, type SermonPlanAsk } from './siege.svelte';
  import { plainText } from './answer';
  import { saveSermon, newId } from '../sermons';
  import Answer from './Answer.svelte';
  import Brain from './Brain.svelte';
  import { stageOf } from './brain';

  let {
    nameOf,
    byCode,
    open,
    openAccount,
    openSermon,
    close,
  }: { nameOf: (ref: string) => string; byCode: Map<string, Book>; open: (ref: string) => void; openAccount: () => void; openSermon: (id: string) => void; close: () => void } = $props();

  let ask: SermonPlanAsk = $state({ topic: '', passage: siege.from?.name ?? '', audience: 'church', minutes: 25, rich: false, kind: 'sermon' });
  const group = $derived(ask.kind === 'group');
  let copied = $state(false);

  const title = $derived(/^##\s*(.+)$/m.exec(sermonPlan.text)?.[1]?.replace(/\*\*/g, '').trim() || ask.topic || ask.passage);

  async function save() {
    const id = newId();
    await saveSermon({ id, title, date: new Date().toISOString().slice(0, 10), text: plainText(sermonPlan.text, nameOf).replace(/^#{1,3}\s*/gm, ''), at: Date.now() });
    sermonPlan.saved = id;
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(plainText(sermonPlan.text, nameOf));
      copied = true;
      setTimeout(() => (copied = false), 1500);
    } catch {}
  }

  const errorText = $derived(
    sermonPlan.error === 'sign in'
      ? t('Sermon plans need an account, so they can be shared out fairly.')
      : sermonPlan.error === 'locked'
        ? t('Sermon plans and Go deeper are for supporters. Everyone can still ask Siege questions.')
      : sermonPlan.error === 'limit'
        ? t('That is all the sermon plans for today. Siege is back tomorrow.')
        : sermonPlan.error === 'resting'
          ? t('Siege is resting until tomorrow; everyone has used today’s free questions. The rest of the app works as usual.')
          : sermonPlan.error === 'offline'
            ? t('Siege needs a connection. Your saved answers still open, and the Bible works offline.')
            : sermonPlan.error === 'empty'
              ? t('Siege could not put an answer together. Try asking another way.')
              : sermonPlan.error
                ? t('Something went wrong. Try again in a moment.')
                : '',
  );
</script>

<div class="scroll">
  {#if !siege.unlocked}
    <h3>{t('Plan a sermon')}</h3>
    <p>{t('Siege studies the passage and drafts a full plan you can save to your sermon notes.')}</p>
    <p class="quiet">{t('Sermon plans and Go deeper are for supporters. Everyone can still ask Siege questions.')}</p>
    <Support compact />
    {#if !siege.signedIn}
      <p class="quiet">{t('Already a supporter? Sign in to use them.')}</p>
      <button class="go" onclick={() => { openAccount(); close(); }}>{t('Sign in')}</button>
    {/if}
  {:else if sermonPlan.text}
    <article class="answer"><Answer text={sermonPlan.text} {nameOf} {byCode} {open} /></article>
    {#if sermonPlan.credits.length}<p class="credits">{sermonPlan.credits.join(' · ')}</p>{/if}
    <div class="after">
      {#if sermonPlan.saved}
        <button onclick={() => { openSermon(sermonPlan.saved!); close(); }}>{t('Open in sermon notes')}</button>
      {:else}
        <button class="primary" onclick={save}>{t('Save to sermon notes')}</button>
      {/if}
      <button onclick={copy}>{copied ? t('Copied') : t('Copy')}</button>
      <button onclick={() => (sermonPlan.text = '')}>{t('Plan another')}</button>
    </div>
    <p class="quiet small">{t('A plan to pray over and make your own: check every verse and add your own stories.')}</p>
  {:else}
    <div class="kinds" role="radiogroup" aria-label={t('What to write')}>
      <button type="button" role="radio" aria-checked={!group} class:on={!group} onclick={() => { ask.kind = 'sermon'; ask.minutes = 25; ask.audience = 'church'; }}>
        <strong>{t('Sermon plan')}</strong><small>{t('For preaching')}</small>
      </button>
      <button type="button" role="radio" aria-checked={group} class:on={group} onclick={() => { ask.kind = 'group'; ask.minutes = 60; ask.audience = 'small group'; }}>
        <strong>{t('Small group guide')}</strong><small>{t('Questions to lead a group')}</small>
      </button>
      <i class="glide" class:right={group} aria-hidden="true"></i>
    </div>
    <form onsubmit={(e) => { e.preventDefault(); void planSermon(ask); }}>
      <label class="field">
        <span>{t('Topic')}</span>
        <input bind:value={ask.topic} maxlength="300" placeholder={t('For example: hope in suffering')} />
      </label>
      <label class="field">
        <span>{t('Main passage (optional)')}</span>
        <input bind:value={ask.passage} maxlength="60" placeholder={t('For example: Romans 8:18-30')} />
      </label>
      <label class="field">
        <span>{group ? t('Who is in the group') : t('Who will hear it')}</span>
        <select bind:value={ask.audience}>
          {#each AUDIENCE_NAMES as [k, name]}<option value={k}>{t(name)}</option>{/each}
        </select>
      </label>
      <label class="field">
        <span>{t('Length: {n} minutes', { n: ask.minutes })}</span>
        <input type="range" min={group ? 30 : 10} max={group ? 120 : 50} step="5" bind:value={ask.minutes} />
      </label>
      {#if siege.rich}
        <label class="check">
          <input type="checkbox" bind:checked={ask.rich} />
          <span>{t('Richer plan')}<small>{t('Studies longer and writes in more depth. Takes a few minutes.')}</small></span>
        </label>
      {/if}
      <button class="go" type="submit" disabled={sermonPlan.busy || (!ask.topic.trim() && !ask.passage.trim())}>{sermonPlan.busy ? t('Planning…') : group ? t('Write the group guide') : t('Plan the sermon')}</button>
    </form>
    {#if sermonPlan.busy}
      <Brain stage={stageOf(sermonPlan.status?.text)} also={sermonPlan.threads.map((x) => stageOf(x.text))} size="medium" />
      <p class="status"><i></i>{sermonPlan.status ? t(sermonPlan.status.text, sermonPlan.status.values) : t('Studying the passage. A full plan takes about a minute.')}</p>
    {/if}
    {#if siege.left}<p class="quiet small">{siege.left.unlimited ? t('No daily limit') : t('{n} sermon plans left today', { n: siege.left.sermons })}</p>{/if}
  {/if}
  {#if errorText}<p class="error" role="alert">{errorText}</p>{/if}
</div>

<style>
  .scroll { flex: 1; overflow-y: auto; padding: var(--space-4); display: flex; flex-direction: column; gap: var(--space-3); }
  h3 { margin: 0; font-family: var(--heading-font, var(--reading-font)); font-weight: 500; font-size: 1.3rem; }
  p { margin: 0; }
  form { display: grid; gap: var(--space-3); }
  .field { display: grid; gap: var(--space-1); }
  .field span { font-weight: 600; }
  input:not([type='range']), select { min-height: 44px; padding: 0 var(--space-3); border-radius: 10px; border: 1px solid var(--line); background: var(--surface); color: var(--text); font: inherit; font-size: 16px; }
  input[type='range'] { accent-color: var(--accent); min-height: 44px; }
  .check { display: flex; gap: var(--space-3); align-items: flex-start; cursor: pointer; }
  .check input { width: 22px; height: 22px; margin-top: 2px; accent-color: var(--accent); }
  .check span { display: grid; gap: 2px; font-weight: 600; }
  .check small { font-weight: 400; color: var(--muted); }
  .kinds { position: relative; display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px; border-radius: 18px; border: 1px solid var(--line); background: color-mix(in srgb, var(--surface) 70%, transparent); isolation: isolate; }
  .kinds button { display: grid; gap: 2px; padding: 10px 12px; min-height: 56px; border: 0; border-radius: 14px; background: none; color: var(--muted); font: inherit; text-align: left; cursor: pointer; transition: color 200ms; }
  .kinds button.on { color: var(--text); }
  .kinds strong { font-size: 0.95rem; }
  .kinds small { font-size: 0.78rem; color: var(--muted); }
  .glide { position: absolute; z-index: -1; top: 4px; bottom: 4px; left: 4px; width: calc(50% - 6px); border-radius: 14px; border: 1px solid color-mix(in srgb, var(--accent) 55%, transparent); background: color-mix(in srgb, var(--accent) 16%, transparent); box-shadow: 0 0 22px -6px var(--accent); transition: transform 380ms cubic-bezier(0.32, 0.72, 0, 1); }
  .glide.right { transform: translateX(calc(100% + 4px)); }
  @media (prefers-reduced-motion: reduce) { .glide { transition: none; } }
  .go { min-height: 48px; border-radius: 999px; border: none; background: var(--accent); color: var(--base, #000); font: inherit; font-weight: 600; cursor: pointer; }
  .go:disabled { opacity: 0.45; cursor: default; }
  .answer { font-family: var(--reading-font); font-size: 1.02rem; line-height: 1.65; }
  .credits { font-size: 0.78rem; color: var(--muted); }
  .after { display: flex; flex-wrap: wrap; gap: var(--space-2); }
  .after button { min-height: 40px; padding: 0 var(--space-4); border-radius: 999px; border: 1px solid var(--line); background: none; color: var(--text); font: inherit; font-size: 0.9rem; cursor: pointer; }
  .after .primary { background: var(--accent); border-color: var(--accent); color: var(--base, #000); font-weight: 600; }
  .status { color: var(--muted); font-style: italic; font-size: 0.92rem; }
  .status i { display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: var(--accent); margin-right: 0.6em; vertical-align: middle; animation: pulse 1.2s infinite; }
  @keyframes pulse { 50% { opacity: 0.25; } }
  @media (prefers-reduced-motion: reduce) { .status i { animation: none; } }
  .error { padding: var(--space-3); border-radius: var(--radius); border: 1px solid color-mix(in srgb, var(--accent) 40%, transparent); }
  .quiet { color: var(--muted); }
  .small { font-size: 0.82rem; }
</style>
