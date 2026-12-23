<script lang="ts">
  // A picture of "Sight and sound", asked for when it is nearly on the screen.
  import { host } from '../host';
  let { name, alt, size, ready }: { name: string; alt: string; size: number[]; ready?: () => void } = $props();
  let src = $state<string | null>(null);
  function near(node: HTMLElement) {
    const eye = new IntersectionObserver((seen) => {
      if (!seen.some((s) => s.isIntersecting)) return;
      eye.disconnect();
      void host.sight(name).then((at) => (src = at));
    }, { rootMargin: '500px' });
    eye.observe(node);
    return { destroy: () => eye.disconnect() };
  }
</script>

<img use:near {src} {alt} width={size[0]} height={size[1]} class:here={src} onload={ready} draggable="false" />

<style>
  img { display: block; width: 100%; height: auto; background: #1b1610; user-select: none; -webkit-user-select: none; }
</style>
