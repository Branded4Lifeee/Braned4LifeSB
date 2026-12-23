<script lang="ts">
  import { host, t } from '../host';
  import Ref from '../parts/Ref.svelte';
  let until = $state(host.resting);
  let hours = $state(24);
  const on = $derived(until > Date.now());
  function rest() { until = Date.now() + hours * 36e5; host.sabbath(until); }
  function end() { until = 0; host.sabbath(null); }
</script>

<div class="hero tall"><img src={host.art(92, true)} alt="" /><h2>{on ? t('It is quiet now') : t('Switch the noise off')}</h2><p>{on ? t('Until {time}, only reading and prayer are here.', { time: new Date(until).toLocaleString([], { weekday: 'long', hour: 'numeric', minute: '2-digit' }) }) : t('For one day only the Bible and prayer are here. No games, no streaks, no messages, no counting.')}</p></div>
<div class="card"><Ref at={on ? 'PSA 62:1' : 'EXO 20:8'} big /></div>
{#if on}
  <button class="btn wide top" onclick={() => host.visit('read')}>{t('Read')}</button>
  <button class="btn soft wide top" onclick={end}>{t('End the rest early')}</button>
{:else}
  <div class="seg top">{#each [[12, t('Half a day')], [24, t('One day')], [48, t('A weekend')]] as [h, n]}<button aria-pressed={hours === h} onclick={() => (hours = h as number)}>{n}</button>{/each}</div>
  <button class="btn wide" onclick={rest}>{t('Begin the rest')}</button>
  <p class="note">{t('Emergency help and calls still work. Everything is just as you left it when the day is over.')}</p>
{/if}
<style>.tall { min-height: 56vh; } .top { margin-top: 14px; }</style>
