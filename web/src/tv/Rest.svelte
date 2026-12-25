<script lang="ts">
  // A picture frame: a painting, a photograph or an engraving, and its verse,
  // changing slowly. Nothing stays in one place, so that no screen is marked.
  import { onDestroy } from 'svelte';
  import { at } from '../lib/base';
  import { chapter, type Book, type Engraving } from '../lib/data';
  import { nameOf, type Shelf } from './shelves';

  let { shelves, engravings, books, big }: { shelves: Shelf[]; engravings: Engraving[]; books: Book[]; big: boolean } = $props();
  interface Frame { pic: string; ref: string; title: string }
  interface Shown extends Frame { verse: string; right: boolean; n: number }

  const all: Frame[] = [
    ...shelves.flatMap((s) => s.items).filter((i) => i.kind === 'painting' || i.kind === 'photo').map((i) => ({ pic: i.pic, ref: i.ref!, title: `${i.title}. ${i.under}` })),
    ...engravings.map((e) => ({ pic: at(big ? `data/pictures/art/${String(e.n).padStart(3, '0')}.webp` : e.image), ref: `${books.find((b) => b.id === e.book)?.code} ${e.chapter}:${e.from}`, title: `${e.title}. Gustave Doré` })),
  ];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  let shown = $state<Shown[]>([]);
  let n = 0;
  let time = $state(new Date());
  const LASTS = 45_000;
  let timer: ReturnType<typeof setTimeout>;
  async function next() {
    const it = all[n % all.length];
    n++;
    timer = setTimeout(next, LASTS);
    time = new Date();
    try {
      const [code, place] = it.ref.split(' ');
      const [c, v] = place.split(':').map(Number);
      const book = books.find((b) => b.code === code);
      const text = book ? (await chapter(book.id, c)).find((x) => Number.parseInt(x.label.split(':').at(-1)!) === v)?.english ?? '' : '';
      const image = new Image();
      image.src = it.pic;
      await image.decode();
      shown = [...shown.slice(-1), { ...it, verse: text.length > 260 ? '' : text, right: n % 2 === 0, n }];
    } catch {
      clearTimeout(timer);
      timer = setTimeout(next, 4000);
    }
  }
  void next();
  onDestroy(() => clearTimeout(timer));
</script>

<div class="fill frame">
  {#each shown as s (s.n)}
    <figure class="fill">
      <img class="fill" class:left={s.right} src={s.pic} alt="" />
      <figcaption class:right={s.right}>
        {#if s.verse}<p>{s.verse}</p>{/if}
        <span>{nameOf(s.ref, books)}</span>
        <small>{s.title}</small>
      </figcaption>
    </figure>
  {/each}
  <time class:swap={n % 2 === 0}>{time.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>
</div>

<style>
  .frame { background: #000; overflow: hidden; }
  figure { margin: 0; animation: come 3s both; }
  img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 30%; animation: pan 50s linear both; }
  img.left { animation-name: pan-back; }
  figcaption { position: absolute; left: 5rem; bottom: 4.5rem; max-width: 62rem; padding: 2rem 2.4rem; background: rgb(8 6 8 / 0.62); }
  figcaption.right { left: auto; right: 5rem; }
  p { margin: 0 0 0.8rem; font: 400 2.3rem/1.32 Spectral, serif; text-wrap: pretty; }
  span { display: block; color: var(--lit); font-size: 1.5rem; }
  small { font-size: 1.15rem; color: var(--soft); }
  time { position: absolute; right: 5rem; top: 4rem; font: 600 2.4rem 'Zilla Slab', serif; text-shadow: 0 0 1rem #000; opacity: 0.85; }
  time.swap { right: auto; left: 5rem; }
  @keyframes come { from { opacity: 0; } }
  @keyframes pan { from { transform: scale(1.04); } to { transform: scale(1.16) translate(-2%, 2%); } }
  @keyframes pan-back { from { transform: scale(1.16) translate(2%, 1.5%); } to { transform: scale(1.04); } }
</style>
