<script lang="ts">
  // A photo kept on this device, by its name.
  import { host } from '../host';
  let { name, alt = '' }: { name: string; alt?: string } = $props();
  const src = $derived(host.kept(name).then((b) => (b ? URL.createObjectURL(b) : null)));
  $effect(() => { const s = src; return () => void s.then((u) => u && URL.revokeObjectURL(u)); });
</script>
{#await src then u}{#if u}<img src={u} {alt} />{/if}{/await}
<style>img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: var(--x, 50%) var(--y, 50%); }</style>
