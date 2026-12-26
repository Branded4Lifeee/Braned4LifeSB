<script lang="ts">
  // The daily walk: days 31 to 365, after the thirty of the freedom path.
  import { host, msg, t } from '../host';
  import steps from '../content/soberyear.json';
  import Course from '../parts/Course.svelte';
</script>

<Course id="soberyear" {steps} first={31} art={[91, 52, 75, 64, 84, 78, 68, 88, 92, 58, 63, 46]} start={msg('The first thirty days were loud. This is the rest of the year.')} end={msg('A whole year. He carried you, and you walked. Read it again next year. You will be somebody else by then.')}>
  {#snippet before()}
    <p class="note">{t('Not at thirty days yet? The Freedom path comes first, and this will wait.')}</p>
    <button class="btn soft wide" onclick={() => host.visit('life/freedom')}>{t('Open the Freedom path')}</button>
  {/snippet}
</Course>
