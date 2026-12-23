<script lang="ts">
  // The psalm two people pray through on a call (Call.svelte): the same one on
  // both screens, and a short prayer at its end.
  import { t } from '../i18n/index.svelte';
  import { books, chapter, type Verse } from '../data';
  import { CIRCLE_PSALMS, CIRCLE_PRAYER } from './circle';

  let { psalm, choose }: { psalm: number; choose: (n: number) => void } = $props();
  let verses: Verse[] = $state([]);
  let missing = $state(false);
  let box: HTMLElement | undefined = $state();
  $effect(() => {
    const n = psalm;
    missing = false;
    books()
      .then((all) => chapter(all.find((b) => b.code === 'PSA')!.id, n))
      .then((v) => n === psalm && ((verses = v.filter((x) => x.label !== '0')), box?.scrollTo({ top: 0 })))
      .catch(() => (missing = true));
  });
  const all = $derived(CIRCLE_PSALMS.includes(psalm) ? CIRCLE_PSALMS : [psalm, ...CIRCLE_PSALMS]);
</script>

<section class="psalm" bind:this={box} aria-label={t('Psalm {n}', { n: psalm })}>
  <nav aria-label={t('Choose a psalm for both of you')}>{#each all as n (n)}<button aria-pressed={n === psalm} onclick={() => choose(n)}>{n}</button>{/each}</nav>
  <h3>{t('Psalm {n}', { n: psalm })}</h3>
  {#if missing}<p>{t('This needs a connection. Try again when you are online.')}</p>{/if}
  <div lang="en">
    {#each verses as v (v.label)}<p><sup>{v.label}</sup>{v.english}</p>{/each}
    <p class="prayer">{CIRCLE_PRAYER}</p>
  </div>
</section>

<style>
  .psalm { position: relative; min-height: 0; margin: 0 14px; padding: 14px 20px 28px; overflow-y: auto; border-radius: 26px; background: rgb(0 0 0 / 0.42); box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.12); }
  .psalm > * { max-width: 600px; margin-inline: auto; }
  nav { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; }
  nav button { flex: none; min-width: 48px; min-height: 40px; border-radius: 999px; border: 1px solid rgb(255 255 255 / 0.25); background: none; color: #fff; font: inherit; cursor: pointer; }
  nav button[aria-pressed='true'] { background: #f6e3bd; border-color: #f6e3bd; color: #1a1206; font-weight: 800; }
  h3 { margin-block: 18px 10px; font: 400 2.1rem/1 var(--reading-font); color: #f6e3bd; }
  p { margin: 0 0 0.7em; font-family: var(--reading-font); font-size: 1.3rem; line-height: 1.6; }
  sup { margin-inline-end: 6px; font-size: 0.6em; color: #f6e3bd; opacity: 0.8; }
  .prayer { margin-top: 1.4em; padding-top: 1.2em; border-top: 1px solid rgb(246 227 189 / 0.35); font-style: italic; color: #f6e3bd; }
</style>
