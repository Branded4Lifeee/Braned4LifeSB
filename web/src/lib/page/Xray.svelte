<script lang="ts">
  // Verse X-ray: the verse lifted off the page into glowing layers, one behind
  // the other. Swipe through them: the English, the original, how it sounds,
  // word by word, who speaks, what it echoes, and the oldest English.
  import Stage from '../moments/Stage.svelte';
  import { t } from '../i18n/index.svelte';
  import { chapter as loadChapter, crossRefs, direction, namesIn, words, type Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { placeName } from '../refs';
  import Words from '../moments/Words.svelte';
  import { factsOf, OLD, oldVerse, voicesOf, type Kind } from './page';
  let { place, books, close, go }: { place: Place; books: Book[]; close: () => void; go: (p: Place) => void } = $props();
  const [b, c, n] = $derived([place.book, place.chapter, place.verse ?? 1]);
  const all = $derived(
    Promise.all([loadChapter(b, c), words(b, c, n), crossRefs(b, c, n), namesIn(b, c, n), factsOf(b, c), voicesOf(), oldVerse(OLD[0].code, place)]).then(([verses, original, links, names, facts, voices, old]) => ({
      verse: verses.find((v) => parseInt(v.label, 10) === n)!,
      original,
      links: links.slice(0, 5),
      names: names.named,
      speakers: [...new Set((facts.s ?? []).filter((x) => x[0] === n).map((x) => voices[x[3]]?.[0]))].filter(Boolean),
      kinds: [...new Set((facts.k ?? []).filter((x) => x[0] === n).map((x) => x[3]))],
      old,
    })),
  );
  const KIND: Record<Kind, string> = $derived({ p: t('A promise'), c: t('A command'), q: t('A question'), w: t('A warning') });
  let at = $state(0);
  let box: HTMLElement | undefined = $state();
  const slid = () => box && (at = Math.round(box.scrollLeft / box.clientWidth));
</script>

<Stage label={t('Verse X-ray')} {close}>
  <p class="ref">{placeName(place, books)}</p>
  {#await all then x}
    {@const layers = [
      'english',
      ...(x.verse?.original ? ['original'] : []),
      ...(x.original.length ? ['sound', 'words'] : []),
      ...(x.speakers.length || x.kinds.length || x.names.length ? ['who'] : []),
      ...(x.links.length ? ['links'] : []),
      ...(x.old ? ['old'] : []),
    ]}
    <div class="deck" bind:this={box} onscroll={slid}>
      {#each layers as layer, i (layer)}
        <section style="--away: {Math.min(3, Math.abs(i - at))}" class:near={i === at}>
          <div class="glass">
            <h2>{layer === 'english' ? t('The words') : layer === 'original' ? (x.verse.lang === 'el' ? t('In Greek') : x.verse.lang === 'arc' ? t('In Aramaic') : t('In Hebrew')) : layer === 'sound' ? t('How it sounds') : layer === 'words' ? t('Word by word') : layer === 'who' ? t('Who and what') : layer === 'links' ? t('What it echoes') : t('In English, about 1395')}</h2>
            {#if layer === 'english'}<p class="big" lang="en">{x.verse.english}</p>
            {:else if layer === 'original'}<p class="big old" lang={x.verse.lang} dir={direction(x.verse.lang)}>{x.verse.original}</p>
            {:else if layer === 'sound'}<p class="big say">{x.original.map((w) => w.translit.replace(/\./g, '').toLowerCase()).join(' ')}</p>
            {:else if layer === 'words'}
              <div class="words" dir={direction(x.verse.lang)}>
                {#each x.original as w}<div><b lang={x.verse.lang}>{w.text}</b><span lang="en" dir="ltr">{w.gloss.replace(/[<>[\]]/g, '')}</span></div>{/each}
              </div>
            {:else if layer === 'who'}
              {#if x.speakers.length}<p class="line"><small>{t('Speaking')}</small><strong lang="en">{x.speakers.join(', ')}</strong></p>{/if}
              {#if x.kinds.length}<p class="line"><small>{t('It is')}</small><strong>{x.kinds.map((k) => KIND[k]).join(', ')}</strong></p>{/if}
              {#if x.names.length}<p class="line"><small>{t('Named here')}</small><strong lang="en">{x.names.map((m) => m.name).join(', ')}</strong></p>{/if}
            {:else if layer === 'links'}
              {#each x.links as r}<Words ref={`${books.find((k) => k.id === r.book)?.code} ${r.chapter}:${r.verse}`} {books} {go} />{/each}
            {:else}<p class="big" lang="enm">{x.old}</p>{/if}
          </div>
        </section>
      {/each}
    </div>
    <div class="dots" aria-hidden="true">{#each layers as _, i}<i class:on={i === at}></i>{/each}</div>
  {/await}
</Stage>

<style>
  .ref { position: relative; margin: calc(24px + env(safe-area-inset-top, 0px)) 72px 0 24px; color: var(--gold); font: 600 1rem var(--ui-font); }
  .deck { position: relative; flex: 1; display: flex; overflow-x: auto; overflow-y: hidden; scroll-snap-type: x mandatory; scrollbar-width: none; perspective: 900px; }
  .deck::-webkit-scrollbar { display: none; }
  section { flex: 0 0 100%; display: grid; place-items: center; padding: 14px 20px; scroll-snap-align: center; scroll-snap-stop: always; }
  .glass { box-sizing: border-box; width: min(560px, 100%); max-height: 100%; overflow-y: auto; padding: 26px 26px 30px; border: 1px solid rgb(220 179 106 / 0.5); border-radius: 26px; background: linear-gradient(160deg, rgb(74 44 20 / 0.86), rgb(26 16 10 / 0.92)); box-shadow: 0 0 60px rgb(217 116 42 / 0.28); opacity: calc(1 - var(--away) * 0.45); transform: translateZ(calc(var(--away) * -140px)) rotateY(calc(var(--away) * 9deg)); transition: transform 420ms var(--ease-out), opacity 420ms var(--ease-out); }
  .near .glass { animation: lift 700ms var(--ease-out) both; }
  @keyframes lift { from { transform: translateY(46px) scale(0.94); } }
  h2 { margin: 0 0 14px; color: var(--gold); font: 600 0.92rem var(--ui-font); }
  .big { margin: 0; font: 400 clamp(1.45rem, 5.6vw, 2.1rem) / 1.42 var(--reading-font); text-wrap: pretty; }
  .big.old { line-height: 1.8; }
  .say { font-style: italic; }
  .words { display: flex; flex-wrap: wrap; gap: 14px 18px; }
  .words div { display: grid; gap: 2px; }
  .words b { font: 500 1.45rem var(--reading-font); }
  .words span { color: var(--soft); font-size: 0.88rem; max-width: 11em; }
  .line { margin: 0 0 16px; }
  .line small { display: block; color: var(--soft); }
  .line strong { font: 500 1.5rem / 1.3 var(--reading-font); }
  .dots { position: relative; display: flex; justify-content: center; gap: 8px; padding: 10px 0 calc(24px + env(safe-area-inset-bottom, 0px)); }
  .dots i { width: 7px; height: 7px; border-radius: 50%; background: rgb(255 255 255 / 0.2); }
  .dots i.on { background: var(--gold); }
  @media (prefers-reduced-motion: reduce) { .glass, .near .glass { animation: none; transition: none; transform: none; } }
  :global(html[data-calm]) .glass { animation: none; transition: none; transform: none; }
</style>
