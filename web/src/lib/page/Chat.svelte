<script lang="ts">
  // A chapter as a message thread. Every word of it is here, in order; the
  // story between the talking stands in the middle.
  import Stage from '../moments/Stage.svelte';
  import { t } from '../i18n/index.svelte';
  import { chapter as loadChapter, type Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { bubblesOf, colorsOf, factsOf, rightOf, voicesOf } from './page';
  let { place, books, close, go }: { place: Place; books: Book[]; close: () => void; go: (p: Place) => void } = $props();
  const book = $derived(books.find((b) => b.id === place.book)!);
  const all = $derived(
    Promise.all([loadChapter(place.book, place.chapter), factsOf(place.book, place.chapter), voicesOf()]).then(([verses, facts, voices]) => {
      const bubbles = bubblesOf(verses, facts);
      return { bubbles, voices, colors: colorsOf(facts, voices), right: rightOf(bubbles, voices) };
    }),
  );
  const letters = (name: string) => name.replace(/[^A-Za-z ]/g, '').split(' ').filter((w) => /^[A-Z]/.test(w)).slice(0, 2).map((w) => w[0]).join('');
</script>

<Stage label={t('Chat view')} {close}>
  <header>
    <strong>{book.name} {place.chapter}</strong>
    <span lang="en">{#await all then a}{[...new Set(a.bubbles.map((b) => b.voice))].filter((v) => v !== null).slice(0, 4).map((v) => a.voices[v!]?.[0]).join(', ')}{/await}</span>
  </header>
  <div class="thread" lang="en">
    {#await all then { bubbles, voices, colors, right }}
      {#each bubbles as b, i (i)}
        {#if b.voice === null}
          <p class="story">{b.text}</p>
        {:else}
          {@const first = bubbles[i - 1]?.voice !== b.voice}
          <div class="said" class:right={b.voice === right} style="--v: {colors.get(b.voice)}">
            <span class="face" class:hidden={!first} aria-hidden="true">{letters(voices[b.voice]?.[0] ?? '')}</span>
            <button onclick={() => go({ ...place, verse: b.verse })}>
              {#if first}<b>{voices[b.voice]?.[0]}</b>{/if}{b.text}
              <small>{b.last > b.verse ? `${b.verse}–${b.last}` : b.verse}</small>
            </button>
          </div>
        {/if}
      {/each}
    {:catch}<p class="story">{t('This chapter could not be loaded. Check the connection and try again.')}</p>{/await}
  </div>
</Stage>

<style>
  header { position: relative; z-index: 2; display: grid; gap: 2px; padding: calc(18px + env(safe-area-inset-top, 0px)) 72px 14px 22px; border-bottom: 1px solid rgb(255 255 255 / 0.08); background: rgb(11 8 7 / 0.92); }
  header strong { font: 500 1.35rem var(--reading-font); }
  header span { min-height: 1.3em; color: var(--soft); font-size: 0.86rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .thread { position: relative; flex: 1; overflow-y: auto; overscroll-behavior: contain; padding: 18px max(14px, calc(50vw - 340px)) calc(60px + env(safe-area-inset-bottom, 0px)); }
  .story { max-width: 30em; margin: 18px auto; text-align: center; color: var(--soft); font: italic 1rem / 1.5 var(--reading-font); text-wrap: pretty; }
  .said { display: flex; align-items: flex-start; gap: 8px; margin: 6px 0; content-visibility: auto; contain-intrinsic-size: auto 70px; }
  .said.right { flex-direction: row-reverse; }
  .face { flex: none; display: grid; place-items: center; width: 34px; height: 34px; margin-top: 4px; border-radius: 50%; background: var(--v); color: #14100c; font: 700 0.78rem var(--ui-font); }
  .face.hidden { visibility: hidden; }
  .said button { position: relative; max-width: min(78%, 480px); padding: 10px 14px 8px; border: 0; border-radius: 20px 20px 20px 6px; background: rgb(255 255 255 / 0.09); color: var(--ink); font: 1.06rem / 1.48 var(--reading-font); text-align: left; cursor: pointer; }
  .said.right button { border-radius: 20px 20px 6px 20px; background: color-mix(in srgb, var(--v) 24%, #17110d); }
  .said b { display: block; margin-bottom: 2px; color: var(--v); font: 600 0.82rem var(--ui-font); }
  .said small { display: block; margin-top: 2px; color: var(--soft); font: 0.74rem var(--ui-font); text-align: right; }
</style>
