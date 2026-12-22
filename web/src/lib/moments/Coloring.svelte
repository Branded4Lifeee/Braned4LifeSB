<script lang="ts">
  // Coloring pages: the old engravings, lightened, with the color laid under
  // the lines so they always stay clean. Save it or print it blank.
  import { t, msg } from '../i18n/index.svelte';
  import { allEngravings, type Book, type Engraving } from '../data';
  import type { Place } from '../settings.svelte';
  import { at } from '../base';
  import { sharePicture } from '../picture';
  import { MOMENTS } from './moments';

  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
  const COLORS: [string, string][] = [['#c0392b', msg('Red')], ['#e67e22', msg('Orange')], ['#f1c40f', msg('Yellow')], ['#6ab04c', msg('Green')], ['#1f7a5c', msg('Dark green')], ['#5dade2', msg('Sky blue')], ['#2e5aa8', msg('Blue')], ['#7d5ba6', msg('Purple')], ['#e29ac0', msg('Pink')], ['#d8a47f', msg('Tan')], ['#8b5a2b', msg('Brown')], ['#8d8d8d', msg('Gray')]];
  let list: Engraving[] = $state([]);
  let page: Engraving | null = $state(null);
  let color = $state(COLORS[1][0]);
  let size = $state(26);
  let erase = $state(false);
  let paint: HTMLCanvasElement | undefined = $state();
  let lines: HTMLCanvasElement | undefined = $state();
  let strokes: { color: string; size: number; erase: boolean; points: [number, number][] }[] = $state.raw([]);
  let failed = $state(false);

  allEngravings().then((all) => (list = MOMENTS.coloring.map((n) => all.find((a) => a.n === n)).filter((a): a is Engraving => !!a)), () => {});

  $effect(() => {
    const art = page;
    const [a, b] = [paint, lines];
    if (!art || !a || !b) return;
    strokes = [];
    failed = false;
    let gone = false;
    const img = new Image();
    img.onload = () => {
      if (gone) return;
      const scale = Math.min(2, 1500 / img.width);
      const [w, h] = [Math.round(img.width * scale), Math.round(img.height * scale)];
      for (const c of [a, b]) {
        c.width = w;
        c.height = h;
      }
      const c = b.getContext('2d', { willReadFrequently: true })!;
      c.drawImage(img, 0, 0, w, h);
      // Mid greys lift to paper; only the darker cuts stay as lines.
      const d = c.getImageData(0, 0, w, h);
      for (let i = 0; i < d.data.length; i += 4) {
        const grey = d.data[i] * 0.3 + d.data[i + 1] * 0.59 + d.data[i + 2] * 0.11;
        const v = Math.min(255, 38 + Math.pow(Math.min(1, grey / 178), 0.95) * 220);
        d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
      }
      c.putImageData(d, 0, 0);
      redraw();
    };
    img.onerror = () => !gone && (failed = true);
    img.src = at(`data/${art.image}`);
    return () => (gone = true);
  });

  function trace(c: CanvasRenderingContext2D, s: (typeof strokes)[number], from = 0) {
    c.strokeStyle = s.erase ? '#fff' : s.color;
    c.lineWidth = s.size;
    c.lineCap = c.lineJoin = 'round';
    c.beginPath();
    const p = s.points;
    c.moveTo(...p[Math.max(0, from - 1)]);
    for (let i = Math.max(1, from); i < p.length; i++) c.lineTo(...p[i]);
    if (p.length === 1) c.lineTo(p[0][0] + 0.1, p[0][1]);
    c.stroke();
  }
  function redraw() {
    const c = paint?.getContext('2d');
    if (!c || !paint) return;
    c.fillStyle = '#fff';
    c.fillRect(0, 0, paint.width, paint.height);
    for (const s of strokes) trace(c, s);
  }
  let now: (typeof strokes)[number] | null = null;
  const spot = (e: PointerEvent): [number, number] => {
    const r = paint!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * paint!.width, ((e.clientY - r.top) / r.height) * paint!.height];
  };
  function down(e: PointerEvent) {
    if (!e.isPrimary) return;
    lines!.setPointerCapture(e.pointerId);
    now = { color, size: size * (paint!.width / paint!.getBoundingClientRect().width), erase, points: [spot(e)] };
    trace(paint!.getContext('2d')!, now);
  }
  function move(e: PointerEvent) {
    if (!now || !e.isPrimary) return;
    const from = now.points.length;
    for (const p of e.getCoalescedEvents?.() ?? [e]) now.points.push(spot(p));
    trace(paint!.getContext('2d')!, now, from);
  }
  function up() {
    if (now) strokes = [...strokes, now];
    now = null;
  }
  async function save() {
    if (!paint || !lines || !page) return;
    const out = document.createElement('canvas');
    out.width = paint.width;
    out.height = paint.height;
    const c = out.getContext('2d')!;
    c.drawImage(paint, 0, 0);
    c.globalCompositeOperation = 'multiply';
    c.drawImage(lines, 0, 0);
    const blob = await new Promise<Blob | null>((r) => out.toBlob(r, 'image/png'));
    if (blob) await sharePicture(blob, page.title);
  }
</script>

{#if page}
  {@const art = page}
  <button class="link" onclick={() => (page = null)}>{t('All the pages')}</button>
  <h2 lang="en">{art.title}</h2>
  {#if failed}<p role="alert">{t('This picture could not be loaded.')}</p>{/if}
  <div class="sheet">
    <canvas bind:this={paint}></canvas>
    <canvas class="lines" bind:this={lines} aria-label={art.title} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}></canvas>
  </div>
  <div class="tools">
    <div class="colors" role="group" aria-label={t('Color')}>
      {#each COLORS as [c, name] (c)}<button style="--c: {c}" aria-label={t(name)} aria-pressed={color === c && !erase} onclick={() => ((color = c), (erase = false))}></button>{/each}
    </div>
    <div class="brush">
      <input type="range" min="6" max="70" bind:value={size} aria-label={t('Brush')} />
      <div class="chips">
        <button aria-pressed={erase} onclick={() => (erase = !erase)}>{t('Eraser')}</button>
        <button disabled={!strokes.length} onclick={() => { strokes = strokes.slice(0, -1); redraw(); }}>{t('Undo')}</button>
      </div>
    </div>
  </div>
  <div class="chips after">
      <button onclick={save}>{t('Save')}</button>
      <button onclick={() => print()}>{t('Print')}</button>
      <button onclick={() => go({ book: art.book, chapter: art.chapter, verse: art.from })}>{t('Read the story')}</button>
  </div>
{:else}
  <p class="intro">{t('Pick a picture. Color it here, or print it for the table.')}</p>
  <div class="grid">
    {#each list as a (a.n)}
      <button onclick={() => ((page = a), scrollTo({ top: 0, behavior: 'instant' }))}><img src={at(`data/${a.image}`)} alt="" loading="lazy" decoding="async" /><span lang="en">{a.title}</span></button>
    {/each}
  </div>
{/if}

<style>
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: var(--space-3); }
  .grid button { padding: 0 0 10px; overflow: hidden; border: 1px solid color-mix(in srgb, var(--accent) 14%, var(--line)); border-radius: 18px; background: var(--surface); color: var(--text); font: inherit; cursor: pointer; }
  .grid img { width: 100%; aspect-ratio: 4 / 5; object-fit: cover; filter: grayscale(1) contrast(1.15) brightness(1.35); }
  .grid span { display: block; padding: 6px 10px 0; font: 1rem / 1.25 var(--reading-font); }
  .sheet { position: relative; border-radius: 12px; overflow: hidden; background: #fff; box-shadow: var(--elev-2); }
  canvas { display: block; width: 100%; }
  .lines { position: absolute; inset: 0; height: 100%; mix-blend-mode: multiply; touch-action: none; cursor: crosshair; }
  .tools { position: sticky; bottom: calc(84px + env(safe-area-inset-bottom, 0px)); margin-top: var(--space-3); padding: var(--space-3); border-radius: 18px; border: 1px solid var(--line); background: var(--raised); box-shadow: var(--elev-2); }
  .colors { display: flex; gap: 4px; overflow-x: auto; scrollbar-width: none; padding: 3px; }
  .colors button { flex: none; width: 44px; height: 44px; border: 4px solid var(--raised); border-radius: 50%; background: var(--c); cursor: pointer; }
  .colors button[aria-pressed='true'] { box-shadow: 0 0 0 2px var(--accent); }
  .brush { display: flex; align-items: center; gap: var(--space-3); }
  .brush .chips { flex-wrap: nowrap; margin: 4px 0 0; }
  .after { margin-top: var(--space-3) !important; }
  input { flex: 1; min-width: 0; min-height: 44px; accent-color: var(--accent); }
  @media print { .link, .tools, .chips, h2 { display: none !important; } .sheet { box-shadow: none; } .sheet canvas { max-height: 95vh; width: auto; margin: 0 auto; } }
</style>
