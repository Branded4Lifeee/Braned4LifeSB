<script lang="ts">
  // Commute mode: say how long the drive is, and get chapters that end as you
  // arrive. The speed is nudged on the way to keep to it.
  import { msg, t } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import { placeName } from '../../refs';
  import { settings } from '../../settings.svelte';
  import { startSession } from '../../listen.svelte';
  import { fillDrive, type Part } from '../listen';

  let { books }: { books: Book[] } = $props();
  let minutes = $state(25);
  let from: 'here' | 'gospel' | 'psalms' = $state('here');
  const start = $derived.by(() => {
    const at = (code: string) => ({ book: books.find((b) => b.code === code)!.id, chapter: 1 });
    return from === 'here' ? settings.place : at(from === 'gospel' ? 'MRK' : 'PSA');
  });
  const drive = $derived(fillDrive(minutes, start, books));
  const named = ([code, chapter]: Part) => placeName({ book: books.find((b) => b.code === code)!.id, chapter }, books);
  const go = () => startSession({ name: msg('Commute mode'), parts: drive.parts, speed: drive.speed, arrive: Date.now() + minutes * 60_000 });
</script>

<label class="long">
  <span>{t('How long is the drive?')}</span>
  <strong>{t('{n} min', { n: minutes })}</strong>
  <input type="range" min="5" max="120" step="1" bind:value={minutes} />
</label>
<div class="picks" role="radiogroup" aria-label={t('Start from')}>
  <button role="radio" aria-checked={from === 'here'} class:on={from === 'here'} onclick={() => (from = 'here')}>{t('Where I am reading')}</button>
  <button role="radio" aria-checked={from === 'gospel'} class:on={from === 'gospel'} onclick={() => (from = 'gospel')}>{t('The Gospel of Mark')}</button>
  <button role="radio" aria-checked={from === 'psalms'} class:on={from === 'psalms'} onclick={() => (from = 'psalms')}>{t('The Psalms')}</button>
</div>
{#if drive.parts.length}
  <h2>{t('On the way')}</h2>
  <ol>{#each drive.parts as p}<li>{named(p)}</li>{/each}</ol>
  <button class="go" onclick={go}>{t('Start driving')}</button>
  <p class="note">{t('Press start before you set off, and leave the phone alone on the road.')}</p>
{:else}
  <p class="note">{t('The next chapter is longer than that. Try a few more minutes.')}</p>
{/if}

<style>
  .long { display: grid; grid-template-columns: 1fr auto; gap: var(--space-2); align-items: baseline; }
  .long strong { font: 500 2rem var(--reading-font); color: var(--accent); }
  .long input { grid-column: 1 / -1; width: 100%; min-height: 44px; accent-color: var(--accent); }
  .picks { display: flex; flex-wrap: wrap; gap: var(--space-2); margin: var(--space-3) 0; }
  .picks button { min-height: 44px; padding: 0 var(--space-4); border-radius: 999px; border: 1px solid var(--line); background: none; color: var(--text); font: inherit; cursor: pointer; }
  .picks .on { background: var(--accent); border-color: var(--accent); color: var(--base); font-weight: 600; }
  ol { margin: 0 0 var(--space-4); padding-left: 1.4em; font: 1.1rem / 1.8 var(--reading-font); }
  .go { min-height: 56px; padding: 0 var(--space-6, 32px); border: 0; border-radius: 999px; background: var(--accent); color: var(--base); font: 600 1.05rem var(--ui-font); cursor: pointer; }
  .note { color: var(--muted); }
</style>
