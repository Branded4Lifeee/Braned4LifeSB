<script lang="ts">
  import { t, host } from '../host';
  import trails from '../content/trails.json';
  import Trail from '../parts/Trail.svelte';
</script>
<div class="hero"><img src={host.art(30)} alt="" /><h2>{t('A gold box, carried for four hundred years')}</h2></div>
<Trail stops={trails.ark} label={t('Map of where the ark went')} />
