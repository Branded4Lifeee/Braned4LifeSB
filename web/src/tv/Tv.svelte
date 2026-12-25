<script lang="ts">
  // The big screen: five shelves moved through with the arrows alone, for a
  // TV's remote or a phone standing in for one (notes/EVERYWHERE.md).
  import { onDestroy } from 'svelte';
  import { allEngravings, books as loadBooks, load, type Book, type Engraving } from '../lib/data';
  import { enter, live, onPress, startRoom, tell } from '../lib/live/room.svelte';
  import { linkTo } from '../lib/live/api';
  import Qr from '../lib/live/Qr.svelte';
  import type { TvPress } from '../../worker/roomstate';
  import { film } from '../rooms/films/film';
  import { H, W, type FilmData } from '../rooms/films/kit';
  import Play from './Play.svelte';
  import Rest from './Rest.svelte';
  import { readable, shelves as build, type Item, type Shelf, type Stories } from './shelves';

  let books = $state.raw<Book[]>([]);
  let engravings = $state.raw<Engraving[]>([]);
  let shelves = $state.raw<Shelf[]>([]);
  let big = false;
  let offline = $state(false);
  async function begin() {
    offline = false;
    try {
      const [b, e, s] = await Promise.all([loadBooks(), allEngravings(), load<Stories>('stories.json')]);
      books = b;
      engravings = e;
      big = s.pictures.art;
      shelves = build(b, e, s);
    } catch {
      offline = true;
    }
  }
  void begin();

  // Where the light is. Row -1 is the two buttons at the top.
  let row = $state(0);
  let cols = $state([0, 0, 0, 0, 0]);
  let top = $state(0);
  const shelf = $derived(shelves[Math.max(0, row)]);
  const chosen = $derived<Item | undefined>(shelf?.items[cols[Math.max(0, row)]]);

  type Page = 'home' | 'play' | 'rest' | 'pair' | 'books' | 'chapters';
  let stack = $state<Page[]>(['home']);
  const page = $derived(stack.at(-1)!);
  let playing = $state.raw<Item | null>(null);
  let run = $state(0);
  let player = $state<{ press(key: string): boolean }>();

  function to(next: Page) {
    if (page === next) return;
    stack = [...stack, next];
    history.pushState({ depth: stack.length }, '');
  }
  // The remote's Back button is the browser's.
  function back() {
    if (stack.length > 1) history.back();
  }
  function popped() {
    if (stack.length > 1) stack = stack.slice(0, -1);
    if (!stack.includes('play')) playing = null;
  }
  function open(item: Item) {
    if (item.kind === 'books') return to('books');
    playing = item;
    run++;
    to('play');
  }
  /** When something ends, the next on its shelf begins; a chapter goes on by itself. */
  function done() {
    const items = shelves.find((s) => s.items.some((i) => i.key === playing?.key))?.items ?? [];
    const at = items.findIndex((i) => i.key === playing?.key);
    const next = items.slice(at + 1).find((i) => i.kind === playing?.kind);
    if (!next) return back();
    cols[row] = items.indexOf(next);
    open(next);
  }

  // Sixty-six books in rows of eleven, then the chapters of one.
  const bible = $derived(readable(books));
  let book = $state(0);
  let chap = $state(1);
  const COLS = 6;
  const CHAPS = 15;

  async function pair() {
    to('pair');
    if (live.code) return;
    try {
      enter(await startRoom('tv', 'TV'));
    } catch {
      paired = 'The code could not be made. Check the internet and try again.';
    }
  }
  let paired = $state('');
  // A phone sees what is on.
  $effect(() => {
    if (live.status === 'on' && live.room?.host) tell({ t: 'card', label: page === 'play' && playing ? playing.title : '', text: page === 'play' && playing ? playing.under : '' });
  });
  let phones = 1;
  $effect(() => {
    const n = live.room?.people ?? 1;
    if (n > phones && page === 'pair') back();
    phones = n;
  });
  onPress((m: TvPress) => {
    moved();
    if ('go' in m) return m.go === 'rest' ? to('rest') : press(m.go);
    const read = /^read-(\d+)-(\d+)$/.exec(m.open);
    if (read) {
      const b = bible.find((x) => x.id === Number(read[1]));
      if (b && Number(read[2]) >= 1 && Number(read[2]) <= b.chapters) open(chapterOf(b, Number(read[2])));
      return;
    }
    shelves.forEach((s, r) => {
      const c = s.items.findIndex((i) => i.key === m.open);
      if (c < 0) return;
      row = r;
      cols[r] = c;
      open(s.items[c]);
    });
  });
  const chapterOf = (b: Book, chapter: number): Item => ({ key: `read-${b.id}-${chapter}`, kind: 'read', title: `${b.code === 'PSA' ? 'Psalm' : b.name} ${chapter}`, under: 'Berean Standard Bible, read by Barry Hays', pic: '', small: '', book: b, chapter });

  function press(key: string) {
    if (page === 'rest') return back();
    if (key === 'back') return back();
    if (page === 'play') return void player?.press(key);
    if (page === 'pair') return key === 'ok' ? back() : undefined;
    if (page === 'books') {
      if (key === 'ok') {
        chap = 1;
        return bible[book].chapters === 1 ? open(chapterOf(bible[book], 1)) : to('chapters');
      }
      const n = book + (key === 'right' ? 1 : key === 'left' ? -1 : key === 'down' ? COLS : -COLS);
      if (n >= 0 && n < bible.length) book = n;
      return;
    }
    if (page === 'chapters') {
      if (key === 'ok') return open(chapterOf(bible[book], chap));
      const n = chap + (key === 'right' ? 1 : key === 'left' ? -1 : key === 'down' ? CHAPS : -CHAPS);
      if (n >= 1 && n <= bible[book].chapters) chap = n;
      return;
    }
    if (offline) return void begin();
    if (!shelves.length) return;
    if (key === 'up') row = Math.max(-1, row - 1);
    else if (key === 'down') row = Math.min(shelves.length - 1, row + 1);
    else if (key === 'left' || key === 'right') {
      const by = key === 'right' ? 1 : -1;
      if (row < 0) top = Math.min(1, Math.max(0, top + by));
      else cols[row] = Math.min(shelf.items.length - 1, Math.max(0, cols[row] + by));
    } else if (key === 'ok') {
      if (row < 0) top ? void pair() : to('rest');
      else if (chosen) open(chosen);
    }
  }

  const KEYS: Record<string, string> = {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', ' ': 'ok', MediaPlayPause: 'ok', MediaPlay: 'ok', MediaPause: 'ok',
    MediaFastForward: 'right', MediaTrackNext: 'right', MediaRewind: 'left', MediaTrackPrevious: 'left', Escape: 'back', Backspace: 'back', GoBack: 'back', BrowserBack: 'back',
  };
  function keyed(e: KeyboardEvent) {
    const key = KEYS[e.key];
    if (!key) return;
    e.preventDefault();
    moved();
    press(key);
  }

  // Five quiet minutes on the shelves, and the screen becomes a picture frame.
  let idle: ReturnType<typeof setTimeout>;
  function moved() {
    clearTimeout(idle);
    idle = setTimeout(() => (page === 'play' || page === 'rest' || !shelves.length ? moved() : to('rest')), 5 * 60_000);
  }
  moved();
  onDestroy(() => clearTimeout(idle));

  // The backdrop waits until the light stands still, so that moving stays quick.
  let behind = $state('');
  $effect(() => {
    const pic = chosen?.pic ?? '';
    const wait = setTimeout(() => (behind = pic), 260);
    return () => clearTimeout(wait);
  });

  /** A film's own picture: the first word it waits for. */
  const stills = Promise.all([document.fonts.load('400 20px Spectral'), document.fonts.load('600 20px Spectral')]);
  function still(c: HTMLCanvasElement, data: FilmData) {
    void stills.then(() => {
      const x = c.getContext('2d', { alpha: false })!;
      x.setTransform(c.width / W, 0, 0, c.height / H, 0, 0);
      const line = data.lines.find((l) => l.w.some((w) => w[1] === 2)) ?? data.lines[0];
      film(data, x).draw(x, data.id === 'light' ? data.cues[0] + 1.4 : line.to - 0.1, true);
    });
  }
  /** Tiles near the light, so that a TV's small memory holds only what is seen. */
  const near = (s: Shelf, r: number) => s.items.map((item, i) => ({ item, i })).slice(Math.max(0, cols[r] - 3), cols[r] + 9);
</script>

<svelte:window onkeydown={keyed} onpopstate={popped} />

<div class="fill home" inert={page !== 'home'}>
  {#if chosen?.kind === 'film'}{#key chosen.key}<div class="behind reel"><canvas width="810" height="1440" use:still={chosen.film}></canvas></div>{/key}{/if}
  {#key behind}{#if behind}<img class="behind" src={behind} alt="" />{/if}{/key}
  <div class="fill veil"></div>
  <nav>
    <strong>Branded 4 Life</strong>
    <span class="act" class:lit={row < 0 && top === 0}>Picture frame</span>
    <span class="act" class:lit={row < 0 && top === 1}>{(live.room?.people ?? 1) > 1 ? 'Phone connected' : 'Use your phone'}</span>
  </nav>
  {#if offline}
    <div class="about"><h1>No internet</h1><p>The TV needs the internet for its pictures and recordings. Check the connection, then press OK.</p></div>
  {:else if chosen}
    <div class="about" class:film={chosen.kind === 'film'}>
      <h1 aria-live="polite">{chosen.title}</h1>
      <p class="under">{chosen.under}</p>
      {#if chosen.about}<p class="says">{chosen.about}</p>{/if}
    </div>
    <div class="shelves" style="transform: translateY({-Math.max(0, row) * 18.4}rem)">
      {#each shelves as s, r (s.name)}
        <section class:past={r < Math.max(0, row)}>
          <h2 class:on={r === row}>{s.name}</h2>
          <div class="line" style="transform: translateX({-cols[r] * (s.items[0].kind === 'film' ? 9.3 : 23)}rem)">
            {#each near(s, r) as { item, i } (item.key)}
              {@const wide = s.items[0].kind === 'film' ? 9.3 : 23}
              <div class="tile" class:upright={item.kind === 'film'} class:lit={r === row && i === cols[r]} style="left: {i * wide}rem">
                {#if item.kind === 'film'}<canvas width="135" height="240" use:still={item.film}></canvas>{:else}<img src={item.small} alt="" /><b>{item.title}</b>{/if}
              </div>
            {/each}
          </div>
        </section>
      {/each}
    </div>
  {/if}
</div>

{#if page === 'books'}
  <div class="fill pick">
    <h1>Read me a chapter</h1>
    <div class="grid" style="grid-template-columns: repeat({COLS}, 1fr); transform: translateY({-Math.max(0, Math.floor(book / COLS) - 5) * 6.2}rem)">
      {#each bible as b, i (b.id)}<span class:lit={i === book}>{b.name}</span>{/each}
    </div>
  </div>
{:else if page === 'chapters'}
  <div class="fill pick">
    <h1>{bible[book].name}</h1>
    <div class="grid nums" style="grid-template-columns: repeat({CHAPS}, 1fr)">
      {#each { length: bible[book].chapters } as _, i}<span class:lit={i + 1 === chap}>{i + 1}</span>{/each}
    </div>
  </div>
{:else if page === 'pair'}
  <div class="fill pick phone">
    <div>
      <h1>Your phone is the remote</h1>
      {#if live.code}
        <p>Point your phone's camera at the square, or open <strong>branded4life.net/StudyBible/live/tv</strong> and type this:</p>
        <p class="code">{live.code}</p>
        <p>Nothing has to be typed on the TV. Anyone with the code can hold the remote.</p>
      {:else}<p>{paired || 'Making a code…'}</p>{/if}
    </div>
    {#if live.code}<div class="qr"><Qr link={linkTo(`tv-${live.code}`)} label="Open this on your phone" /></div>{/if}
  </div>
{:else if page === 'play' && playing}
  {#key run}<Play bind:this={player} item={playing} {books} {engravings} {big} {done} />{/key}
{:else if page === 'rest'}
  <Rest {shelves} {engravings} {books} {big} />
{/if}

<style>
  .home { overflow: hidden; background: var(--night); }
  .behind { position: absolute; right: 0; top: 0; width: 72%; height: 74%; object-fit: cover; object-position: 50% 28%; animation: come 0.7s both; }
  .reel { overflow: hidden; background: #050506; }
  .reel canvas { position: absolute; left: 70%; top: 44%; height: 150%; translate: -50% -50%; }
  .veil { background: linear-gradient(90deg, var(--night) 28%, rgb(11 10 12 / 0.55) 55%, transparent 85%), linear-gradient(0deg, var(--night) 27%, rgb(11 10 12 / 0.6) 42%, transparent 68%); }
  nav { position: absolute; left: 5rem; right: 5rem; top: 3.2rem; display: flex; align-items: center; gap: 1.2rem; }
  nav strong { flex: 1; font: 600 2rem 'Zilla Slab', serif; letter-spacing: -0.01em; }
  .act { padding: 0.7rem 1.6rem; border-radius: 0.5rem; background: rgb(11 10 12 / 0.7); }
  .act.lit { background: var(--lit); color: #1a1005; }
  .about { position: absolute; left: 5rem; top: 9.5rem; width: 50rem; }
  .about h1 { margin: 0; font: 600 6.4rem/0.95 'Zilla Slab', serif; letter-spacing: -0.035em; text-wrap: balance; }
  .about p { margin: 1.1rem 0 0; }
  .under { color: var(--lit); font-size: 1.8rem; }
  .says { font: 400 1.75rem/1.42 Spectral, serif; color: var(--soft); display: -webkit-box; -webkit-line-clamp: 4; line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
  .shelves { position: absolute; left: 5rem; right: 0; top: 34.5rem; transition: transform 0.38s cubic-bezier(0.22, 1, 0.36, 1); }
  section { height: 18.4rem; transition: opacity 0.25s; }
  section.past { opacity: 0; }
  h2 { margin: 0 0 1rem; font: 400 1.5rem/1 'Atkinson Hyperlegible', sans-serif; color: var(--soft); }
  h2.on { color: var(--ink); }
  .line { position: relative; height: 13.2rem; transition: transform 0.32s cubic-bezier(0.22, 1, 0.36, 1); }
  .tile { position: absolute; top: 0; width: 21.6rem; height: 12.2rem; border-radius: 0.5rem; overflow: hidden; background: #1d1a1e; outline: 0 solid var(--lit); transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1); }
  .tile.upright { width: 7.4rem; height: 13.1rem; }
  .tile.lit { outline-width: 0.34rem; outline-offset: 0.3rem; transform: scale(1.03); z-index: 1; }
  .tile img, .tile canvas { display: block; width: 100%; height: 100%; object-fit: cover; object-position: 50% 25%; }
  .tile b { position: absolute; inset: auto 0 0; padding: 2.6rem 1rem 0.7rem; font: 600 1.35rem/1.12 'Zilla Slab', serif; background: linear-gradient(transparent, rgb(8 6 8 / 0.9)); }
  .pick { background: var(--night); padding: 4.5rem 5rem; overflow: hidden; }
  .pick h1 { position: relative; z-index: 1; margin: 0; padding-bottom: 2.4rem; font: 600 4.6rem/1 'Zilla Slab', serif; letter-spacing: -0.03em; background: var(--night); }
  .grid { display: grid; gap: 0.7rem; transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1); }
  .grid span { height: 5.5rem; display: flex; align-items: center; padding: 0 1.3rem; border-radius: 0.5rem; background: #1d1a1e; font-size: 1.55rem; line-height: 1.1; }
  .grid.nums span { height: 4.9rem; justify-content: center; padding: 0; font-variant-numeric: tabular-nums; }
  .grid span.lit { background: var(--lit); color: #1a1005; }
  .phone { display: grid; grid-template-columns: 1fr 32rem; gap: 6rem; align-items: center; }
  .phone h1 { font-size: 6rem; }
  .phone p { font-size: 1.9rem; max-width: 46rem; margin: 0 0 1.4rem; }
  .phone p strong { color: var(--lit); font-weight: 400; }
  .phone .code { font: 600 8rem/1 'Zilla Slab', serif; letter-spacing: 0.12em; }
  @keyframes come { from { opacity: 0; } }
</style>
