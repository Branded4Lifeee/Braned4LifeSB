<script lang="ts">
  // The foot of a sign-up sheet: how long it lasts, erasing it, going back.
  import { t } from '../host';
  import type { Sheet } from '../sheets.svelte';
  let { sheet, end, back, note }: { sheet: Sheet; end: () => Promise<unknown>; back: () => void; note: string } = $props();
  let sure = $state(false);
  const day = $derived(new Date(sheet.ends).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }));
</script>

<p class="note">{note} {sheet.stays ? t('It stays for as long as whoever made it opens it at least once a year.') : sheet.gone === 30 ? t('It closes on {day} and erases itself thirty days later.', { day }) : sheet.gone > 30 ? t('It erases itself {n} days after {day}.', { n: sheet.gone, day }) : sheet.gone > 1 ? t('It erases itself a week after {day}.', { day }) : t('It erases itself the day after it is over.')}</p>
{#if sheet.mine}<button class="btn soft wide" onclick={() => { if (sure) void end(); else sure = true; }}>{sure ? t('Tap again to erase it for everyone') : t('Erase this list')}</button>{/if}
<button class="btn soft wide back" onclick={back}>{t('All my lists')}</button>

<style>
  .back { margin-top: 10px; }
</style>
