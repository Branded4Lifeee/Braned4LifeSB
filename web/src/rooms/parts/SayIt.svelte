<script lang="ts">
  // Say it aloud, and see which words were there. When it cannot be checked,
  // the verse is shown and the person taps what they missed.
  import { onDestroy } from 'svelte';
  import { t, tongue } from '../host';
  import { HAD, heard, share, split } from '../heart';
  import { chime, deaf, finish, listen } from '../ear';
  let { text, done, label }: { text: string; done: (got: boolean[]) => void; label?: string } = $props();
  let doing = $state<'' | 'hear' | 'weigh' | 'mark' | 'shown'>('');
  let loud = $state(0);
  let why = $state('');
  let got = $state<boolean[]>([]);
  const words = $derived(split(text));
  $effect(() => { void text; doing = ''; got = []; why = ''; });
  async function start() {
    why = '';
    doing = 'hear';
    await chime();
    const said = await listen((n) => (loud = n));
    loud = 0;
    if (doing !== 'hear' && doing !== 'weigh') return;
    if ('text' in said) {
      got = heard(text, said.text);
      doing = 'shown';
      done([...got]);
      return;
    }
    if (said.why === 'silent') { why = t('Nothing was heard. Hold the phone a little closer and try again.'); doing = ''; return; }
    why = said.why === 'mic' ? t('The microphone is not allowed. Allow it in the settings of this device, and try again.') : said.why === 'limit' ? t('That is all the checking for today. Say it aloud, and tap the words you missed.') : t('This needs a connection to check. Say it aloud, and tap the words you missed.');
    byHand();
  }
  function byHand() { got = words.map(() => true); doing = 'mark'; }
  function marked() { doing = 'shown'; done([...got]); }
  onDestroy(deaf);
</script>

{#if doing === 'hear' || doing === 'weigh'}
  <div class="ear" style="--l:{loud}" role="status"><i></i><p>{t('Say it now. It stops by itself when you do.')}</p></div>
  <button class="btn soft wide" onclick={finish}>{t('That was all of it')}</button>
{:else if doing === 'mark'}
  {#if why}<p class="note">{why}</p>{/if}
  <p class="words" lang={tongue()}>{#each words as w, i (i)}<button class:miss={!got[i]} aria-pressed={!got[i]} onclick={() => (got[i] = !got[i])}>{w.word}</button>{w.after}{/each}</p>
  <button class="btn wide" onclick={marked}>{got.every(Boolean) ? t('I had every word') : t('These are the ones I missed')}</button>
{:else}
  {#if doing === 'shown'}
    <p class="words said" lang={tongue()}>{#each words as w, i (i)}<span class:miss={!got[i]}>{w.word}</span>{w.after}{/each}</p>
    <p class="lead" role="status">{share(got) === 1 ? t('Every word.') : share(got) >= HAD ? t('You had it. One or two words to polish.') : t('Not yet. The marked words are the ones to work on.')}</p>
  {/if}
  {#if why}<p class="warn" role="alert">{why}</p>{/if}
  <button class="btn wide" class:soft={doing === 'shown' && share(got) >= HAD} onclick={start}>{doing === 'shown' ? t('Say it again') : (label ?? t('Say it aloud'))}</button>
  {#if doing !== 'shown'}<button class="btn soft wide own" onclick={byHand}>{t('Check it myself')}</button>{/if}
{/if}

<style>
  .ear { display: grid; justify-items: center; gap: 18px; padding: var(--space-5) 0; }
  .ear i { width: 104px; height: 104px; border-radius: 50%; background: var(--accent); transform: scale(calc(0.72 + var(--l) * 0.5)); transition: transform 90ms linear; box-shadow: 0 0 60px color-mix(in srgb, var(--accent) 45%, transparent); }
  .ear p { margin: 0; font-family: var(--reading-font); font-size: 1.2rem; }
  .words { font-family: var(--reading-font); font-size: clamp(1.3rem, 5.6vw, 1.7rem); line-height: 1.62; margin: var(--space-3) 0; }
  .words button { display: inline; min-height: 44px; padding: 5px 1px; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; }
  .miss { color: #e88a63; text-decoration: underline wavy 1.5px; text-underline-offset: 6px; }
  .own { margin-top: 10px; }
</style>
