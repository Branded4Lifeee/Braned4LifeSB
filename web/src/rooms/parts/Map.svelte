<script lang="ts">
  // The Bible lands, seen from one place and gliding to the next.
  import { untrack, type Snippet } from 'svelte';
  import { host } from '../host';
  import { LAND } from '../map';
  let { view, label, children }: { view: { x: number; y: number; span: number }; label: string; children?: Snippet<[number]> } = $props();
  let now = $state(untrack(() => ({ ...view })));
  $effect(() => {
    const to = { ...view };
    const from = untrack(() => ({ ...now }));
    if (host.calm) return void (now = to);
    const start = performance.now();
    let frame = requestAnimationFrame(function step(time) {
      const p = Math.min(1, (time - start) / 900);
      const e = 1 - (1 - p) ** 3;
      now = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, span: from.span + (to.span - from.span) * e };
      if (p < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  });
  const h = $derived(now.span / 1.12);
</script>

<svg class="map" viewBox="{now.x - now.span / 2} {now.y - h / 2} {now.span} {h}" role="group" aria-label={label}>
  <path class="coast" d={LAND.coast} stroke-width={now.span / 320} />
  <path class="river" d={LAND.river} stroke-width={now.span / 420} />
  <path class="lake" d={LAND.lake} stroke-width={now.span / 380} />
  {@render children?.(now.span)}
</svg>
