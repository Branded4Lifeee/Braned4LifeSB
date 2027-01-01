<script lang="ts">
  // The verse art studio: a full-screen stage with the picture as it will be
  // saved, and the controls under it. Every change redraws the picture at full
  // size, so what is seen is what is shared.
  import { t } from '../i18n/index.svelte';
  import { calm } from '../motion';
  import { sharePicture } from '../picture';
  import { BACKDROPS, FACES, paint, render, wordsOf, type Backdrop, type Design, type Face, type Frame, type Layout } from './studio';

  let { verse, reference, caption, onclose }: { verse: string; reference: string; caption?: string; onclose: () => void } = $props();

  let frame: Frame = $state('post');
  let layout: Layout = $state('centre');
  let face: Face = $state('serif');
  let backdrop: Backdrop = $state('ember');
  let bright: number[] = $state([]);
  let film = $state(true);
  let photo: HTMLImageElement | undefined = $state();
  const still = calm();
  let busy = $state(false);
  let failed = $state(false);

  let canvas: HTMLCanvasElement | undefined = $state();
  let dialog: HTMLDialogElement | undefined = $state();
  let shown = false;

  const words = $derived(wordsOf(verse));
  const design = $derived<Design>({ verse, reference, frame, layout, face, backdrop, bright, film, photo });

  const FRAME_LIST: [Frame, string][] = $derived([
    ['post', t('Post')],
    ['story', t('Story')],
    ['square', t('Square')],
  ]);
  const LAYOUT_LIST: [Layout, string][] = $derived([
    ['centre', t('Centred')],
    ['lower', t('Lower third')],
    ['editorial', t('Editorial')],
  ]);
  const FACE_LIST: [Face, string][] = $derived([
    ['serif', t('Classic')],
    ['slab', t('Slab')],
    ['clear', t('Clear')],
  ]);
  const BACKDROP_LIST: [Exclude<Backdrop, 'photo'>, string][] = $derived([
    ['ember', t('Embers')],
    ['dawn', t('Dawn')],
    ['deep', t('Deep water')],
    ['olive', t('Olive grove')],
    ['stars', t('Starfield')],
    ['parchment', t('Parchment')],
  ]);

  // Redraw on every change, once a frame at most.
  let queued = 0;
  $effect(() => {
    const d = design;
    cancelAnimationFrame(queued);
    const target = canvas;
    queued = requestAnimationFrame(async () => {
      if (!target) return;
      await paint(target, d);
      if (still) return;
      // The first picture comes up out of the dark; each change after settles in.
      target.animate(
        shown
          ? [{ opacity: 0.82, transform: 'scale(0.992)' }, { opacity: 1, transform: 'none' }]
          : [{ opacity: 0, transform: 'scale(0.94) translateY(12px)', filter: 'blur(6px)' }, { opacity: 1, transform: 'none', filter: 'none' }],
        { duration: shown ? 240 : 620, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      );
      shown = true;
    });
  });

  $effect(() => {
    dialog?.showModal();
    return () => dialog?.close();
  });

  function toggleWord(i: number) {
    bright = bright.includes(i) ? bright.filter((x) => x !== i) : [...bright, i];
  }

  function choosePhoto(e: Event) {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      photo = img;
      backdrop = 'photo';
    };
    img.src = URL.createObjectURL(file);
  }

  async function share() {
    busy = true;
    failed = false;
    try {
      await sharePicture(await render(design), reference.replace(/\W+/g, '-').toLowerCase(), caption);
    } catch (e) {
      console.error('studio', e);
      failed = true;
    }
    busy = false;
  }

  const swatch = (k: Exclude<Backdrop, 'photo'>) => `linear-gradient(160deg, ${BACKDROPS[k].stops.join(', ')})`;
</script>

<dialog class="studio" class:still bind:this={dialog} aria-label={t('Verse art studio')} onclose={onclose} oncancel={(e) => { e.preventDefault(); onclose(); }}>
  <header>
    <button class="x" onclick={onclose} aria-label={t('Close')}>✕</button>
    <h2>{t('Verse art studio')}</h2>
    <button class="go" onclick={share} disabled={busy}>{busy ? t('Drawing…') : t('Share')}</button>
  </header>

  <div class="stage">
    <canvas bind:this={canvas}>{verse} {reference}</canvas>
  </div>
  {#if failed}<p class="fail" role="alert">{t('The picture could not be made. Try again.')}</p>{/if}

  <div class="controls">
    <section aria-label={t('Shape')}>
      <h3>{t('Shape')}</h3>
      <div class="seg" style={`--at:${FRAME_LIST.findIndex(([k]) => k === frame)}`}>
        <span class="glide" aria-hidden="true"></span>
        {#each FRAME_LIST as [k, name] (k)}
          <button aria-pressed={frame === k} onclick={() => (frame = k)}>{name}</button>
        {/each}
      </div>
    </section>

    <section aria-label={t('Backdrop')}>
      <h3>{t('Backdrop')}</h3>
      <div class="row">
        {#each BACKDROP_LIST as [k, name] (k)}
          <button class="sw" aria-pressed={backdrop === k} onclick={() => (backdrop = k)}>
            <span class="chip" style={`background:${swatch(k)}`}></span>
            <small>{name}</small>
          </button>
        {/each}
        <label class="sw" class:on={backdrop === 'photo'}>
          <span class="chip photo" style={photo ? `background-image:url(${photo.src})` : ''}>＋</span>
          <small>{t('Your photo')}</small>
          <input type="file" accept="image/*" onchange={choosePhoto} />
        </label>
      </div>
    </section>

    <section aria-label={t('Typeface')}>
      <h3>{t('Typeface')}</h3>
      <div class="row faces">
        {#each FACE_LIST as [k, name] (k)}
          <button class="face" aria-pressed={face === k} onclick={() => (face = k)}>
            <span style={`font-family:${FACES[k]}`}>Aa</span>
            <small>{name}</small>
          </button>
        {/each}
      </div>
    </section>

    <section aria-label={t('Layout')}>
      <h3>{t('Layout')}</h3>
      <div class="row">
        {#each LAYOUT_LIST as [k, name] (k)}
          <button class="lay" aria-pressed={layout === k} onclick={() => (layout = k)}>
            <span class="mini {k}" aria-hidden="true"><i></i><i></i><i></i></span>
            <small>{name}</small>
          </button>
        {/each}
      </div>
    </section>

    <section aria-label={t('Light up words')}>
      <h3>{t('Light up words')}</h3>
      <p class="hint">{t('Tap words to set them in gold')}</p>
      <div class="words">
        {#each words as w, i (i)}
          <button aria-pressed={bright.includes(i)} onclick={() => toggleWord(i)}>{w}</button>
        {/each}
      </div>
    </section>

    <label class="film">
      <input type="checkbox" bind:checked={film} />
      <span><strong>{t('Film')}</strong><small>{t('Darker edges and a little grain')}</small></span>
    </label>
  </div>
</dialog>

<style>
  .studio {
    position: fixed;
    inset: 0;
    width: 100vw;
    max-width: none;
    height: 100dvh;
    max-height: none;
    margin: 0;
    padding: 0;
    border: 0;
    background: radial-gradient(120% 80% at 50% 0%, #1d130d 0%, #070505 70%);
    color: #f2ebdf;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .studio::backdrop { background: #000; }
  .studio[open] { animation: rise 520ms cubic-bezier(0.22, 1, 0.36, 1); }
  .studio.still[open] { animation: none; }
  @keyframes rise {
    from { opacity: 0; transform: scale(1.04); filter: blur(8px); }
    to { opacity: 1; transform: none; filter: none; }
  }
  header {
    display: grid;
    grid-template-columns: 48px 1fr auto;
    align-items: center;
    gap: 8px;
    padding: max(10px, env(safe-area-inset-top)) 14px 6px;
  }
  h2 {
    margin: 0;
    font-family: Spectral, Georgia, serif;
    font-weight: 600;
    font-size: 1.25rem;
    letter-spacing: 0.02em;
    text-align: center;
  }
  .x {
    width: 44px; height: 44px; border-radius: 50%;
    border: 1px solid #ffffff22; background: #ffffff0d; color: inherit; font-size: 1rem;
  }
  .go {
    min-height: 44px; padding: 0 20px; border-radius: 999px; border: 0;
    background: linear-gradient(135deg, #f0c77c, #d9742a); color: #1a0e06; font-weight: 700;
    box-shadow: 0 8px 30px -8px #d9742a;
    transition: transform 160ms ease-out;
  }
  .go:active { transform: scale(0.96); }
  .go:disabled { opacity: 0.6; }

  .stage {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 6px 16px 10px;
  }
  canvas {
    max-height: 100%;
    max-width: 100%;
    width: auto;
    height: auto;
    min-height: 0;
    border-radius: 14px;
    box-shadow: 0 30px 80px -20px #000, 0 0 0 1px #ffffff14;
  }
  .fail { text-align: center; color: #ffb4a0; margin: 0 0 6px; }

  .controls {
    flex: 0 0 auto;
    max-height: 46dvh;
    overflow-y: auto;
    padding: 6px 16px max(18px, env(safe-area-inset-bottom));
    border-top: 1px solid #ffffff14;
    background: #0b0807e6;
    backdrop-filter: blur(12px);
  }
  section { margin: 12px 0 4px; }
  h3 {
    margin: 0 0 8px;
    font-size: 0.72rem;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: #dcb36a;
  }
  .row { display: flex; gap: 10px; overflow-x: auto; padding-bottom: 4px; scrollbar-width: none; }
  .row > * { flex: 0 0 auto; }
  .sw, .face, .lay {
    display: grid; justify-items: center; gap: 6px;
    min-width: 72px; padding: 4px; border: 0; background: none; color: #cfc4b4; cursor: pointer;
  }
  .sw small, .face small, .lay small { font-size: 0.75rem; }
  .chip {
    width: 56px; height: 56px; border-radius: 50%;
    box-shadow: 0 0 0 2px #ffffff1a;
    transition: box-shadow 200ms ease-out, transform 200ms cubic-bezier(0.22, 1, 0.36, 1);
    display: grid; place-items: center; font-size: 1.4rem; color: #f2ebdf;
  }
  .chip.photo { background: #ffffff10 center / cover; }
  [aria-pressed='true'] .chip, .sw.on .chip { box-shadow: 0 0 0 3px #0b0807, 0 0 0 5px #dcb36a; transform: scale(1.06); }
  [aria-pressed='true'] small, .sw.on small { color: #f2ebdf; }
  .sw input { position: absolute; width: 1px; height: 1px; opacity: 0; }
  .sw:focus-within .chip { outline: 2px solid #dcb36a; outline-offset: 4px; }

  .face span {
    width: 72px; height: 56px; display: grid; place-items: center; font-size: 1.7rem;
    border-radius: 12px; border: 1px solid #ffffff1f; background: #ffffff08;
    transition: border-color 200ms, background 200ms;
  }
  .face[aria-pressed='true'] span { border-color: #dcb36a; background: #dcb36a1f; color: #f6e2b5; }

  .mini {
    width: 46px; height: 56px; border-radius: 8px; border: 1px solid #ffffff26; background: #ffffff08;
    display: flex; flex-direction: column; gap: 4px; padding: 8px 7px; justify-content: center; align-items: center;
  }
  .mini i { display: block; height: 3px; width: 100%; border-radius: 2px; background: #cfc4b4; }
  .mini i:nth-child(2) { width: 80%; }
  .mini i:nth-child(3) { width: 40%; background: #dcb36a; }
  .mini.lower { justify-content: flex-end; }
  .mini.editorial { align-items: flex-start; justify-content: flex-start; padding-top: 14px; }
  .lay[aria-pressed='true'] .mini { border-color: #dcb36a; background: #dcb36a1f; }

  .seg {
    position: relative; display: grid; grid-template-columns: repeat(3, 1fr);
    border-radius: 999px; background: #ffffff0d; padding: 4px; border: 1px solid #ffffff14;
  }
  .seg button {
    position: relative; z-index: 1; min-height: 40px; border: 0; background: none; color: #cfc4b4;
    font-weight: 600; border-radius: 999px; transition: color 200ms;
  }
  .seg button[aria-pressed='true'] { color: #1a0e06; }
  .glide {
    position: absolute; top: 4px; bottom: 4px; left: 4px;
    width: calc((100% - 8px) / 3); border-radius: 999px;
    background: linear-gradient(135deg, #f0c77c, #d9742a);
    transform: translateX(calc(var(--at) * 100%));
    transition: transform 360ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .still .glide { transition: none; }

  .hint { margin: -2px 0 8px; font-size: 0.82rem; color: #a99e8f; }
  .words { display: flex; flex-wrap: wrap; gap: 6px; }
  .words button {
    min-height: 36px; padding: 0 12px; border-radius: 999px; border: 1px solid #ffffff1f;
    background: #ffffff08; color: #e9e0d2; font-family: Spectral, Georgia, serif; font-size: 0.95rem;
    transition: background 180ms, color 180ms, border-color 180ms, transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .words button:active { transform: scale(0.95); }
  .words button[aria-pressed='true'] {
    background: #dcb36a; color: #1a0e06; border-color: #dcb36a; font-style: italic; font-weight: 600;
  }

  .film { display: flex; align-items: center; gap: 12px; margin: 16px 0 4px; min-height: 44px; }
  .film input { width: 22px; height: 22px; accent-color: #dcb36a; }
  .film span { display: grid; }
  .film small { color: #a99e8f; }

  button:focus-visible { outline: 2px solid #dcb36a; outline-offset: 3px; }

  @media (min-width: 900px) {
    .studio { flex-direction: row; flex-wrap: wrap; }
    header { width: 100%; }
    .stage { flex: 1 1 60%; height: calc(100dvh - 70px); }
    .controls { flex: 0 0 380px; max-height: calc(100dvh - 70px); border-top: 0; border-left: 1px solid #ffffff14; }
  }
</style>
