<script lang="ts">
  // The one-minute answer: Siege answers a question short enough to be heard
  // in about a minute, and it is read to you.
  import { lang, t } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import { ask, currentConversation, newConversation, siege } from '../../siege/siege.svelte';
  import HelpFirst from '../../moments/HelpFirst.svelte';
  import { answerSteps, refName, type Step } from '../told.svelte';
  import Told from '../Told.svelte';

  let { books, country = null }: { books: Book[]; country?: string | null } = $props();
  let question = $state('');
  let asked = $state('');
  let open: Step[] | null = $state(null);
  const IDEAS = [t('Why does God allow suffering?'), t('How do I forgive someone who is not sorry?'), t('What does it mean to be saved?'), t('Does God hear me when I feel nothing?')];
  async function go(q: string) {
    if (!q.trim() || siege.busy) return;
    asked = q.trim();
    open = null;
    newConversation();
    await ask(`${asked}\n\n(${t('Answer in about 120 words, to be read aloud in one minute. Quote one verse.')})`);
    const last = currentConversation()?.said.at(-1);
    if (last?.role === 'assistant') open = await answerSteps(last.content, books, (r) => refName(r, books));
  }
</script>

<p class="intro">{t('Ask anything. Siege, an AI trained on the Bible, answers in about a minute, out loud.')}</p>
{#if siege.crisis}<HelpFirst {country} open />{/if}
<form onsubmit={(e) => (e.preventDefault(), void go(question))}>
  <input bind:value={question} maxlength="300" placeholder={t('Your question')} aria-label={t('Your question')} />
  <button class="main" disabled={siege.busy || !question.trim()}>{t('Ask')}</button>
</form>
{#if siege.busy}<p aria-live="polite">{t('Siege is thinking…')}</p>
{:else if siege.error && asked}<p role="alert">{siege.error === 'limit' ? t('You have used today’s questions. More tomorrow.') : t('Siege could not answer just now. Try again in a moment.')}</p>{/if}
<div class="ideas">{#each IDEAS as q}<button disabled={siege.busy} onclick={() => ((question = q), void go(q))}>{q}</button>{/each}</div>
{#if open}
  <Told label={t('One-minute answer')} title={asked} steps={open} lang={lang.code} close={() => (open = null)}>
    {#snippet before()}{#if siege.crisis}<HelpFirst {country} open />{/if}{/snippet}
  </Told>
{/if}

<style>
  form { display: flex; gap: var(--space-2); }
  input { flex: 1; min-width: 0; min-height: 52px; padding: 0 var(--space-4); border: 1px solid var(--line); border-radius: 26px; background: var(--surface); color: var(--text); font: inherit; }
  .main { min-height: 52px; padding: 0 var(--space-5); border: 0; border-radius: 26px; background: var(--accent); color: var(--base); font: 600 1rem var(--ui-font); cursor: pointer; }
  button:disabled { opacity: 0.5; }
  .ideas { display: grid; gap: var(--space-2); margin-top: var(--space-4); }
  .ideas button { min-height: 48px; padding: 10px var(--space-4); border: 1px solid var(--line); border-radius: 16px; background: none; color: var(--text); font: inherit; text-align: left; cursor: pointer; }
</style>
