<script lang="ts" module>
  import { msg } from '../i18n/msg';
  export type Tool = 'four' | 'inbible' | 'differ' | 'stress';
  export const TOOLS: { id: Tool; title: string; under: string }[] = [
    { id: 'four', title: msg('Explain it four ways'), under: msg('For a child, a new believer, a skeptic and a pastor') },
    { id: 'inbible', title: msg('Is that in the Bible?'), under: msg('Check a saying, and find the real verse') },
    { id: 'differ', title: msg('Where Christians differ'), under: msg('The main views, side by side and fair') },
    { id: 'stress', title: msg('Sermon stress test'), under: msg('Find the weak spots before Sunday') },
  ];
</script>

<script lang="ts">
  // Four ready-made questions for Siege: each asks for the one thing it needs,
  // then sends it as an ordinary question.
  import { t } from '../i18n/index.svelte';
  import { MOMENTS } from '../moments/moments';

  let { tool, about = '', busy, send, back }: { tool: Tool; about?: string; busy: boolean; send: (text: string) => void; back: () => void } = $props();
  // svelte-ignore state_referenced_locally
  let words = $state(tool === 'four' ? about : '');
  const info = $derived(TOOLS.find((x) => x.id === tool)!);
  const ASK: Record<Tool, string> = { four: msg('A verse or passage, such as Romans 8:28'), inbible: msg('The saying, as you heard it'), differ: msg('A topic'), stress: msg('Paste your sermon notes') };
  const S = MOMENTS.siege;
  function go() {
    const w = words.trim();
    if (!w) return;
    send(tool === 'four' ? S.four.replace('{ref}', () => w) : tool === 'inbible' ? S.inbible.replace('{words}', () => w) : tool === 'differ' ? S.differ.replace('{topic}', () => w) : S.stress.replace('{words}', () => w));
  }
</script>

<form class="tool" onsubmit={(e) => { e.preventDefault(); go(); }}>
  <button type="button" class="back" onclick={back}>‹ {t('Back')}</button>
  <h3>{t(info.title)}</h3>
  <p>{t(info.under)}</p>
  {#if tool === 'stress'}
    <textarea bind:value={words} rows="10" maxlength="3400" placeholder={t(ASK[tool])} aria-label={t(ASK[tool])}></textarea>
  {:else}
    <input bind:value={words} maxlength="300" placeholder={t(ASK[tool])} aria-label={t(ASK[tool])} />
  {/if}
  {#if tool === 'differ'}
    <div class="topics" lang="en">{#each S.topics as x (x)}<button type="button" aria-pressed={words === x} onclick={() => (words = x)}>{x}</button>{/each}</div>
  {/if}
  <button class="send" disabled={!words.trim() || busy}>{t('Ask Siege')}</button>
</form>

<style>
  .tool { display: grid; gap: var(--space-3); padding: var(--space-4); overflow-y: auto; }
  h3 { margin: 0; font: 500 1.7rem / 1.15 var(--reading-font); }
  p { margin: 0; color: var(--muted); }
  .back { justify-self: start; min-height: 44px; padding: 0; border: 0; background: none; color: var(--muted); font: inherit; cursor: pointer; }
  input, textarea { width: 100%; min-height: 54px; padding: 14px 16px; border-radius: 16px; border: 1px solid var(--line); background: var(--raised); color: var(--text); font: inherit; resize: vertical; }
  .topics { display: flex; flex-wrap: wrap; gap: 8px; }
  .topics button { min-height: 44px; padding: 0 16px; border-radius: 999px; border: 1px solid var(--line); background: none; color: var(--text); font: inherit; cursor: pointer; }
  .topics button[aria-pressed='true'] { border-color: var(--accent); color: var(--accent); }
  .send { min-height: 54px; border: 0; border-radius: 999px; background: var(--accent); color: var(--base); font: inherit; font-weight: 600; cursor: pointer; }
  .send:disabled { opacity: 0.5; }
</style>
