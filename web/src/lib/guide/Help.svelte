<script lang="ts">
  // The small ? on every page: what it is for, how it works and one example.
  import { lang, t } from '../i18n/index.svelte';
  import Fixline from '../../rooms/parts/Fixline.svelte';
  import { ask } from '../live/api';
  import { version } from '../report.svelte';
  import Sheet from '../Sheet.svelte';
  import { g, helpFor } from './guide.svelte';
  let { view }: { view: string } = $props();
  let open = $state(false);
  let fixing = $state(false);
  // What someone else wrote is not ours to fix.
  const ours = $derived(!/^(messages|group|shared|gallery|live|read|search)/.test(view));
  async function fix(was: string, better: string) {
    await ask('POST', 'problems', { app: 'web', version: version(), page: `fix ${view} ${lang.code}`, words: `${was}\n→ ${better}` });
    return true;
  }
  const lines = $derived(helpFor(view));
  $effect(() => {
    void view;
    open = false;
  });
</script>

{#if lines}
  <button class="help" onclick={() => (open = true)} aria-label={t('What is this page for?')} aria-haspopup="dialog">
    <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M9.4 9.3a2.7 2.7 0 1 1 3.9 2.4c-.9.4-1.3 1-1.3 1.9M12 16.9v.1" /></svg>
  </button>
  <Sheet bind:open label={t('What is this page for?')}>
    <dl>
      <dt>{t('What it’s for')}</dt><dd>{g(lines[0])}</dd>
      <dt>{t('How it works')}</dt><dd>{g(lines[1])}</dd>
      <dt>{t('For example')}</dt><dd>{g(lines[2])}</dd>
    </dl>
    {#if ours}<button class="fixit" onclick={() => ((open = false), (fixing = true))}>{t('Fix a line on this page')}</button>{/if}
  </Sheet>
  {#if fixing}<Fixline send={fix} done={() => (fixing = false)} />{/if}
{/if}

<style>
  .help {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    padding: 0;
    border: 0;
    border-radius: 999px;
    background: none;
    color: var(--text);
    cursor: pointer;
  }
  .help:active { opacity: 0.6; }
  svg { fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
  .fixit { min-height: 48px; padding: 0; border: 0; background: none; color: var(--accent); font: inherit; font-weight: 600; cursor: pointer; }
  dl { display: grid; gap: var(--space-1); margin: 0; }
  dt { color: var(--muted); }
  dd { margin: 0 0 var(--space-4); font-family: var(--reading-font); font-size: 1.2rem; line-height: 1.45; }
</style>
