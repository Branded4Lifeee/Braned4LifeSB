<script lang="ts">
  // The sign-up sheets made or signed on this device.
  import { t } from '../host';
  import type { Known } from '../sheets.svelte';
  let { list, pick }: { list: [string, Known][]; pick: (id: string) => void } = $props();
</script>

{#if list.length}<h2>{t('Your lists')}</h2>{#each list as [k, x] (k)}<button class="card open" onclick={() => pick(k)}><strong>{x.title}</strong><span>{x.key ? t('You made this one') : t('You are on this one')}</span></button>{/each}{/if}

<style>
  .open { width: 100%; margin: 8px 0; text-align: left; }
</style>
