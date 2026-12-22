<script lang="ts">
  // Verse stickers: a few words, cut out with an edge, 512 by 512 with a
  // clear background, for a chat.
  import { t } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import { placed } from './say';
  import { sharePicture } from '../picture';
  import { MOMENTS } from './moments';
  import { sticker, STYLES } from './sticker';

  let { books }: { books: Book[] } = $props();
  let look = $state(0);

  function draw(canvas: HTMLCanvasElement, what: { words: string; ref: string; look: number }) {
    const paint = (w: typeof what) => void document.fonts.load('600 60px Spectral').catch(() => {}).then(() => sticker(canvas, w.words, placed(w.ref, books), STYLES[w.look].id));
    paint(what);
    return { update: paint };
  }
  async function send(e: MouseEvent, name: string) {
    const canvas = (e.currentTarget as HTMLElement).querySelector('canvas');
    const blob = await new Promise<Blob | null>((r) => (canvas ? canvas.toBlob(r, 'image/png') : r(null)));
    if (blob) await sharePicture(blob, name);
  }
</script>

<p class="intro">{t('Tap one to share it or save it.')}</p>
<div class="chips">{#each STYLES as s, i (s.id)}<button aria-pressed={look === i} onclick={() => (look = i)}>{t(s.name)}</button>{/each}</div>
<div class="grid">
  {#each MOMENTS.stickers as s (s.ref)}
    <button aria-label={`${s.words}, ${placed(s.ref, books)}`} onclick={(e) => send(e, s.words)}><canvas width="512" height="512" use:draw={{ words: s.words, ref: s.ref, look }}></canvas></button>
  {/each}
</div>

<style>
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: var(--space-2); margin-top: var(--space-4); }
  button { background: none; }
  .grid button { padding: 6px; border: 0; border-radius: 18px; cursor: pointer; }
  .grid canvas { display: block; width: 100%; }
</style>
