<script lang="ts">
  // The whole Bible in Spanish, read aloud. Reina-Valera 1909.
  import { host, t, type Place } from '../host';
  import { keep } from '../keep.svelte';
  import { LIBROS } from '../../lib/i18n/libros';
  import Aloud from '../parts/Aloud.svelte';
  const s = keep('leer', { at: { book: 0, chapter: 1 } as Place, speed: 1, on: true });
  const books = host.books.filter((b) => LIBROS[b.code]).map((b) => ({ ...b, name: LIBROS[b.code] }));
  if (!s.at.book) s.at = { book: books.find((b) => b.code === 'JHN')!.id, chapter: 1 };
  const book = $derived(books.find((b) => b.id === s.at.book)!);
  let reader = $state<ReturnType<typeof Aloud>>();
  function step(by: 1 | -1): boolean {
    const c = s.at.chapter + by;
    if (c >= 1 && c <= book.chapters) s.at = { book: book.id, chapter: c };
    else { const o = books[books.indexOf(book) + by]; if (!o) return false; s.at = { book: o.id, chapter: by > 0 ? 1 : o.chapters }; }
    scrollTo(0, 0);
    return true;
  }
  /** On to the next chapter, unless it was asked to stop there. */
  const done = () => { if (s.on && step(1)) setTimeout(() => void reader?.play(), 900); };
</script>

<div class="pick" lang="es"><label>Libro<select value={s.at.book} onchange={(e) => (s.at = { book: Number(e.currentTarget.value), chapter: 1 })}>{#each books as b (b.id)}<option value={b.id}>{b.name}</option>{/each}</select></label>
  <label>Capítulo<select value={s.at.chapter} onchange={(e) => (s.at = { book: s.at.book, chapter: Number(e.currentTarget.value) })}>{#each Array(book.chapters) as _, i (i)}<option value={i + 1}>{i + 1}</option>{/each}</select></label></div>
<h2 class="name" lang="es">{book.name} {s.at.chapter}</h2>
<Aloud bind:this={reader} at={s.at} lang="es" voice="es_alex" bind:speed={s.speed} {done} />
<div class="line even"><button class="btn soft" onclick={() => step(-1)}>{t('Chapter before')}</button><button class="btn soft" onclick={() => step(1)}>{t('Next chapter')}</button></div>
<label class="tick"><input type="checkbox" bind:checked={s.on} />{t('Go on by itself to the next chapter')}</label>
<p class="note">{t('Reina-Valera 1909. Tap any word to begin there. A computer voice reads it; where a chapter has not been recorded yet, your device reads.')}</p>

<style>
  .pick { display: grid; grid-template-columns: 1fr 7rem; gap: 10px; } .name { margin-bottom: 0; font-size: clamp(2rem, 9vw, 3rem); }
</style>
