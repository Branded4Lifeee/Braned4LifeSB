<script lang="ts">
  import { t, host } from '../host';
  import trails from '../content/trails.json';
  import Trail from '../parts/Trail.svelte';
</script>
<div class="hero"><img src={host.art(97)} alt="" /><h2>{t('The most important letter ever carried in a bag')}</h2><p>{t('Phoebe most likely carried it. This is the usual road of the day, not a record of hers.')}</p></div>
<Trail stops={trails.road} label={t('Map of the letter’s road')}>
  {#snippet more(s)}{#if s.who}<ul>{#each s.who as w}{@const [n, x] = w.split(': ')}<li><b>{n}</b>{x ? `, ${x}` : ''}</li>{/each}</ul>{/if}{/snippet}
</Trail>
<style>ul { margin: 6px 0 0; padding: 0 0 0 18px; } li { margin: 4px 0; } b { color: var(--accent); }</style>
