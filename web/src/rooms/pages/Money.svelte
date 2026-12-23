<script lang="ts">
  import { msg, t } from '../host';
  import steps from '../content/money.json';
  import Course from '../parts/Course.svelte';
</script>
<Course id="money" {steps} art={[15, 38, 36, 46, 63, 75, 78]} start={msg('Fourteen days with what you earn, owe and give')} end={msg('Fourteen days. Keep the one habit that helped most, and let the rest go.')}>
  {#snippet before()}<p class="note">{t('This is plain wisdom, not financial advice. If debt is crushing you, a free debt charity can speak to the people you owe.')}</p>{/snippet}
</Course>
