<script lang="ts">
  // Hospital mode: very large words, one short verse at a time, read aloud if
  // asked, and everything within reach of one thumb.
  import { t } from '../i18n/index.svelte';
  import { onDestroy } from 'svelte';
  import type { Book } from '../data';
  import { placed } from './say';
  import { say, hush, canSpeak } from '../speech';
  import { MOMENTS, wordsAt } from './moments';
  import HelpFirst from './HelpFirst.svelte';
  import Stage from './Stage.svelte';

  let { books, close, country = null }: { books: Book[]; close: () => void; country?: string | null } = $props();
  const refs = MOMENTS.rest;
  let i = $state(0);
  let words = $state('');
  let aloud = $state(false);

  $effect(() => {
    const ref = refs[i];
    const speak = aloud;
    let gone = false;
    void wordsAt(ref, books).then(
      async (w) => {
        if (gone) return;
        words = w;
        if (speak) {
          await say(w, 'en', 0.8);
          // On to the next after a rest, until it is stopped.
          if (!gone) setTimeout(() => !gone && (i = (i + 1) % refs.length), 2500);
        }
      },
      () => {},
    );
    return () => {
      gone = true;
      hush();
    };
  });
  onDestroy(hush);
  const step = (by: number) => (i = (i + by + refs.length) % refs.length);
</script>

<Stage label={t('Hospital mode')} {close}>
  <div class="mid">
    <div class="help"><HelpFirst {country} /></div>
    {#key i}<p class="words" lang="en" aria-live={aloud ? 'off' : 'polite'}>{words}</p>{/key}
    <p class="ref">{placed(refs[i], books)}</p>
  </div>
  <div class="foot">
    <button class="pill" onclick={() => step(-1)}>{t('Back')}</button>
    {#if canSpeak}<button class="pill" aria-pressed={aloud} onclick={() => (aloud = !aloud)}>{aloud ? t('Stop') : t('Read it to me')}</button>{/if}
    <button class="pill main" onclick={() => step(1)}>{t('Next')}</button>
  </div>
</Stage>

<style>
  .mid { position: relative; flex: 1; width: 100%; max-width: 900px; margin: 0 auto; padding: calc(68px + env(safe-area-inset-top, 0px)) 22px 16px; overflow-y: auto; }
  .help { max-width: 560px; }
  .words { margin: 28px 0 16px; font: clamp(2rem, 9vw, 4rem) / 1.3 var(--ui-font); text-wrap: pretty; }
  .ref { margin: 0; color: var(--gold); font-size: 1.3rem; }
  .foot { position: relative; display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 10px; padding: 12px 14px calc(22px + env(safe-area-inset-bottom, 0px)); }
  .foot .pill { min-height: 76px; padding: 0 8px; font-size: 1.15rem; border-radius: 22px; }
</style>
