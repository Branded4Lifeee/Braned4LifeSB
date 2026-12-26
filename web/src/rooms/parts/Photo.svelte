<script lang="ts">
  // A photo kept on this device.
  import { onDestroy } from 'svelte';
  import { host } from '../host';
  let { id, alt }: { id: string; alt: string } = $props();
  let src = $state('');
  $effect(() => { void host.kept(id).then((f) => { if (f) src = URL.createObjectURL(f); }).catch(() => {}); });
  onDestroy(() => URL.revokeObjectURL(src));
</script>

{#if src}<img {src} {alt} />{/if}
