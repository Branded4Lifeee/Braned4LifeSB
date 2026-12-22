<script lang="ts">
  // The weather of the chapter: a sky behind the page that turns with the
  // verse being read. Two washes of colour cross-fade, and rain, stars, sparks
  // or dust move on one small canvas at 30 frames a second. Still when calm.
  import { calm } from '../motion';
  import type { Sky } from './page';
  let { sky, dark }: { sky: Sky; dark: boolean } = $props();

  // Top, middle and foot of each sky, on dark and on light pages.
  const WASH: Record<Exclude<Sky, ''>, [string, string]> = {
    day: ['linear-gradient(#10243a, #0c1620 60%, #0b0f12)', 'linear-gradient(#cfe6f7, #eaf3f6 60%, #f8f6ee)'],
    dawn: ['linear-gradient(#1a1730, #3a1f2c 55%, #6b3420)', 'linear-gradient(#dcd8ee, #f7dfd2 55%, #fbe3b8)'],
    dusk: ['linear-gradient(#141430, #35203a 60%, #5a2a26)', 'linear-gradient(#cfcbe4, #efd3cf 60%, #f6d9b6)'],
    night: ['linear-gradient(#050816, #080c1c 60%, #0b0e18)', 'linear-gradient(#c3cbe2, #dde2ee 60%, #ebecf0)'],
    dark: ['linear-gradient(#020203, #060507)', 'linear-gradient(#c4c1c3, #dbd8d8)'],
    rain: ['linear-gradient(#0c141b, #121b22 60%, #0c1114)', 'linear-gradient(#c6d1d8, #dfe5e7 60%, #eceeed)'],
    storm: ['linear-gradient(#07090f, #10141d 60%, #0a0d13)', 'linear-gradient(#b3bcc7, #d0d6dc 60%, #e4e6e7)'],
    sea: ['linear-gradient(#0a1622, #0a2130 55%, #06262f)', 'linear-gradient(#d8e9f0, #c6e0e4 55%, #b5d6d8)'],
    fire: ['linear-gradient(#0f0605, #2a0d06 55%, #5a1e08)', 'linear-gradient(#f4e4d6, #f6d3b6 55%, #f2b98a)'],
    dust: ['linear-gradient(#1d150b, #2c1f0f 55%, #33240f)', 'linear-gradient(#f3e7cd, #efdcb4 55%, #e8cf9c)'],
    glory: ['radial-gradient(90% 60% at 50% 0%, #6b5324, #251a0b 60%, #0e0a06)', 'radial-gradient(90% 60% at 50% 0%, #fff3c8, #faedcf 60%, #f8f3e6)'],
  };
  let front = $state(0);
  let washes = $state(['', '']);
  let shownKey = '';
  $effect(() => {
    const key = `${sky}${dark}`;
    if (key === shownKey) return;
    shownKey = key;
    front = 1 - front;
    washes[front] = sky ? WASH[sky][dark ? 0 : 1] : 'none';
  });

  let canvas: HTMLCanvasElement | undefined = $state();
  $effect(() => {
    const kind = sky;
    const c = canvas;
    if (!c || calm()) return;
    const busy = ['rain', 'storm', 'night', 'fire', 'dust', 'glory', 'sea'].includes(kind);
    const g = c.getContext('2d');
    if (!g) return;
    // Half size: soft things need no more, and it stays cool on a phone.
    const w = (c.width = Math.round(innerWidth / 2));
    const h = (c.height = Math.round(innerHeight / 2));
    g.clearRect(0, 0, w, h);
    if (!busy) return;
    const n = { rain: 90, storm: 130, night: 70, fire: 34, dust: 46, glory: 30, sea: 26 }[kind as 'rain'];
    const bits = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, z: 0.35 + Math.random() * 0.65, p: Math.random() * 6.3 }));
    const ink = dark ? '255 255 255' : '40 60 80';
    let flash = 0;
    let raf = 0;
    let then = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - then < 32 || document.hidden) return;
      const dt = Math.min(0.06, (now - then) / 1000);
      then = now;
      g.clearRect(0, 0, w, h);
      if (kind === 'storm') {
        if (flash <= 0 && Math.random() < dt / 9) flash = 0.5;
        if (flash > 0) {
          g.fillStyle = `rgb(210 225 255 / ${dark ? flash * 0.28 : flash * 0.5})`;
          g.fillRect(0, 0, w, h);
          flash -= dt * 1.4;
        }
      }
      for (const b of bits) {
        b.p += dt;
        if (kind === 'rain' || kind === 'storm') {
          const speed = (kind === 'storm' ? 620 : 420) * b.z;
          b.y += speed * dt;
          b.x -= speed * dt * (kind === 'storm' ? 0.32 : 0.1);
          if (b.y > h) [b.y, b.x] = [-20, Math.random() * w * 1.3];
          g.strokeStyle = `rgb(${ink} / ${0.05 + b.z * 0.13})`;
          g.lineWidth = 0.7;
          g.beginPath();
          g.moveTo(b.x, b.y);
          g.lineTo(b.x + (kind === 'storm' ? 5 : 1.6) * b.z, b.y - 15 * b.z);
          g.stroke();
        } else if (kind === 'night') {
          g.fillStyle = `rgb(${dark ? '255 250 235' : '70 80 120'} / ${(0.25 + 0.3 * Math.sin(b.p * (0.5 + b.z))) * b.z + 0.1})`;
          g.fillRect(b.x, b.y * 0.8, b.z > 0.8 ? 1.4 : 0.9, b.z > 0.8 ? 1.4 : 0.9);
        } else if (kind === 'sea') {
          const y = h * (0.62 + 0.38 * b.z);
          const x = (b.x + b.p * 14 * b.z) % (w + 80) - 40;
          g.strokeStyle = `rgb(${dark ? '150 215 225' : '40 110 125'} / ${0.1 + 0.08 * Math.sin(b.p)})`;
          g.lineWidth = 0.9;
          g.beginPath();
          g.moveTo(x - 26 * b.z, y);
          g.quadraticCurveTo(x, y - 5 * b.z, x + 26 * b.z, y);
          g.stroke();
        } else {
          // Sparks rise, dust drifts across, and glory falls slowly.
          if (kind === 'fire') [b.y, b.x] = [b.y - 46 * b.z * dt, b.x + Math.sin(b.p * 2) * 0.4];
          else if (kind === 'dust') b.x += 34 * b.z * dt;
          else b.y += 9 * b.z * dt;
          if (b.y < -5) [b.y, b.x] = [h + 5, Math.random() * w];
          if (b.y > h + 5) b.y = -5;
          if (b.x > w + 5) b.x = -5;
          g.fillStyle = kind === 'fire' ? `rgb(255 ${120 + 80 * b.z} 50 / ${0.25 + 0.4 * b.z * Math.abs(Math.sin(b.p))})` : kind === 'dust' ? `rgb(${dark ? '225 190 130' : '150 110 50'} / ${0.06 + 0.12 * b.z})` : `rgb(${dark ? '255 225 150' : '190 140 30'} / ${0.12 + 0.3 * Math.abs(Math.sin(b.p))})`;
          g.beginPath();
          g.arc(b.x, b.y, (kind === 'dust' ? 2.2 : 1.1) * b.z, 0, 6.3);
          g.fill();
        }
      }
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      g.clearRect(0, 0, w, h);
    };
  });
  // The page can move with a swipe, so this is kept behind everything instead.
  function toBody(node: HTMLElement) {
    document.body.appendChild(node);
    return { destroy: () => node.remove() };
  }
</script>

<div class="sky" class:on={!!sky} use:toBody aria-hidden="true">
  <div style="background: {washes[0]}" class:on={front === 0}></div>
  <div style="background: {washes[1]}" class:on={front === 1}></div>
  <canvas bind:this={canvas}></canvas>
</div>

<style>
  .sky { position: fixed; inset: 0; z-index: -1; pointer-events: none; opacity: 0; transition: opacity 1.8s ease; }
  .sky.on { opacity: 1; }
  .sky > div { position: absolute; inset: 0; opacity: 0; transition: opacity 2.2s ease; }
  .sky > div.on { opacity: 0.86; }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
</style>
