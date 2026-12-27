<script lang="ts">
  // Walk the painting: the picture moves from one detail to the next while a
  // voice tells what is there and what the painter added (notes/SIGHT.md).
  import { onDestroy } from 'svelte';
  import { host, named, put, recall, t, tongue } from '../host';
  import list from '../content/paintings.json';
  import Pic from '../parts/Pic.svelte';
  import Ref from '../parts/Ref.svelte';

  type Painting = { id: string; ref: string; t: string; by: string; year: string; stops: { at: number[]; x: string; added?: boolean; s?: number }[]; size: number[]; long?: number };
  const all = list as Painting[];
  const PART: [string, string[]][] = [
    [t('Old Testament'), ['GEN', 'EXO', 'DEU', 'JDG', '1KI', 'EST']],
    [t('The birth of Jesus'), ['LUK 1', 'LUK 2', 'MAT 2']],
    [t('His life'), ['MAT 3', 'MRK 1', 'MAT 4', 'MAT 9', 'MAT 7', 'JHN 2', 'JHN 4', 'JHN 9', 'LUK 18', 'LUK 10', 'MRK 4', 'JHN 6', 'MRK 6', 'JHN 8', 'MRK 10']],
    [t('The cross and after'), []],
  ];
  const partOf = (p: Painting) => {
    const at = p.ref.split(':')[0];
    const n = PART.findIndex(([, w]) => w.includes(at) || w.includes(at.split(' ')[0]));
    return n < 0 ? PART.length - 1 : n;
  };
  let seen = $state<string[]>(recall('paintings', []));
  let open = $state.raw<Painting | null>(null);
  let stop = $state(0);
  let going = $state(false);
  let free = $state(false);
  let loaded = $state(false);
  let quiet = $state(false);
  let box = $state({ w: 0, h: 0 });
  /** Where the picture is: its size and its top left corner on the stage. */
  let at = $state({ k: 1, x: 0, y: 0 });
  let sound: HTMLAudioElement | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const said = $derived(open?.stops[stop]);

  const whole = $derived(open && box.w ? Math.min(box.w / open.size[0], box.h / open.size[1]) : 1);
  /** Keeps the picture over the stage, or in its middle where it is smaller. */
  function held(k: number, x: number, y: number) {
    const [w, h] = [open!.size[0] * k, open!.size[1] * k];
    return { k, x: w <= box.w ? (box.w - w) / 2 : Math.min(0, Math.max(box.w - w, x)), y: h <= box.h ? (box.h - h) / 2 : Math.min(0, Math.max(box.h - h, y)) };
  }
  function look(n: number) {
    if (!open || !box.w) return;
    const [x, y, w] = open.stops[n].at;
    const k = w >= 1 ? whole : Math.max(whole, box.w / (w * open.size[0]));
    at = held(k, box.w / 2 - x * open.size[0] * k, box.h / 2 - y * open.size[1] * k);
  }
  $effect(() => {
    void [box.w, box.h];
    if (open && !free) look(stop);
  });
  function wait(ms: number, then: () => void) {
    if (timer) clearTimeout(timer);
    timer = setTimeout(then, ms);
  }
  function rest() {
    if (timer) clearTimeout(timer);
    going = false;
    sound?.pause();
    host.awake(false);
  }
  function read() {
    // Without the voice: long enough to read it, and to look.
    if (going && !sound) wait(2600 + open!.stops[stop].x.length * 62, next);
  }
  function next() {
    if (!open) return;
    if (stop < open.stops.length - 1) {
      stop++;
      read();
    } else end();
  }
  function end() {
    rest();
    free = true;
    look(0);
    if (!seen.includes(open!.id)) put('paintings', (seen = [...seen, open!.id]));
  }
  let turn = 0;
  async function start(p: Painting) {
    const mine = ++turn;
    open = p;
    stop = 0;
    free = loaded = false;
    going = true;
    sound = null;
    host.awake(true);
    if (p.long) {
      const src = await host.sight(`painting-${p.id}.mp3`);
      if (open !== p || mine !== turn) return;
      if (!src) return read();
      const a = (sound = new Audio(src));
      a.muted = quiet;
      a.ontimeupdate = () => {
        if (sound !== a || free) return;
        const n = p.stops.filter((s) => a.currentTime >= (s.s ?? 0) - 0.5).length - 1;
        if (n > stop) stop = n;
      };
      a.onended = () => sound === a && end();
      a.onerror = () => sound === a && ((sound = null), read());
      if (going) a.play().catch(() => (going = false));
    } else read();
  }
  function go(n: number) {
    if (!open) return;
    if (n >= open.stops.length) return end();
    free = false;
    stop = Math.max(0, n);
    if (sound) sound.currentTime = open.stops[stop].s ?? 0;
    read();
  }
  function toggle() {
    if (going) return rest();
    if (free) go(0);
    going = true;
    host.awake(true);
    if (sound) void sound.play().catch(() => (going = false));
    else read();
  }
  function shut() {
    rest();
    sound = null;
    open = null;
  }
  onDestroy(rest);

  // Fingers: one moves it, two make it larger.
  const fingers = new Map<number, { x: number; y: number }>();
  let dragging = $state(false);
  function down(e: PointerEvent) {
    if (!free) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    dragging = true;
  }
  function zoom(x: number, y: number, by: number) {
    const k = Math.min(whole * 9, Math.max(whole, at.k * by));
    at = held(k, x - ((x - at.x) * k) / at.k, y - ((y - at.y) * k) / at.k);
  }
  function move(e: PointerEvent) {
    const was = fingers.get(e.pointerId);
    if (!was || !free) return;
    const now = { x: e.offsetX, y: e.offsetY };
    const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
    if (other) {
      const far = (p: { x: number; y: number }) => Math.max(20, Math.hypot(p.x - other.x, p.y - other.y));
      zoom((now.x + other.x) / 2, (now.y + other.y) / 2, far(now) / far(was));
    } else at = held(at.k, at.x + now.x - was.x, at.y + now.y - was.y);
    fingers.set(e.pointerId, now);
  }
  function up(e: PointerEvent) {
    fingers.delete(e.pointerId);
    dragging = fingers.size > 0;
  }
  function keys(e: KeyboardEvent) {
    if (!open) return;
    if (e.key === 'Escape') shut();
    else if (e.key === 'ArrowRight') go(stop + 1);
    else if (e.key === 'ArrowLeft') go(stop - 1);
    else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) e.preventDefault(), toggle();
  }
  const after = $derived(open ? all[(all.indexOf(open) + 1) % all.length] : null);
</script>

<svelte:window onkeydown={keys} />

<p class="lead">{t('Stand in front of a painting and be shown what is in it: the faces, the hands, and what the painter added that the Bible does not say.')}</p>
<p class="note">{t('{n} of {of} seen', { n: seen.length, of: all.length })}</p>
{#each PART as [title], n}
  <h3 aria-level="2">{title}</h3>
  <div class="wall">
    {#each all.filter((p) => partOf(p) === n) as p (p.id)}
      <button class:seen={seen.includes(p.id)} onclick={() => start(p)}><Pic name="painting-{p.id}-s.webp" alt="" size={p.size} /><span><strong lang={tongue()}>{p.t}</strong>{named(p.ref)}</span></button>
    {/each}
  </div>
{/each}
<p class="note">{t('Paintings: The Metropolitan Museum of Art, New York. Public domain.')}</p>

{#if open}
  <div class="full" role="dialog" aria-modal="true" aria-label={open.t}>
    <button class="shut" aria-label={t('Close')} onclick={shut}>✕</button>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="stage" class:free class:calm={host.calm} bind:clientWidth={box.w} bind:clientHeight={box.h} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onwheel={(e) => free && (e.preventDefault(), zoom(e.offsetX, e.offsetY, e.deltaY < 0 ? 1.15 : 0.87))}>
      {#key open.id}
        <div class="canvas" class:dragging class:loaded style="width:{open.size[0]}px;height:{open.size[1]}px;transform:translate({at.x}px,{at.y}px) scale({at.k})"><Pic name="painting-{open.id}.webp" alt="{open.t}, {open.by}" size={open.size} ready={() => (loaded = true)} /></div>
      {/key}
    </div>
    <div class="words">
      {#if free}
        <h2 lang={tongue()}>{open.t}</h2>
        <p class="who">{open.by}, {open.year}</p>
        <p class="note">{t('Now look for yourself. Move it with one finger, and use two to come closer.')}</p>
        <Ref at={open.ref} />
        <div class="line even"><button class="btn soft" onclick={toggle}>{t('Again')}</button>{#if after}<button class="btn" onclick={() => start(after)}>{t('Next painting')}</button>{/if}</div>
      {:else}
        {#key stop}<div class="say"><span class="tag" class:added={said?.added}>{said?.added ? t('The painter added this') : stop === 0 ? `${open.by}, ${open.year}` : named(open.ref)}</span><p lang={tongue()} aria-live="polite">{said?.x}</p></div>{/key}
        <div class="run">
          <button onclick={toggle} aria-label={going ? t('Pause') : t('Play')}><svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true"><path d={going ? 'M7 5h4v14H7z M13 5h4v14h-4z' : 'M8 5l12 7-12 7z'} /></svg></button>
          <span class="dots">{#each open.stops as _, n}<button class:on={n === stop} class:past={n < stop} aria-label={t('Stop {n}', { n: n + 1 })} onclick={() => go(n)}><i></i></button>{/each}</span>
          {#if open.long}<button onclick={() => { quiet = !quiet; if (sound) sound.muted = quiet; }} aria-pressed={quiet} aria-label={t('Voice off')}><svg class="ln" viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d={quiet ? 'M5 10v4h3l4 4V6L8 10z M16 10l4 4 M20 10l-4 4' : 'M5 10v4h3l4 4V6L8 10z M15.500 9.500a4 4 0 0 1 0 5 M18 7a8 8 0 0 1 0 10'} /></svg></button>{/if}
          <button onclick={() => go(stop + 1)} aria-label={t('Next')}><svg class="ln" viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>
        </div>
      {/if}
    </div>
  </div>
{/if}

<style>
  .wall { columns: 2; column-gap: 10px; margin: var(--space-3) calc(-0.5 * var(--space-5)) var(--space-5); }
  .wall button { position: relative; display: block; width: 100%; padding: 0; margin: 0 0 10px; border: 0; border-radius: 6px; overflow: hidden; background: #1b1610; color: #f6ecd8; font: inherit; text-align: start; cursor: pointer; break-inside: avoid; box-shadow: 0 0 0 1px #6d5222, 0 10px 24px rgb(0 0 0 / 0.35); }
  .wall button.seen { box-shadow: 0 0 0 2px #d9a441, 0 10px 24px rgb(0 0 0 / 0.35); }
  .wall span { position: absolute; inset: auto 0 0; padding: 48px 12px 10px; font-size: 0.82rem; color: #ddcfb6; background: linear-gradient(to top, rgb(8 6 4 / 0.94), transparent); }
  .wall strong { display: block; font-family: var(--reading-font); font-size: 1.05rem; font-weight: 600; line-height: 1.15; color: #f6ecd8; }
  .full { grid-template-rows: minmax(0, 1fr) auto; overflow: hidden; background: #060504; }
  .stage { position: relative; overflow: hidden; }
  .stage.free { touch-action: none; cursor: grab; }
  .canvas { position: absolute; top: 0; left: 0; transform-origin: 0 0; transition: transform 2.6s cubic-bezier(0.45, 0.05, 0.2, 1), opacity 1.2s; opacity: 0; pointer-events: none; will-change: transform; }
  .canvas.loaded { opacity: 1; }
  .free .canvas { transition-duration: 1.2s; }
  .canvas.dragging, .calm .canvas { transition: opacity 0.4s; }
  .words { min-height: 236px; padding: var(--space-4) var(--space-5) max(var(--space-4), env(safe-area-inset-bottom)); background: linear-gradient(#0d0a07, #060504); max-width: 760px; width: 100%; margin: 0 auto; display: grid; align-content: space-between; }
  :global(.pg.rm) .words h2 { font-family: var(--reading-font); font-size: 1.7rem; line-height: 1.1; margin: 0; padding: 0; border: 0; text-transform: none; letter-spacing: 0; color: #f6ecd8; }
  .words .who { margin: 4px 0 0; color: #e8c37a; }
  .words .note { color: #b9a988; margin: 6px 0; }
  .words :global(blockquote) { color: #ddcfb6; font-size: 1rem; }
  .say { animation: come 0.9s var(--ease-out) both; }
  .say p { margin: 6px 0 var(--space-3); font-family: var(--reading-font); font-size: clamp(1.12rem, 4.8vw, 1.4rem); line-height: 1.42; text-wrap: pretty; }
  .tag { font-size: 0.86rem; font-weight: 600; color: #e8c37a; }
  .tag.added { padding: 3px 12px; border-radius: 99px; background: #e8c37a; color: #241806; }
  .run { display: flex; align-items: center; gap: 4px; }
  .run button { display: grid; place-items: center; min-width: 48px; height: 48px; padding: 0; border: 0; background: none; color: #f6ecd8; cursor: pointer; }
  .dots { flex: 1; display: flex; }
  .dots button { flex: 1; min-width: 0; padding: 0 3px; }
  .dots i { display: block; width: 100%; height: 4px; border-radius: 9px; background: rgb(246 236 216 / 0.22); }
  .dots .past i, .dots .on i { background: #e8c37a; }
  @keyframes come { from { opacity: 0; transform: translateY(14px); } }
  @media (min-width: 720px) { .wall { columns: 3; margin-inline: 0; } }
  @media (prefers-reduced-motion: reduce) { .say { animation: none; } }
</style>
