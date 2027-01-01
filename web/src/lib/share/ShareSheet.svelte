<script lang="ts">
  // What every Share button opens: the words already set in finished pictures
  // to swipe through, with a video, the studio and the plain words beside them.
  import { t } from '../i18n/index.svelte';
  import { allEngravings } from '../data';
  import { at } from '../base';
  import { calm } from '../motion';
  import { sharePicture } from '../picture';
  import { paint, type Design } from '../art/studio';
  import type { Creation } from './creation';
  import { LOOKS } from './looks';
  import { shareWords, type More } from './share';

  let { creation, place = null, onclip, onclose }: { creation: Creation; onclose: () => void } & More = $props();

  let dialog: HTMLDialogElement | undefined = $state();
  let row: HTMLDivElement | undefined = $state();
  const canvases: HTMLCanvasElement[] = $state([]);
  let now = $state(0);
  let busy = $state(false);
  let drawn = $state(0);
  let failed = $state(false);
  let copied = $state(false);
  let studio: typeof import('../art/ArtStudio.svelte').default | null = $state(null);
  const still = calm();
  const ready = $derived(drawn > now);

  const design = (i: number, photo?: HTMLImageElement): Design => ({ verse: creation.words, reference: creation.reference, frame: 'post', bright: [], film: true, photo, ...LOOKS[i] });

  /** The engraving of the chapter, or the nearest in its book, or one by turns. */
  async function engraving(): Promise<HTMLImageElement | undefined> {
    try {
      const all = await allEngravings();
      const near = place ? all.filter((e) => e.book === place.book).sort((a, b) => Math.abs(a.chapter - place.chapter) - Math.abs(b.chapter - place.chapter))[0] : undefined;
      const turn = [...creation.words].reduce((n, c) => n + c.charCodeAt(0), 0);
      const image = new Image();
      image.src = at(`data/${(near ?? all[turn % all.length]).image}`);
      await image.decode();
      return image;
    } catch {
      // Without it the first look stands on the embers' ground.
    }
  }

  $effect(() => {
    dialog?.showModal();
    let gone = false;
    void (async () => {
      const photo = await engraving();
      for (let i = 0; i < LOOKS.length && !gone; i++) {
        await paint(canvases[i], design(i, photo));
        drawn = i + 1;
        // Lets a swipe through between two pictures.
        await new Promise((r) => setTimeout(r));
      }
    })().catch((e) => { console.error('share', e); failed = true; });
    return () => { gone = true; };
  });

  function scrolled() {
    if (!row) return;
    const middle = row.scrollLeft + row.clientWidth / 2;
    const far = canvases.map((c) => { const pic = c.parentElement!; return Math.abs(pic.offsetLeft + pic.offsetWidth / 2 - middle); });
    now = far.indexOf(Math.min(...far));
  }
  const show = (i: number) => canvases[i]?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });

  async function send() {
    busy = true;
    failed = false;
    try {
      const blob = await new Promise<Blob | null>((r) => canvases[now].toBlob(r, 'image/png'));
      if (!blob) throw new Error('No picture');
      await sharePicture(blob, (creation.reference || 'branded-4-life').replace(/\W+/g, '-').toLowerCase(), creation.link);
    } catch (e) {
      console.error('share', e);
      failed = true;
    }
    busy = false;
  }
  async function words() {
    copied = await shareWords(creation.text);
  }
  async function own() {
    try {
      studio = (await import('../art/ArtStudio.svelte')).default;
    } catch {
      failed = true;
    }
  }
</script>

<dialog class="share" class:still bind:this={dialog} aria-label={t('Choose a picture to send')} oncancel={(e) => { e.preventDefault(); onclose(); }} onclick={(e) => { if (e.target === dialog) onclose(); }}>
  <div class="in">
    <header>
      <h2>{t('Choose a picture to send')}</h2>
      <button class="x" onclick={onclose} aria-label={t('Close')}>✕</button>
    </header>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="row" bind:this={row} onscroll={scrolled} tabindex="0" role="group" aria-label={t('Choose a picture to send')}>
      {#each LOOKS as look, i (look.backdrop)}
        <button class="pic" class:on={now === i} aria-label={t(look.name)} aria-pressed={now === i} onclick={() => show(i)}><canvas bind:this={canvases[i]} width="1080" height="1350"></canvas></button>
      {/each}
    </div>
    <p class="name" aria-live="polite">{t(LOOKS[now].name)} · {now + 1} / {LOOKS.length}</p>
    {#if failed}<p class="fail" role="alert">{t('The picture could not be made. Try again.')}</p>{/if}
    <button class="go" onclick={send} disabled={busy || !ready}>{busy || !ready ? t('Drawing…') : t('Send this picture')}</button>
    <div class="ways">
      {#if onclip}<button onclick={() => { onclose(); onclip(); }}>{t('Make a video')}</button>{/if}
      <button onclick={own}>{t('Make it your own')}</button>
      <button onclick={words}>{copied ? t('Copied') : creation.link ? t('Just the link') : t('Just the words')}</button>
    </div>
  </div>
  {#if studio}
    {@const Studio = studio}
    <Studio verse={creation.words} reference={creation.reference} caption={creation.link} onclose={() => (studio = null)} />
  {/if}
</dialog>

<style>
  .share {
    position: fixed; inset: auto 0 0; width: 100%; max-width: 620px; max-height: 96dvh; margin: 0 auto; padding: 0;
    border: 0; border-radius: 26px 26px 0 0; overflow: hidden auto;
    background: radial-gradient(120% 70% at 50% 0%, #24180f 0%, #0b0807 70%); color: #f2ebdf;
    box-shadow: 0 -30px 90px -20px #000;
  }
  .share::backdrop { background: rgb(0 0 0 / 0.66); }
  .share[open] { animation: up 420ms cubic-bezier(0.22, 1, 0.36, 1); }
  .share.still[open] { animation: none; }
  @keyframes up { from { transform: translateY(60%); opacity: 0; } }
  @media (min-width: 700px) { .share { inset: 0; margin: auto; height: fit-content; border-radius: 26px; } }
  .in { padding: 12px 0 max(16px, env(safe-area-inset-bottom)); }
  header { display: grid; grid-template-columns: 1fr 44px; align-items: center; padding: 0 12px 8px 56px; }
  h2 { margin: 0; text-align: center; font: 600 1.2rem Spectral, Georgia, serif; }
  .x { width: 44px; height: 44px; border: 0; border-radius: 50%; background: #ffffff0d; color: inherit; cursor: pointer; }
  .row { position: relative; display: flex; gap: 14px; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; padding: 4px calc(50% - min(37vw, 21dvh)) 4px; outline-offset: -3px; }
  .pic { flex: none; padding: 0; border: 0; background: none; scroll-snap-align: center; border-radius: 16px; cursor: pointer; transform: scale(0.92); opacity: 0.6; transition: transform 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 260ms; }
  .pic.on { transform: none; opacity: 1; }
  .still .pic { transition: none; }
  canvas { display: block; width: min(74vw, 42dvh); aspect-ratio: 4 / 5; border-radius: 16px; background: #1a120c; box-shadow: 0 0 0 1px #ffffff14; }
  .name { margin: 10px 0 12px; text-align: center; color: #cfc4b4; font-size: 0.9rem; }
  .fail { text-align: center; color: #ffb4a0; margin: 0 0 8px; }
  .go { display: block; width: calc(100% - 40px); margin: 0 20px; min-height: 54px; border: 0; border-radius: 999px; background: linear-gradient(135deg, #f0c77c, #d9742a); color: #1a0e06; font: 700 1.08rem var(--ui-font); cursor: pointer; transition: transform 160ms ease-out; }
  .go:active { transform: scale(0.97); }
  .go:disabled { opacity: 0.6; }
  .ways { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; padding: 12px 16px 0; }
  .ways button { min-height: 44px; padding: 0 16px; border: 1px solid #ffffff24; border-radius: 999px; background: #ffffff08; color: #f0d9ac; font: 600 0.92rem var(--ui-font); cursor: pointer; }
  button:focus-visible { outline: 2px solid #dcb36a; outline-offset: 3px; }
</style>
