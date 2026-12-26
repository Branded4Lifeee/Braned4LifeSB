<script lang="ts">
  // Makes something to print or to post and hands it to the phone.
  import { host, t } from '../host';
  let { make, name, label, soft = false }: { make: () => Promise<Blob>; name: string; label: string; soft?: boolean } = $props();
  let busy = $state(false);
  let failed = $state(false);
  async function go() {
    busy = true;
    failed = false;
    try { await host.shareFile(await make(), name); } catch { failed = true; }
    busy = false;
  }
</script>

<button class="btn wide made" class:soft disabled={busy} onclick={go}>{busy ? t('One moment…') : label}</button>
{#if failed}<p class="warn" role="alert">{t('The pages could not be made. Check the connection and try again.')}</p>{/if}

<style>
  .made { margin-top: 10px; }
</style>
