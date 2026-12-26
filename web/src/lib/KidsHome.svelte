<script lang="ts">
  // Today in kids mode: a big picture story for the day, a verse to remember,
  // questions to ask Siege, and every story book. Bright, simple and big
  // enough for small fingers (lib/kids/kids_home.dart in the app).
  import { t } from './i18n/index.svelte';
  import { at } from './base';
  import { load, chapter as loadChapter, type Book } from './data';
  import type { Place } from './settings.svelte';
  import { siege, openSiege, ask, newConversation } from './siege/siege.svelte';
  import { KID_QUESTIONS, storyOfDay, verseOfDay } from './kids';
  import { calm } from './motion';
  import { getValue } from './user/store';
  import { canVoice, unlockSound } from './siege/voice/voice.svelte';
  import { canHear } from './siege/voice/ear';

  let { books, go, openStory, openTapes }: { books: Book[]; go: (p: Place) => void; openStory: (key: string | null) => void; openTapes: (room: string) => void } = $props();

  type Story = { id: string; title: string; from: string; frames: string[] };
  type Data = { books: { number: number; title: string; first: number; last: number }[]; stories: Story[] };
  let data = $state<Data | null>(null);
  load<Data>('stories.json').then((x) => (data = x)).catch(() => {});

  const today = $derived(data ? data.stories[storyOfDay(data.stories.length)] : null);
  const [vb, vc, vv] = verseOfDay();
  const verseBook = $derived(books.find((b) => b.id === vb));
  let verseText = $state('');
  loadChapter(vb, vc)
    .then((list) => (verseText = list.find((v) => v.label === String(vv))?.english ?? ''))
    .catch(() => {});

  // Stories a relative has recorded (src/rooms/pages/Tonight.svelte).
  let tapes = $state<{ by: string; story: string; room: string }[]>([]);
  // What the family recorded: Dad's shelf, a relative's story, or a parent's thirty nights.
  getValue<string>('rooms').then((x) => {
    const { dad, tonight } = JSON.parse(x ?? '{}') as { dad?: { shelf: { by: string; story: string }[]; nights: { by: string; from: string }[] }; tonight?: { tapes: { by: string; story: string }[] } };
    tapes = [...(dad?.shelf ?? []).map((y) => ({ by: y.by, story: y.story || '35', room: 'shelf' })), ...(tonight?.tapes ?? []).map((y) => ({ ...y, room: 'tonight' })), ...(dad?.nights ?? []).filter((y) => y.from).map((y) => ({ by: y.by, story: '35', room: 'away' }))];
  }).catch(() => {});

  function askSiege(q: string) {
    newConversation();
    openSiege();
    void ask(t(q));
  }

  /** Asked out loud: Siege listens, and answers in its own voice in a child's words. */
  function talk() {
    unlockSound();
    newConversation();
    openSiege();
    siege.talk = true;
  }

  const still = calm();
  const hour = new Date().getHours();
  const hello = hour < 12 ? t('Good morning!') : hour < 18 ? t('Good afternoon!') : t('Good evening!');
</script>

<div class="kids" class:still>
  <header>
    <span class="sun" aria-hidden="true"></span>
    <p class="hello">{hello}</p>
    <h1>{t('Bible adventures')}</h1>
  </header>

  {#if today}
    <button class="story pop" style="--d:0" onclick={() => openStory(`s${Number(today.id)}`)}>
      <img src={at(`data/stories/story-${today.id}.webp`)} alt="" />
      <span class="label">{t('Story of the day')}</span>
      <strong>{today.title}</strong>
      <span class="go">{t('Read the story')} →</span>
    </button>
  {/if}

  {#if tapes.length}
    <button class="story pop" style="--d:1" onclick={() => openTapes(tapes[0].room)}>
      <img src={at(`data/stories/story-${tapes[0].story}.webp`)} alt="" />
      <span class="label">{t('A voice you know')}</span>
      <strong>{t('{name} reads', { name: tapes[0].by })}</strong>
      <span class="go">{t('Listen')} →</span>
    </button>
  {/if}

  {#if verseText && verseBook}
    <section class="verse pop" style="--d:1" aria-labelledby="kids-verse">
      <h2 id="kids-verse">{t('Verse to remember')}</h2>
      <p class="words">{verseText}</p>
      <button class="ref" onclick={() => go({ book: vb, chapter: vc, verse: vv })}>{verseBook.name} {vc}:{vv}</button>
    </section>
  {/if}

  {#if siege.on}
    <section class="askme pop" style="--d:2" aria-labelledby="kids-ask">
      <h2 id="kids-ask">{t('Ask Siege a question')}</h2>
      {#if canVoice() && canHear()}
        <button class="aloud" onclick={talk}>
          <svg viewBox="0 0 24 24" width="44" height="44" aria-hidden="true"><path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4" /></svg>
          <strong>{t('Say it out loud')}</strong>
          <span>{t('Tap, ask, and Siege talks back')}</span>
        </button>
      {/if}
      <div class="bubbles">
        {#each KID_QUESTIONS as q, i (q)}
          <button class="bubble" style={`--i:${i}`} onclick={() => askSiege(q)}>{t(q)}</button>
        {/each}
      </div>
    </section>
  {/if}

  {#if data}
    <section class="shelf pop" style="--d:3" aria-labelledby="kids-books">
      <h2 id="kids-books">{t('All the story books')}</h2>
      <div class="books">
        {#each data.books as b (b.number)}
          <button class="book" onclick={() => openStory(String(b.number))}>
            <img src={at(`data/stories/book-${b.number}.webp`)} alt="" loading="lazy" />
            <span>{b.title}</span>
          </button>
        {/each}
      </div>
    </section>
  {/if}

  <section class="pray pop" style="--d:4" aria-labelledby="kids-pray">
    <h2 id="kids-pray">{t('A little prayer')}</h2>
    <p>{t('Dear God, thank you for today. Help me to be kind, to tell the truth and to love others like Jesus. Amen.')}</p>
  </section>
</div>

<style>
  .kids {
    --sky: #1b2a6b;
    --sun: #ffc94d;
    --coral: #ff7a59;
    --mint: #5fd3b3;
    --cream: #fff6e3;
    max-width: 760px;
    margin: 0 auto;
    padding: 12px 16px 120px;
    font-family: 'Atkinson Hyperlegible', system-ui, sans-serif;
    color: var(--cream);
  }
  header { position: relative; padding: 28px 4px 18px; overflow: visible; }
  .sun {
    position: absolute;
    right: -18px;
    top: -26px;
    width: 96px;
    height: 96px;
    z-index: 0;
    border-radius: 50%;
    background: radial-gradient(circle at 40% 40%, #fff3b0, var(--sun) 55%, #ff9f3d);
    box-shadow: 0 0 60px 10px #ffc94d66;
    animation: bob 6s ease-in-out infinite;
  }
  @keyframes bob { 0%, 100% { transform: translateY(0) rotate(0); } 50% { transform: translateY(-8px) rotate(8deg); } }
  .hello, h1 { position: relative; z-index: 1; padding-right: 72px; }
  .hello { margin: 0; font-size: 1.1rem; color: var(--sun); font-weight: 700; }
  h1 { margin: 2px 0 0; font-family: 'Zilla Slab', Georgia, serif; font-size: clamp(2.2rem, 10vw, 3.2rem); line-height: 1; color: #fff; }
  h2 { margin: 0 0 12px; font-family: 'Zilla Slab', Georgia, serif; font-size: 1.5rem; color: #fff; }

  .pop { animation: pop 620ms cubic-bezier(0.34, 1.56, 0.64, 1) both; animation-delay: calc(var(--d) * 90ms); }
  @keyframes pop { from { opacity: 0; transform: translateY(24px) scale(0.96); } to { opacity: 1; transform: none; } }
  .still .pop, .still .sun, .still .bubble { animation: none; }

  .story {
    display: grid;
    width: 100%;
    margin: 6px 0 22px;
    padding: 0 0 20px;
    border: 0;
    border-radius: 28px;
    overflow: hidden;
    text-align: left;
    color: #1a1230;
    background: var(--sun);
    box-shadow: 0 16px 0 -6px #c98a1f, 0 30px 60px -20px #000;
    cursor: pointer;
    transition: transform 180ms cubic-bezier(0.34, 1.56, 0.64, 1);
  }
  .story:active { transform: scale(0.97); }
  .story img { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; }
  .story .label { margin: 16px 20px 0; font-weight: 700; text-transform: uppercase; letter-spacing: 0.12em; font-size: 0.8rem; }
  .story strong { margin: 4px 20px 0; font-family: 'Zilla Slab', Georgia, serif; font-size: 2rem; line-height: 1.05; }
  .story .go { margin: 12px 20px 0; justify-self: start; padding: 10px 18px; border-radius: 999px; background: #1a1230; color: var(--sun); font-weight: 700; }

  section { margin: 0 0 22px; padding: 22px 20px; border-radius: 28px; }
  .verse { background: linear-gradient(150deg, #3a4bd8, var(--sky)); box-shadow: 0 14px 0 -6px #111a4d; }
  .words { margin: 0 0 14px; font-size: 1.45rem; line-height: 1.4; font-weight: 700; }
  .ref { min-height: 44px; padding: 0 18px; border: 0; border-radius: 999px; background: var(--cream); color: var(--sky); font-weight: 700; font-size: 1rem; }

  .askme { background: linear-gradient(150deg, #19a385, #0f6b5a); box-shadow: 0 14px 0 -6px #094438; }
  .aloud { display: grid; justify-items: center; gap: 6px; width: 100%; margin-bottom: 14px; padding: 20px 16px 22px; border: 0; border-radius: 28px; background: #ffd34d; color: #3a2500; font: inherit; cursor: pointer; box-shadow: 0 9px 0 -1px #b98500; transition: transform 120ms, box-shadow 120ms; }
  .aloud:active { transform: translateY(6px); box-shadow: 0 3px 0 -1px #b98500; }
  .aloud:focus-visible { outline: 4px solid #fff; outline-offset: 3px; }
  .aloud svg { fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; }
  .aloud strong { font-size: 1.5rem; line-height: 1.1; }
  .bubbles { display: flex; flex-wrap: wrap; gap: 10px; }
  .bubble {
    min-height: 48px;
    padding: 10px 18px;
    border: 0;
    border-radius: 22px 22px 22px 6px;
    background: var(--cream);
    color: #0f4d41;
    font: inherit;
    font-weight: 700;
    font-size: 1rem;
    text-align: left;
    animation: pop 520ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
    animation-delay: calc(300ms + var(--i) * 60ms);
    transition: transform 160ms ease-out;
  }
  .bubble:active { transform: scale(0.95); }

  .shelf { background: #2a1d4f; box-shadow: 0 14px 0 -6px #160f2c; }
  .books { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 14px; }
  .book { display: grid; gap: 6px; padding: 0; border: 0; background: none; color: var(--cream); font: inherit; font-weight: 700; font-size: 0.9rem; text-align: center; }
  .book img { width: 100%; aspect-ratio: 3 / 4; object-fit: cover; border-radius: 14px; box-shadow: 0 8px 0 -3px #0005; transition: transform 200ms cubic-bezier(0.34, 1.56, 0.64, 1); }
  .book:active img { transform: scale(0.95) rotate(-2deg); }

  .pray { background: linear-gradient(150deg, var(--coral), #d94d6a); box-shadow: 0 14px 0 -6px #8f2a40; }
  .pray p { margin: 0; font-size: 1.2rem; line-height: 1.5; font-weight: 700; }

  button:focus-visible { outline: 3px solid #fff; outline-offset: 3px; }
</style>
