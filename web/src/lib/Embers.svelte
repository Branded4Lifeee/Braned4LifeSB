<script lang="ts">
  // Sparks drifting up from a fire below the page: a few dozen glowing motes
  // that sway, flicker and fade. Drawn on one canvas, paused when the tab is
  // hidden, and absent for anyone who asks for less motion.
  import { onMount } from 'svelte';
  import { rgb } from './themes';

  let { glow }: { glow: string } = $props();
  let canvas: HTMLCanvasElement;

  type Spark = { x: number; y: number; r: number; vy: number; sway: number; phase: number; life: number; age: number };

  onMount(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let w = 0;
    let h = 0;
    let dpr = 1;
    const resize = () => {
      // One canvas pixel per CSS pixel: soft sparks need no more, and it is a quarter of the work on a phone.
      dpr = 1;
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const count = () => Math.round(Math.min(48, Math.max(24, (w * h) / 14000)));
    const spawn = (anywhere: boolean): Spark => ({
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : h + 10,
      r: 0.8 + Math.random() * 2.2,
      vy: 10 + Math.random() * 26,
      sway: 6 + Math.random() * 22,
      phase: Math.random() * Math.PI * 2,
      life: 7 + Math.random() * 9,
      age: anywhere ? Math.random() * 6 : 0,
    });
    let sparks: Spark[] = Array.from({ length: count() }, () => spawn(true));

    // One soft sprite, stamped for every spark: far cheaper than a gradient each.
    const sprite = document.createElement('canvas');
    const paintSprite = () => {
      const [r, g, b] = rgb(glow).map((c) => Math.round(c * 255));
      sprite.width = sprite.height = 64;
      const s = sprite.getContext('2d')!;
      const grad = s.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, `rgba(255, 236, 200, 1)`);
      grad.addColorStop(0.18, `rgba(${r}, ${g}, ${b}, 0.9)`);
      grad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, 0.22)`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      s.clearRect(0, 0, 64, 64);
      s.fillStyle = grad;
      s.fillRect(0, 0, 64, 64);
    };
    paintSprite();

    let frame = 0;
    let last = performance.now();
    const loop = (now: number) => {
      // Thirty frames a second is plenty for drifting sparks and halves the cost.
      if (now - last < 30) {
        frame = document.hidden || (reduce.matches || document.documentElement.dataset.calm === '1') ? 0 : requestAnimationFrame(loop);
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < sparks.length; i++) {
        const p = sparks[i];
        p.age += dt;
        p.y -= p.vy * dt;
        const t = p.age / p.life;
        if (t >= 1 || p.y < -20) {
          sparks[i] = spawn(false);
          continue;
        }
        const x = p.x + Math.sin(p.phase + p.age * 0.9) * p.sway;
        // Rise in, burn, die out, with a flicker on top.
        const alpha = Math.sin(Math.PI * t) * (0.55 + 0.45 * Math.sin(p.phase * 3 + p.age * 7));
        const size = p.r * 9 * (1 - t * 0.4);
        ctx.globalAlpha = Math.max(0, alpha) * 0.85;
        ctx.drawImage(sprite, x - size / 2, p.y - size / 2, size, size);
      }
      ctx.globalAlpha = 1;
      frame = document.hidden || (reduce.matches || document.documentElement.dataset.calm === '1') ? 0 : requestAnimationFrame(loop);
    };
    const wake = () => {
      if (!frame && !document.hidden && !(reduce.matches || document.documentElement.dataset.calm === '1')) {
        last = performance.now();
        frame = requestAnimationFrame(loop);
      }
      if ((reduce.matches || document.documentElement.dataset.calm === '1')) ctx.clearRect(0, 0, w, h);
    };
    const onResize = () => {
      resize();
      sparks = Array.from({ length: count() }, () => spawn(true));
    };
    document.addEventListener('visibilitychange', wake);
    reduce.addEventListener('change', wake);
    addEventListener('resize', onResize);
    wake();
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', wake);
      reduce.removeEventListener('change', wake);
      removeEventListener('resize', onResize);
    };
  });
</script>

<canvas bind:this={canvas} aria-hidden="true"></canvas>

<style>
  canvas {
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100%;
    z-index: -1;
    pointer-events: none;
    display: block;
  }
</style>
