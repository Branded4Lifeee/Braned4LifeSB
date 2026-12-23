<script lang="ts">
  // Sends one of Siege's answers to a pastor or friend: "Is this right?"
  import { t } from '../i18n/index.svelte';
  import { accountState } from '../user/account.svelte';
  import { inbox, send, type Summary } from '../messages.svelte';
  import { plainText } from './answer';
  import { loadAsks } from './person.svelte';
  import type { Said } from './siege.svelte';

  let { s, question, key, nameOf, openAccount, close }: { s: Said; question: string; key: string; nameOf: (ref: string) => string; openAccount: () => void; close: () => void } = $props();
  let convos: Summary[] | null = $state(null);
  let note = $state(t('Is this right?'));
  let problem = $state('');
  let busy = $state(false);

  $effect(() => {
    if (accountState.status === 'in') inbox().then((r) => (convos = r.convos.filter((c) => !c.blocked).sort((a, b) => Number(a.kind === 'group') - Number(b.kind === 'group'))), (e) => (problem = t((e as Error).message)));
  });

  async function to(c: Summary) {
    busy = true;
    problem = '';
    const plain = plainText(s.content, nameOf);
    try {
      // The words are for an app that cannot show the card yet.
      const text = `${note.trim() || t('Is this right?')}\n\n“${question.slice(0, 200)}”\n\n${plain.length > 500 ? `${plain.slice(0, 499)}…` : plain}`;
      await send(c.id, text, false, { ask: { key, q: question.slice(0, 1000), a: s.content.slice(0, 8000), refs: (s.refs ?? []).slice(0, 12) } });
      await loadAsks(true);
      close();
    } catch (e) {
      problem = t((e as Error).message);
    }
    busy = false;
  }
</script>

<div class="sendto" role="group" aria-label={t('Ask a real person')}>
  <strong>{t('Ask a real person')}</strong>
  {#if accountState.status !== 'in'}
    <p>{t('Sign in first, so they know who is asking.')}</p>
    <button class="go" onclick={openAccount}>{t('Sign in or make an account')}</button>
  {:else}
    <p>{t('They see your question, this answer and its verses. What they say stays pinned here.')}</p>
    <input bind:value={note} maxlength="200" aria-label={t('Your words')} />
    {#if convos?.length}
      <ul>{#each convos as c (c.id)}<li><button disabled={busy} onclick={() => to(c)}><span>{c.title}</span><small>{c.kind === 'group' ? t('Group') : t('Private')}</small></button></li>{/each}</ul>
    {:else if convos}<p>{t('You are not writing with anyone yet. Start a conversation in Messages first.')}</p>
    {:else if !problem}<p>{t('Loading…')}</p>{/if}
  {/if}
  {#if problem}<p role="alert" class="bad">{problem}</p>{/if}
  <button class="quit" onclick={close}>{t('Cancel')}</button>
</div>

<style>
  .sendto { display: grid; gap: 10px; margin: 0 0 var(--space-3); padding: var(--space-4); border-radius: 20px; border: 1px solid color-mix(in srgb, var(--accent) 45%, var(--line)); background: var(--surface); font-family: var(--ui-font); font-size: 0.95rem; }
  p { margin: 0; color: var(--muted); }
  input { min-height: 46px; padding: 0 14px; border-radius: 14px; border: 1px solid var(--line); background: var(--base); color: var(--text); font: inherit; }
  ul { display: grid; gap: 6px; max-height: 260px; margin: 0; padding: 0; overflow-y: auto; list-style: none; }
  li button { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 50px; padding: 0 16px; border-radius: 14px; border: 1px solid var(--line); background: none; color: var(--text); font: inherit; font-weight: 600; text-align: start; cursor: pointer; }
  small { color: var(--muted); font-weight: 400; }
  .go { min-height: 46px; border: 0; border-radius: 999px; background: var(--accent); color: var(--base); font: inherit; font-weight: 700; cursor: pointer; }
  .quit { justify-self: start; min-height: 40px; padding: 0; border: 0; background: none; color: var(--accent); font: inherit; font-weight: 600; cursor: pointer; }
  .bad { color: #ff9b8a; }
</style>
