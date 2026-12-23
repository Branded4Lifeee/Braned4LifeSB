<script lang="ts">
  // A sheet to write or draw on, with a finger, a pen or a mouse. The strokes
  // are kept as points on a sheet 1000 wide, so they redraw sharp at any size.
  import { onMount, untrack } from 'svelte';
  export interface Stroke { c: string; w: number; p: number[] }
  let { strokes = $bindable(), high = 500, ink = '#1c1814', size = 6, label, ruled = false, locked = false, onlift }: { strokes: Stroke[]; high?: number; ink?: string; size?: number; label: string; ruled?: boolean; locked?: boolean; onlift?: () => void } = $props();
  let canvas: HTMLCanvasElement;
  let now: Stroke | null = null;
  function paint() {
    const c = canvas?.getContext('2d');
    if (!c) return;
    const k = Math.min(2.5, devicePixelRatio), W = canvas.clientWidth;
    if (!W) return;
    const want = Math.round(W * k);
    if (canvas.width !== want) { canvas.width = want; canvas.height = Math.round((want * high) / 1000); }
    c.setTransform(want / 1000, 0, 0, want / 1000, 0, 0);
    c.clearRect(0, 0, 1000, high);
    if (ruled) { c.strokeStyle = '#d8c8a6'; c.lineWidth = 2; for (let y = 120; y < high; y += 120) { c.beginPath(); c.moveTo(30, y); c.lineTo(970, y); c.stroke(); } }
    for (const s of strokes) line(c, s);
    if (now) line(c, now);
  }
  const at = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); return [Math.round(((e.clientX - r.left) / r.width) * 1000), Math.round(((e.clientY - r.top) / r.width) * 1000)]; };
  function down(e: PointerEvent) {
    if (locked || (now && !e.isPrimary)) return;
    canvas.setPointerCapture(e.pointerId);
    now = { c: ink, w: size, p: at(e) };
    paint();
  }
  function move(e: PointerEvent) {
    if (!now || !e.buttons) return;
    for (const x of e.getCoalescedEvents?.() ?? [e]) {
      const [a, b] = at(x), n = now.p.length;
      if (Math.hypot(a - now.p[n - 2], b - now.p[n - 1]) > 3) now.p.push(a, b);
    }
    paint();
  }
  function up() {
    if (!now) return;
    strokes = [...strokes, now];
    now = null;
    onlift?.();
  }
  $effect(() => { void strokes; void high; untrack(paint); });
  onMount(() => { const o = new ResizeObserver(paint); o.observe(canvas); return () => o.disconnect(); });
</script>

<script module lang="ts">
  /** One stroke, rounded through its points. */
  export function line(c: CanvasRenderingContext2D, s: { c: string; w: number; p: number[] }) {
    c.strokeStyle = c.fillStyle = s.c;
    c.lineWidth = s.w;
    c.lineCap = c.lineJoin = 'round';
    const p = s.p;
    c.beginPath();
    if (p.length < 4) { c.arc(p[0], p[1], s.w / 2, 0, 7); c.fill(); return; }
    c.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length - 2; i += 2) c.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
    c.lineTo(p.at(-2)!, p.at(-1)!);
    c.stroke();
  }
</script>

<canvas bind:this={canvas} style="aspect-ratio:1000/{high}" class:locked aria-label={label} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}></canvas>

<style>
  canvas { display: block; width: 100%; border-radius: 16px; background: #fbf4e4; box-shadow: var(--elev-1); touch-action: none; cursor: crosshair; }
  .locked { touch-action: auto; cursor: default; }
</style>
