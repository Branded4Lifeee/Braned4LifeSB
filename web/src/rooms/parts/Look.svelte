<script lang="ts">
  // Shows a drawn sheet as it will come out, once drawing has caught up.
  let { draw, label, wide = false }: { draw: () => Promise<HTMLCanvasElement>; label: string; wide?: boolean } = $props();
  let box = $state<HTMLElement>();
  $effect(() => {
    const doing = draw();
    let old = false;
    void doing.then((c) => { if (!old && box) { box.replaceChildren(c); } }).catch(() => {});
    return () => { old = true; };
  });
</script>

<div class="sheet" class:wide bind:this={box} role="img" aria-label={label}></div>

<style>
  .sheet { display: grid; place-items: center; margin: 14px auto; max-width: 460px; aspect-ratio: 612 / 792; }
  .sheet.wide { aspect-ratio: 16 / 9; max-width: 640px; }
  .sheet :global(canvas) { width: 100%; height: auto; max-height: 100%; object-fit: contain; border-radius: 4px; box-shadow: 0 18px 40px -18px rgb(0 0 0 / 0.65), 0 1px 0 rgb(0 0 0 / 0.2); animation: look 260ms cubic-bezier(0.23, 1, 0.32, 1); }
  @keyframes look { from { opacity: 0.4; } }
  @media (prefers-reduced-motion: reduce) { .sheet :global(canvas) { animation: none; } }
</style>
