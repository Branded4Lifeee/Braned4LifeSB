<script lang="ts">
  // A picture kept on the server, fetched when it is nearly on the screen.
  import { onDestroy } from 'svelte';
  import { host } from '../host';
  let { path, alt }: { path: string; alt: string } = $props();
  let src = $state('');
  let gone = false;
  function near(node: HTMLElement) {
    const eye = new IntersectionObserver((seen) => {
      if (!seen.some((s) => s.isIntersecting)) return;
      eye.disconnect();
      void host.fetchFile(path).then((f) => { if (f && !gone) src = URL.createObjectURL(f); }).catch(() => {});
    }, { rootMargin: '400px' });
    eye.observe(node);
    return { destroy: () => eye.disconnect() };
  }
  onDestroy(() => { gone = true; URL.revokeObjectURL(src); });
</script>

<div use:near>{#if src}<img {src} {alt} />{/if}</div>

<style>
  div { min-height: 180px; border-radius: 16px; overflow: hidden; background: color-mix(in srgb, var(--text) 6%, transparent); } img { display: block; width: 100%; }
</style>
