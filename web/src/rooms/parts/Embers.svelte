<script lang="ts">
  // A low fire, drawn: flames that lean on each other and sparks that rise.
  import { onDestroy, onMount } from 'svelte';
  let { calm = false, high = 0.42, base = 0.8 }: { calm?: boolean; /** How much of the height it takes. */ high?: number; /** Where it stands, from the top. */ base?: number } = $props();
  let el: HTMLCanvasElement;
  let frame = 0;
  onMount(() => {
    // Drawn small and blurred up: soft, and light work for an old phone.
    const c = el.getContext('2d')!;
    const W = (el.width = 180), H = (el.height = Math.round((180 * innerHeight) / Math.max(1, innerWidth)));
    const fire = Array.from({ length: 46 }, () => ({ x: 0, y: 0, r: 0, life: Math.random(), pace: 0 }));
    const born = (p: (typeof fire)[0]) => { const off = (Math.random() + Math.random() + Math.random()) / 1.5 - 1; p.x = W / 2 + off * W * 0.36; p.y = H * base; p.r = 13 + Math.random() * 13 * (1 - Math.abs(off)); p.life = 1; p.pace = 0.35 + Math.random() * 0.5 + (1 - Math.abs(off)) * 0.35; };
    fire.forEach((p) => { born(p); p.life = Math.random(); });
    const sparks = Array.from({ length: 12 }, () => ({ x: W / 2, y: H, vx: 0, life: Math.random() }));
    let last = 0;
    const draw = (now: number) => {
      if (!calm) frame = requestAnimationFrame(draw);
      if (now - last < 40) return;
      last = now;
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#070504'; c.fillRect(0, 0, W, H);
      const glow = c.createRadialGradient(W / 2, H * base, 4, W / 2, H * base, W * (0.95 + Math.sin(now / 240) * 0.03));
      glow.addColorStop(0, 'rgba(214,92,24,.55)'); glow.addColorStop(1, 'rgba(60,20,6,0)');
      c.fillStyle = glow; c.fillRect(0, 0, W, H);
      c.globalCompositeOperation = 'lighter';
      for (const p of fire) {
        p.life -= 0.016 * p.pace; if (p.life <= 0) born(p);
        const up = 1 - p.life, y = p.y - up * H * high * p.pace, x = p.x + (W / 2 - p.x) * up * 0.6 + Math.sin(now / 300 + p.r) * up * 7, r = p.r * (1 - up * 0.72);
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(255,${Math.round(190 - up * 120)},${Math.round(70 - up * 60)},${0.34 * p.life})`); g.addColorStop(1, 'rgba(200,40,0,0)');
        c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
      }
      for (const k of sparks) {
        k.life -= 0.007; if (k.life <= 0) { k.life = 1; k.x = W / 2 + (Math.random() - 0.5) * W * 0.4; k.y = H * (base - 0.05); k.vx = (Math.random() - 0.5) * 0.5; }
        k.y -= 0.9; k.x += k.vx + Math.sin(now / 400 + k.vx * 9) * 0.25;
        c.fillStyle = `rgba(255,190,90,${k.life * 0.8})`; c.fillRect(k.x, k.y, 0.9, 0.9);
      }
    };
    draw(performance.now() + 100);
  });
  onDestroy(() => cancelAnimationFrame(frame));
</script>

<canvas bind:this={el} aria-hidden="true"></canvas>

<style>canvas { position: absolute; inset: 0; width: 100%; height: 100%; }</style>
