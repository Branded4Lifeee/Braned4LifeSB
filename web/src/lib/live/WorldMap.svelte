<script lang="ts">
  // The world in dots. Places with people in them burn brighter; a band can
  // show where it is noon. Only regions two degrees wide, never an address.
  import { onMount } from 'svelte';
  import { LAND } from './land';
  import { calm } from '../motion';

  let { dots = [], noon = null, label }: { dots?: [number, number, number][]; noon?: number | null; label: string } = $props();
  let canvas: HTMLCanvasElement | undefined = $state();
  const W = 180;
  const H = LAND.length;

  function draw(time: number) {
    const c = canvas?.getContext('2d');
    if (!canvas || !c) return;
    const wide = canvas.clientWidth;
    const scale = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(wide * scale)) {
      canvas.width = Math.round(wide * scale);
      canvas.height = Math.round((canvas.width * H) / W);
    }
    const s = canvas.width / W;
    const css = getComputedStyle(canvas);
    const accent = css.getPropertyValue('--accent').trim() || '#d9a441';
    const ink = css.getPropertyValue('--text').trim() || '#fff';
    c.clearRect(0, 0, canvas.width, canvas.height);
    const near = (x: number) => (noon === null ? 0 : Math.max(0, 1 - Math.abs(((x * 2 - 180 - noon + 540) % 360) - 180) / 22));
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (!(parseInt(LAND[y][x >> 2], 16) & (8 >> (x & 3)))) continue;
        const n = near(x);
        c.globalAlpha = 0.2 + 0.8 * n;
        c.fillStyle = n > 0.05 ? accent : ink;
        c.beginPath();
        c.arc((x + 0.5) * s, (y + 0.5) * s, s * (0.3 + 0.12 * n), 0, 7);
        c.fill();
      }
    }
    c.fillStyle = accent;
    for (const [la, lo, n] of dots) {
      const x = ((lo + 180) / 2 + 0.5) * s;
      const y = ((84 - la) / 2 + 0.5) * s;
      const beat = calm() ? 0.5 : 0.5 + 0.5 * Math.sin(time / 600 + la + lo);
      const r = s * (1 + Math.min(2.4, Math.log2(1 + n) * 0.6));
      const light = c.createRadialGradient(x, y, 0, x, y, r * 4);
      light.addColorStop(0, accent);
      light.addColorStop(1, 'transparent');
      c.globalAlpha = 0.35 + 0.35 * beat;
      c.fillStyle = light;
      c.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
      c.globalAlpha = 1;
      c.fillStyle = accent;
      c.beginPath();
      c.arc(x, y, r * 0.8, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  $effect(() => {
    void dots;
    void noon;
    draw(performance.now());
  });
  onMount(() => {
    // Ten frames a second is plenty for a slow glow.
    const timer = calm() ? 0 : setInterval(() => dots.length && !document.hidden && draw(performance.now()), 100);
    const size = new ResizeObserver(() => draw(performance.now()));
    if (canvas) size.observe(canvas);
    return () => {
      clearInterval(timer);
      size.disconnect();
    };
  });
</script>

<canvas bind:this={canvas} role="img" aria-label={label}></canvas>

<style>
  canvas { display: block; width: 100%; aspect-ratio: 180 / 71; }
</style>
