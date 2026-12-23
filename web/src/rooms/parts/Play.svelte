<script lang="ts">
  import { host, t } from '../host';
  let { name, label }: { name: string; label?: string } = $props();
  const src = $derived(host.kept(name).then((b) => (b ? URL.createObjectURL(b) : null)));
  $effect(() => { const s = src; return () => void s.then((u) => u && URL.revokeObjectURL(u)); });
</script>
{#await src then u}{#if u}<!-- svelte-ignore a11y_media_has_caption --><audio controls src={u} aria-label={label ?? t('Recording')}></audio>{:else}<p class="note">{t('This recording is not on this device.')}</p>{/if}{/await}
<style>audio { width: 100%; margin: 6px 0; }</style>
