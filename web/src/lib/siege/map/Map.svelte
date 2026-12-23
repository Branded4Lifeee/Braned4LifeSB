<script lang="ts">
  // Your map: the subjects a person has asked Siege about, as a glowing mind.
  // It grows from the first question to today when it opens, and tapping a
  // subject opens what was said about it.
  import '../studio/studio.css';
  import { onMount } from 'svelte';
  import { t, lang } from '../../i18n/index.svelte';
  import { calm } from '../../motion';
  import { siege } from '../siege.svelte';
  import { grow } from './map';

  let { nameOf, back, show, begin }: { nameOf: (ref: string) => string; back: () => void; show: (conversation: string) => void; begin: () => void } = $props();

  const map = $derived(grow(siege.conversations, nameOf));
  const sparks = $derived(map.clusters.reduce((n, c) => n + c.sparks.length, 0));
  let canvas: HTMLCanvasElement | undefined = $state();
  let picked = $state<number | null>(null);
  let born = 0;
  const TAKES = 5200;

  /** Where the map sits on the canvas: all of it, with a little air. */
  let view = { s: 1, x: 0, y: 0 };
  function fit(w: number, h: number) {
    let [l, r, u, d] = [0, 0, 0, 0];
    for (const c of map.clusters) [l, r, u, d] = [Math.min(l, c.x - c.r * 1.5), Math.max(r, c.x + c.r * 1.5), Math.min(u, c.y - c.r * 1.5), Math.max(d, c.y + c.r * 1.5 + 8)];
    const s = Math.min(1.7, (w - 4) / (r - l || 1), (h - 4) / (d - u || 1));
    view = { s, x: w / 2 - ((l + r) / 2) * s, y: h / 2 - ((u + d) / 2) * s };
  }

  function draw(now: number, still: boolean) {
    const c = canvas?.getContext('2d');
    if (!canvas || !c) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    fit(w, h);
    const { s } = view;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    // Each spark's turn to appear is its place in the order asked, not the days between.
    const order = map.clusters.flatMap((k, i) => k.sparks.map((p, j) => ({ at: p.at, i, j }))).sort((a, b) => a.at - b.at);
    const turn = new Map(order.map((o, n) => [`${o.i}.${o.j}`, n / Math.max(1, order.length)]));
    const age = still ? 2 : (now - born) / TAKES;
    const grown = (i: number, j: number) => Math.max(0, Math.min(1, (age - turn.get(`${i}.${j}`)!) * 7));
    const light = document.documentElement.style.colorScheme === 'light';
    c.globalCompositeOperation = light ? 'multiply' : 'lighter';
    for (const [a, b] of map.joins) {
      const [p, q] = [map.clusters[a], map.clusters[b]];
      const g = Math.min(grown(a, 0), grown(b, 0));
      if (!g) continue;
      const line = c.createLinearGradient(view.x + p.x * s, view.y + p.y * s, view.x + q.x * s, view.y + q.y * s);
      line.addColorStop(0, `rgba(${p.colour},${0.5 * g})`);
      line.addColorStop(1, `rgba(${q.colour},${0.5 * g})`);
      c.strokeStyle = line;
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(view.x + p.x * s, view.y + p.y * s);
      const bend = ((a * 7 + b * 3) % 5) - 2;
      c.quadraticCurveTo(view.x + ((p.x + q.x) / 2 + (q.y - p.y) * 0.09 * bend) * s, view.y + ((p.y + q.y) / 2 - (q.x - p.x) * 0.09 * bend) * s, view.x + q.x * s, view.y + q.y * s);
      c.stroke();
      if (!still) {
        // A thought running along the path.
        const f = ((now / 3800 + a * 0.37 + b * 0.21) % 1 + 1) % 1;
        c.fillStyle = `rgba(${q.colour},${0.8 * g})`;
        c.beginPath();
        c.arc(view.x + (p.x + (q.x - p.x) * f) * s, view.y + (p.y + (q.y - p.y) * f) * s, 1.8, 0, 7);
        c.fill();
      }
    }
    map.clusters.forEach((k, i) => {
      const g = grown(i, 0);
      if (!g) return;
      const dim = picked !== null && picked !== i ? 0.35 : 1;
      const breath = still ? 1 : 1 + Math.sin(now / 1500 + i) * 0.05;
      const x = view.x + k.x * s;
      const y = view.y + k.y * s;
      const r = k.r * s * 1.5 * g * breath;
      const glow = c.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(0, `rgba(${k.colour},${0.42 * dim})`);
      glow.addColorStop(1, `rgba(${k.colour},0)`);
      c.fillStyle = glow;
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
      k.sparks.forEach((p, j) => {
        const e = grown(i, j);
        if (!e) return;
        const px = x + p.x * s;
        const py = y + p.y * s;
        c.strokeStyle = `rgba(${k.colour},${0.3 * e * dim})`;
        c.lineWidth = 0.8;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(px, py);
        c.stroke();
        c.fillStyle = `rgba(${k.colour},${(p.kind === 'question' ? 1 : 0.75) * e * dim})`;
        c.beginPath();
        // Each one flashes a little as it is born.
        c.arc(px, py, p.r * Math.max(0.7, s) * (1 + Math.sin(Math.min(1, e) * Math.PI) * 0.9), 0, 7);
        c.fill();
      });
    });
    c.globalCompositeOperation = 'source-over';
    c.textAlign = 'center';
    c.font = `600 12.5px ${getComputedStyle(canvas).fontFamily}`;
    c.fillStyle = getComputedStyle(canvas).color;
    map.clusters.forEach((k, i) => {
      c.globalAlpha = grown(i, 0) * (picked !== null && picked !== i ? 0.4 : 1);
      if (map.clusters.length <= 14 || k.r > 40 || picked === i) c.fillText(k.name, view.x + k.x * s, view.y + (k.y + k.r) * s + 15);
    });
    c.globalAlpha = 1;
  }

  function tap(e: MouseEvent) {
    const box = canvas!.getBoundingClientRect();
    const x = (e.clientX - box.left - view.x) / view.s;
    const y = (e.clientY - box.top - view.y) / view.s;
    let best: number | null = null;
    let near = Infinity;
    map.clusters.forEach((k, i) => {
      const d = Math.hypot(k.x - x, k.y - y);
      if (d < k.r + 18 && d < near) [best, near] = [i, d];
    });
    picked = best === picked ? null : best;
  }

  const replay = () => (born = performance.now());
  onMount(() => {
    const still = calm();
    replay();
    let frame = 0;
    const loop = (now: number) => {
      draw(now, still);
      frame = still ? 0 : requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    if (!still) return () => cancelAnimationFrame(frame);
    const stop = $effect.root(() => {
      $effect(() => {
        void picked;
        draw(0, true);
      });
    });
    return stop;
  });

  const talk = (id: string) => siege.conversations.find((c) => c.id === id);
  const day = (ms: number) => new Date(ms).toLocaleDateString(lang.code, { day: 'numeric', month: 'short' });
</script>

<div class="studio">
  <button class="backlink" onclick={back}>‹ {t('Back')}</button>
  <h3>{t('Your map')}</h3>
  {#if map.clusters.length}
    <canvas bind:this={canvas} onclick={tap} aria-hidden="true"></canvas>
    {#if picked !== null && map.clusters[picked]}
      {@const k = map.clusters[picked]}
      <section style:--k="rgb({k.colour})">
        <h4>{k.name}</h4>
        <ul>{#each k.of as id (id)}{@const c = talk(id)}{#if c}<li><button onclick={() => show(id)}><span>{c.title}</span><small>{day(c.at)}</small></button></li>{/if}{/each}</ul>
      </section>
    {:else}
      <p class="soft">{t('{n} subjects and {all} sparks so far. Every new subject you ask about grows a new one. Tap one to open it.', { n: map.clusters.length, all: sparks })}</p>
      <!-- The same map as a list, for those who cannot see or tap the picture. -->
      <ul class="names">{#each map.clusters as k, i (i)}<li><button style:--k="rgb({k.colour})" onclick={() => (picked = i)}>{k.name}</button></li>{/each}</ul>
      <div class="pills"><button onclick={replay}>{t('Watch it grow again')}</button></div>
    {/if}
  {:else}
    <p class="say">{t('Your map is empty. Ask Siege something and the first subject begins to grow.')}</p>
    <button class="main" onclick={begin}>{t('Ask Siege')}</button>
  {/if}
</div>

<style>
  canvas { width: 100%; height: clamp(300px, 52vh, 480px); font-family: var(--ui-font); color: var(--text); cursor: pointer; touch-action: manipulation; }
  section { display: grid; gap: var(--space-2); padding: var(--space-4); border-radius: 22px; background: radial-gradient(120% 140% at 0% 0%, color-mix(in srgb, var(--k) 30%, transparent), color-mix(in srgb, var(--k) 6%, transparent) 70%); }
  ul { list-style: none; margin: 0; padding: 0; }
  li button { display: flex; justify-content: space-between; gap: var(--space-3); width: 100%; min-height: 48px; align-items: center; border: 0; background: none; color: var(--text); font: inherit; text-align: left; cursor: pointer; }
  small { flex: none; color: var(--muted); }
  .names { display: flex; flex-wrap: wrap; gap: 8px; }
  .names button { min-height: 40px; width: auto; padding: 0 14px; border-radius: 999px; background: color-mix(in srgb, var(--k) 20%, transparent); }
</style>
