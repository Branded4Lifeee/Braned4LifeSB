<script lang="ts">
  // What God brought someone through, in their own voice, or a welcome for the show.
  import { host, t } from '../host';
  import Take from '../parts/Take.svelte';
  let side = $state<'story' | 'hello'>('story');
  const ASK = $derived([t('Where were you when it was at its worst?'), t('Who or what got through to you?'), t('What is different now?'), t('What would you say to someone who is there tonight?')]);
</script>

<div class="seg" role="group" aria-label={t('What do you want to record?')}><button aria-pressed={side === 'story'} onclick={() => (side = 'story')}>{t('My story')}</button><button aria-pressed={side === 'hello'} onclick={() => (side = 'hello')}>{t('A welcome')}</button></div>
{#if side === 'story'}
  <div class="hero"><img src={host.art(57, true)} alt="" /><h2>{t('Somebody needs to hear it from you')}</h2><p>{t('Three to five minutes. Four questions, your own words.')}</p></div>
  <ol>{#each ASK as q (q)}<li>{q}</li>{/each}</ol>
  <p class="note">{t('Leave out full names, open court cases, and how anything was done or used. If telling it shakes you, stop and call someone. It can wait.')}</p>
{:else}
  <p class="lead">{t('One breath, up to twenty seconds. For example:')}</p>
  <p class="say">{t('“This is Ray, out on Route 9 with forty tons of apples. If you left a long time ago, stay with us. You are listening to Radio Branded.”')}</p>
{/if}
{#key side}<Take kind={side} most={side === 'story' ? 330 : 25} agree={t('This is my own story and my own voice, I am an adult, and it may be played on the radio with my first name.')} thanks={t('A person listens to it first. Road Stories is on Saturdays and Sundays at 5 PM, station time.')} />{/key}

<style>
  ol { padding-left: 1.3em; font: 1.2rem/1.5 var(--reading-font); } li { margin: 10px 0; } .say { font: 1.35rem/1.45 var(--reading-font); }
</style>
