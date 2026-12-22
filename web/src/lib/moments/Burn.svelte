<script lang="ts">
  // Burn it: write what you want to let go of, and it turns to embers. The
  // words are only ever in this field and on the canvas: never saved, never sent.
  import { t } from '../i18n/index.svelte';
  import { onDestroy } from 'svelte';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { needsUrgentHelp } from '../feelings';
  import { calm } from '../motion';
  import HelpFirst from './HelpFirst.svelte';
  import Stage from './Stage.svelte';
  import Words from './Words.svelte';

  let { books, close, go, country = null }: { books: Book[]; close: () => void; go: (p: Place) => void; country?: string | null } = $props();
  let text = $state('');
  let part: 'write' | 'burning' | 'gone' = $state('write');
  let canvas: HTMLCanvasElement | undefined = $state();
  const urgent = $derived(needsUrgentHelp(text));
  let wasUrgent = $state(false);
  let frame = 0;
  onDestroy(() => cancelAnimationFrame(frame));

  /** The words on lines that fit, drawn once. */
  function letters(w: number, h: number, scale: number): HTMLCanvasElement {
    const page = document.createElement('canvas');
    page.width = w * scale;
    page.height = h * scale;
    const c = page.getContext('2d', { willReadFrequently: true })!;
    c.scale(scale, scale);
    c.fillStyle = '#f6eee2';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let size = 34; size >= 12; size -= 2) {
      c.font = `${size}px Spectral, Georgia, serif`;
      const rows: string[] = [];
      for (const para of text.trim().split('\n')) {
        let row = '';
        for (const word of para.split(/\s+/)) {
          const next = row ? `${row} ${word}` : word;
          if (row && c.measureText(next).width > w - 56) {
            rows.push(row);
            row = word;
          } else row = next;
        }
        rows.push(row);
      }
      if (rows.length * size * 1.4 > h * 0.7 && size > 12) continue;
      rows.forEach((r, i) => c.fillText(r, w / 2, h / 2 + (i - (rows.length - 1) / 2) * size * 1.4, w - 40));
      break;
    }
    return page;
  }

  function burn() {
    if (!text.trim()) return;
    wasUrgent = urgent;
    part = 'burning';
    if (calm()) {
      text = '';
      frame = requestAnimationFrame(() => (part = 'gone'));
      return;
    }
    requestAnimationFrame(() => {
      if (!canvas) return;
      const [w, h] = [canvas.clientWidth, canvas.clientHeight];
      const scale = Math.min(2, devicePixelRatio || 1);
      canvas.width = w * scale;
      canvas.height = h * scale;
      const page = letters(w, h, scale);
      text = '';
      const c = canvas.getContext('2d')!;
      c.scale(scale, scale);
      // An ember for each bit of ink, lit when the fire line reaches it.
      const px = page.getContext('2d')!.getImageData(0, 0, page.width, page.height).data;
      const ink: [number, number][] = [];
      const gap = Math.round(3 * scale);
      for (let y = 0; y < page.height; y += gap) for (let x = 0; x < page.width; x += gap) if (px[(y * page.width + x) * 4 + 3] > 110) ink.push([x / scale, y / scale]);
      const keep = Math.max(1, Math.ceil(ink.length / 2600));
      const embers = ink
        .filter((_, i) => i % keep === 0)
        .map(([x, y]) => ({ x, y, vx: (Math.random() - 0.5) * 34, vy: -30 - Math.random() * 90, wave: Math.random() * 6, size: 0.8 + Math.random() * 1.8, life: 1.1 + Math.random() * 1.7 }));
      const top = Math.min(...ink.map((p) => p[1]), h / 2) - 24;
      const bottom = Math.max(...ink.map((p) => p[1]), h / 2) + 24;
      const edge = (x: number, now: number) => Math.sin(x / 23 + now * 2.1) * 9 + Math.sin(x / 9 - now * 3) * 4;
      const start = performance.now();
      const DURATION = 3.4;
      navigator.vibrate?.(30);
      const draw = (at: number) => {
        const now = (at - start) / 1000;
        const line = bottom - ((bottom - top) * now) / DURATION;
        c.clearRect(0, 0, w, h);
        if (now < DURATION) {
          // What has not burned yet, down to a ragged edge.
          c.save();
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(w, 0);
          for (let x = w; x >= -8; x -= 8) c.lineTo(x, line + edge(x, now));
          c.closePath();
          c.clip();
          c.drawImage(page, 0, 0, w, h);
          c.restore();
        }
        c.globalCompositeOperation = 'lighter';
        let alive = now < DURATION;
        for (const e of embers) {
          const lit = ((bottom - e.y) / (bottom - top)) * DURATION;
          const age = now - lit;
          if (age < 0) {
            alive = true;
            continue;
          }
          if (age > e.life) continue;
          alive = true;
          const k = age / e.life;
          const x = e.x + e.vx * age + Math.sin(age * 3 + e.wave) * 7;
          const y = e.y + e.vy * age;
          c.globalAlpha = 1 - k;
          c.fillStyle = k < 0.25 ? '#ffe9b8' : k < 0.6 ? '#ff9a3d' : '#b8390e';
          c.beginPath();
          c.arc(x, y, e.size * (1 - k * 0.5), 0, 7);
          c.fill();
        }
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'source-over';
        if (alive) frame = requestAnimationFrame(draw);
        else part = 'gone';
      };
      frame = requestAnimationFrame(draw);
    });
  }
</script>

<Stage label={t('Burn it')} {close}>
  {#if part === 'write'}
    <div class="page">
      <HelpFirst {country} open={urgent} />
      <h1>{t('What do you want to let go of?')}</h1>
      <p>{t('A worry, a shame, an old anger. It is never saved or sent.')}</p>
      <textarea bind:value={text} maxlength="600" aria-label={t('What do you want to let go of?')} autocomplete="off" spellcheck="false"></textarea>
      <button class="pill main" disabled={!text.trim()} onclick={burn}>{t('Burn it')}</button>
    </div>
  {:else if part === 'burning'}
    <canvas bind:this={canvas} aria-hidden="true"></canvas>
  {:else}
    <div class="page gone">
      {#if wasUrgent}<HelpFirst {country} open />{/if}
      <h1>{t('It is gone.')}</h1>
      <Words ref="1PE 5:7" {books} {go} big />
      <button class="pill" onclick={() => (part = 'write')}>{t('Write another')}</button>
    </div>
  {/if}
</Stage>

<style>
  .page { position: relative; flex: 1; display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 620px; margin: 0 auto; padding: calc(72px + env(safe-area-inset-top, 0px)) 22px calc(28px + env(safe-area-inset-bottom, 0px)); overflow-y: auto; }
  h1 { margin: 12px 0 0; font: 400 clamp(1.8rem, 7vw, 2.6rem) / 1.15 var(--reading-font); }
  p { margin: 0; color: var(--soft); }
  textarea { flex: 1; min-height: 170px; padding: 18px; border-radius: 18px; border: 1px solid rgb(220 179 106 / 0.35); background: rgb(255 255 255 / 0.04); color: var(--ink); font: 1.25rem / 1.6 var(--reading-font); resize: none; }
  .pill:disabled { opacity: 0.4; }
  canvas { position: relative; flex: 1; width: 100%; min-height: 0; }
  .gone { justify-content: center; animation: up 1200ms var(--ease-out) both; }
  @keyframes up { from { opacity: 0; transform: translateY(20px); } }
  @media (prefers-reduced-motion: reduce) { .gone { animation: none; } }
</style>
