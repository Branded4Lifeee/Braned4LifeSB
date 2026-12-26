<script lang="ts">
  // A verse that loses one more word each day, until you are holding all of it.
  // The home screen widget shows the same one.
  import { daysTo, host, isoDay, named, placeOf, t, tongue, wordsOf } from '../host';
  import { heart, leaving, split } from '../heart';
  import PickVerse from '../parts/PickVerse.svelte';
  const s = heart();
  let picking = $state(false);
  let peek = $state<Record<number, true>>({});
  let ahead = $state(0);
  const words = $derived(s.fade ? wordsOf(s.fade.ref).then(split) : null);
  const days = $derived(s.fade ? Math.max(0, daysTo(s.fade.from, isoDay())) : 0);
  function choose(ref: string) { s.fade = { ref, from: isoDay() }; s.at = ref; picking = false; peek = {}; ahead = 0; void host.learn([placeOf(ref)!]); scrollTo(0, 0); }
</script>

{#if s.fade && !picking && words}
  {#await words then all}
    {@const n = Math.min(all.length, days + 1 + ahead)}
    {@const gone = new Set(leaving(s.fade.ref, all.length).slice(0, n))}
    <p class="ref" lang={tongue()}>{named(s.fade.ref)}</p>
    <p class="big" lang={tongue()}>{#each all as w, i (i)}<span>{#if gone.has(i)}<button class:seen={peek[i]} aria-label={peek[i] ? w.word : t('A missing word. Tap to see it.')} onclick={() => { if (peek[i]) delete peek[i]; else peek[i] = true; }}>{w.word}</button>{:else}{w.word}{/if}{w.after.trimEnd()}</span>{w.after.endsWith(' ') ? ' ' : ''}{/each}</p>
    <p class="lead">{n >= all.length ? t('Every word is gone from the page. If you can still say it, it is yours.') : t('{n} of {all} words are gone. Tomorrow one more goes.', { n, all: all.length })}</p>
    {#if n < all.length}<button class="btn soft wide" onclick={() => ahead++}>{t('Take one more away now')}</button>{/if}
    {#if n >= all.length}<button class="btn wide" onclick={() => host.visit('heart/reciting')}>{t('Say it to someone')}</button>{/if}
    <button class="btn soft wide top" onclick={() => (picking = true)}>{t('Another verse')}</button>
    <p class="note">{host.app ? t('Put it on your home screen: hold a finger on an empty spot, choose Widgets, and look for The missing word.') : t('In the Android app it also sits on your home screen, as a widget.')}</p>
  {/await}
{:else}
  <div class="hero"><img src={host.art(59, true)} alt="" /><h2>{t('One word less every day')}</h2><p>{t('Read it each time you look at it. By the time the page is empty, it is in you.')}</p></div>
  <PickVerse chosen={choose} />
{/if}

<style>
  .ref { color: var(--accent); font: 600 1.2rem var(--ui-font); margin: 0 0 8px; }
  .big { font: clamp(1.8rem, 8vw, 2.8rem)/1.42 var(--reading-font); margin: 0 0 var(--space-5); text-wrap: pretty; }
  .big span { white-space: nowrap; }
  .big button { display: inline; padding: 0; border: 0; border-bottom: 3px solid var(--accent); background: none; color: transparent; font: inherit; line-height: 1; cursor: pointer; transition: color 200ms; }
  .big button.seen { color: var(--accent); }
  .top { margin-top: 10px; }
</style>
