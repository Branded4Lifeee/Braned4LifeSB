<script lang="ts">
  // 3 a.m. mode: a dark screen, a calm voice, one psalm and one prayer. The
  // crisis line comes first.
  import { t } from '../i18n/index.svelte';
  import { onDestroy } from 'svelte';
  import type { Book, Verse } from '../data';
  import { dayNumber } from '../kids';
  import { resolveRef } from '../refs';
  import { placed } from './say';
  import { say, hush, canSpeak } from '../speech';
  import { MOMENTS, versesOf } from './moments';
  import HelpFirst from './HelpFirst.svelte';
  import Stage from './Stage.svelte';

  let { books, close, country = null }: { books: Book[]; close: () => void; country?: string | null } = $props();
  let turn = $state(dayNumber());
  const psalm = $derived(MOMENTS.night.psalms[turn % MOMENTS.night.psalms.length]);
  const prayer = $derived(MOMENTS.night.prayers[turn % MOMENTS.night.prayers.length]);
  let verses: Verse[] = $state([]);
  let lit = $state(-1);
  let reading = $state(false);
  let box: HTMLElement | undefined = $state();

  $effect(() => {
    const p = resolveRef(psalm, books);
    let gone = false;
    if (p) versesOf(p).then((v) => !gone && (verses = v), () => {});
    return () => (gone = true);
  });

  let run = 0;
  async function read() {
    const mine = ++run;
    reading = true;
    const lines = [...verses.map((v) => v.english), prayer];
    for (let i = 0; i < lines.length; i++) {
      if (mine !== run) return;
      lit = i;
      box?.querySelectorAll('.line')[i]?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      await say(lines[i], 'en', 0.78);
    }
    if (mine === run) stop();
  }
  function stop() {
    run++;
    hush();
    reading = false;
    lit = -1;
  }
  onDestroy(stop);
</script>

<Stage label={t('3 a.m.')} {close} night>
  <div class="room" bind:this={box}>
    <div class="help"><HelpFirst {country} /></div>
    <h1>{placed(psalm, books)}</h1>
    <div lang="en">
      {#each verses as v, i (v.label)}<p class="line" class:lit={lit === i}>{v.english}</p>{/each}
      <hr />
      <p class="line prayer" class:lit={lit === verses.length}>{prayer}</p>
    </div>
  </div>
  <div class="foot">
    {#if canSpeak}<button class="pill main" onclick={() => (reading ? stop() : void read())}>{reading ? t('Stop') : t('Read it to me')}</button>{/if}
    <button class="pill" onclick={() => { stop(); turn++; box?.scrollTo({ top: 0 }); }}>{t('Another psalm')}</button>
  </div>
</Stage>

<style>
  .room { position: relative; flex: 1; overflow-y: auto; padding: calc(72px + env(safe-area-inset-top, 0px)) 24px 40px; }
  .room > * { max-width: 560px; margin-inline: auto; }
  .help { opacity: 0.8; }
  h1 { margin-block: 40px 24px; font: 400 1.9rem var(--reading-font); color: var(--gold); }
  .line { margin: 0 0 1em; font-family: var(--reading-font); font-size: 1.3rem; line-height: 1.7; transition: color 900ms, opacity 900ms; }
  .lit { color: #f6e3bd; }
  .prayer { font-style: italic; }
  hr { width: 48px; margin: 32px 0; border: 0; border-top: 1px solid var(--gold); opacity: 0.5; }
  .foot { position: relative; display: flex; justify-content: center; flex-wrap: wrap; gap: 12px; padding: 16px 16px calc(20px + env(safe-area-inset-bottom, 0px)); }
</style>
