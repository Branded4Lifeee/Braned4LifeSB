<script lang="ts">
  // The top of an open sheet: what went wrong, its name, and sending it on.
  import { t } from '../host';
  import type { sheetPage } from '../sheets.svelte';
  let { x, words = '', label }: { x: ReturnType<typeof sheetPage>; words?: string; label?: string } = $props();
</script>

<button class="btn soft wide" onclick={() => x.send(words)}>{x.p.sent ? t('Copied or sent.') : (label ?? t('Send the link'))}</button>
