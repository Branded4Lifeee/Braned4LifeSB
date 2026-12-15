<script lang="ts">
  import { t, msg } from './i18n/index.svelte';
  // Explore: every way into the Bible beyond the chapter you are reading, as a
  // few rooms with a picture each. A room opens to a short list.
  import { at } from './base';
  import { newLook } from './preview';

  let {
    open,
    opened = null,
    onopen,
    country = null,
    held = [],
  }: { open: (view: string, key?: string | null) => void; opened?: string | null; onopen: (room: string | null) => void; country?: string | null; held?: string[] } = $props();
  const uk = $derived(!!country && ['GB', 'UK', 'GG', 'JE', 'IM'].includes(country.toUpperCase()));

  type Item = [view: string, title: string, under: string];
  type Room = { key: string; title: string; under: string; art: string; wide?: boolean; view?: string; groups?: [string, Item[]][] };

  const ROOMS: Room[] = [
    { key: 'books', title: msg('Every book'), under: msg('All 232, by tradition and age'), art: '063', wide: true, view: 'library' },
    { key: 'stories', title: msg('Stories'), under: msg('Seven picture books'), art: '057', view: 'stories' },
    {
      key: 'study',
      title: msg('Study'),
      under: msg('Guides, words and topics'),
      art: '036',
      groups: [
        [msg('The text'), [
          ['guides', msg('Book guides'), msg('Who wrote each book, and what to look for')],
          ['compare', msg('Side by side'), msg('One story as different books tell it')],
          ['retold', msg('Told again'), msg('Stories told twice, or retold by Josephus')],
          ['quotes', msg('The Old Testament in the New'), msg('Where the New Testament uses the old words')],
          ['variants', msg('Where the copies differ'), msg('What the oldest manuscripts leave out')],
        ]],
        [msg('Words and ideas'), [
          ['dictionary', msg('Dictionary'), msg('People, places and words')],
          ['topics', msg('Topics'), msg('Every verse on a subject')],
          ['articles', msg('Themes and people'), msg('Study Bible articles to read')],
          ['kinds', msg('Browse by kind'), msg('Parables, miracles, prayers and promises')],
          ['connect', msg('Connections'), msg('Follow how one verse leads to another')],
        ]],
      ],
    },
    {
      key: 'learn',
      title: msg('Learn'),
      under: msg('Plans, paths, languages'),
      art: '061',
      groups: [
        [msg('Step by step'), [
          ['packs', msg('Study packs'), msg('A plan, a theme and verses to learn, in one tap')],
          ['plans', msg('Reading plans'), msg('A little each day, with no dates to fall behind')],
          ['paths', msg('Study paths'), msg('Guided studies, a step at a time')],
          ['memory', msg('Learn by heart'), msg('Keep verses in your memory')],
        ]],
        [msg('The first languages'), [
          ['learn', msg('Learn Hebrew and Greek'), msg('The letters, then the words you will meet most')],
          ['aramaic', msg('Aramaic'), msg('The words Jesus spoke, and to hear them')],
        ]],
      ],
    },
    {
      key: 'see',
      title: msg('Maps and time'),
      under: msg('Places, timeline, charts'),
      art: '059',
      groups: [
        ['', [
          ['maps', msg('Maps'), msg('Every place, and the atlas in motion')],
          ['timeline', msg('Timeline'), msg('Every book in the order it was written')],
          ['charts', msg('Charts and family trees'), msg('Kings, judges, journeys, family lines and more')],
          ['connections', msg('Every connection'), msg('All the links between verses, at once')],
          ['glance', msg('Your Bible at a glance'), msg('Every chapter as a square, lit when read')],
        ]],
      ],
    },
    {
      key: 'pray',
      title: msg('Pray'),
      under: msg('Daily prayer, seasons, comfort'),
      art: '084',
      wide: true,
      groups: [
        ['', [
          ['prayer', msg('Daily prayer'), msg('Psalms, readings and the prayer book')],
          ['prayerbook', msg('Prayer book'), msg('The prayers of the church, for every day')],
          ['light', msg('Daily Light'), msg('A morning and an evening reading made of verses')],
          ['feasts', msg('Feasts and seasons'), msg('Church and Jewish feasts, with readings')],
          ['guide', msg('How are you?'), msg('Verses for what you are going through')],
          ['radio', msg('Christian radio'), msg('Stations for worship, gospel, hymns and more')],
        ]],
      ],
    },
  ];

  const shown = (v: string) => !(v === 'radio' && uk) && !(v === 'light' && held.includes('kjv'));
  const room = $derived(ROOMS.find((r) => r.key === opened && r.groups));
</script>

{#if room}
  <div class="pg">
    <button class="back" onclick={() => onopen(null)}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>{t('Explore')}
    </button>
    <h1>{t(room.title)}</h1>
    {#each room.groups ?? [] as [label, items], g (g)}
      {#if label}<h2>{t(label)}</h2>{:else}<div class="gap"></div>{/if}
      <nav aria-label={t(label || room.title)}>
        {#each items.filter(([v]) => shown(v)) as [view, title, under], i (view)}
          <button class="row" style="--i: {i}" onclick={() => open(view)}><strong>{t(title)}</strong><span>{t(under)}</span></button>
        {/each}
      </nav>
    {/each}
  </div>
{:else}
  <div class="pg">
    <h1>{t('Explore')}</h1>
    <button class="find" onclick={() => (newLook ? window.dispatchEvent(new CustomEvent('b4l:menu')) : open('search'))}>
      <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>
      {t('Verses, people, places, feelings')}
    </button>
    <nav class="tiles" aria-label={t('Explore')}>
      {#each ROOMS as r, i (r.key)}
        <button class="tile" class:wide={r.wide} style="--i: {i}" onclick={() => (r.view ? open(r.view) : onopen(r.key))}>
          <img src={at(`data/art/hero/${r.art}.webp`)} alt="" loading={i < 3 ? 'eager' : 'lazy'} decoding="async" />
          <span class="words"><strong>{t(r.title)}</strong><span>{t(r.under)}</span></span>
        </button>
      {/each}
    </nav>
  </div>
{/if}

<style>
  .back svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .gap {
    height: var(--space-4);
  }
  .find {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: 52px;
    margin: var(--space-4) 0 var(--space-5);
    padding: 0 var(--space-5);
    border-radius: 999px;
    border: 1px solid var(--line);
    background: color-mix(in srgb, var(--surface) 70%, transparent);
    color: var(--muted);
    font: inherit;
    text-align: left;
    cursor: text;
    transition: border-color var(--dur-quick);
  }
  .find:hover {
    border-color: var(--muted);
  }
  .find svg {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
  }
  .tiles {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-3);
  }
  .tile {
    position: relative;
    height: 176px;
    padding: 0;
    overflow: hidden;
    border-radius: 18px;
    border: 1px solid color-mix(in srgb, var(--line) 80%, transparent);
    background: var(--surface);
    color: #f2ebdf;
    font: inherit;
    text-align: left;
    cursor: pointer;
    isolation: isolate;
    animation: pg-rise var(--dur-calm) var(--ease-out) both;
    animation-delay: calc(var(--i) * 45ms);
  }
  .tile.wide {
    grid-column: span 2;
    height: 156px;
  }
  .tile img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 50% 35%;
    filter: grayscale(0.3) sepia(0.25) brightness(0.82);
    transition: transform 900ms var(--ease-out);
    z-index: -2;
  }
  .tile::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    background: linear-gradient(to top, rgb(11 9 8 / 0.92) 12%, rgb(11 9 8 / 0.35) 55%, transparent 80%);
  }
  .tile:hover img {
    transform: scale(1.04);
  }
  .tile:active {
    transform: scale(0.985);
  }
  .words {
    position: absolute;
    left: 14px;
    right: 12px;
    bottom: 12px;
    display: grid;
    gap: 2px;
  }
  .words strong {
    font-family: var(--reading-font);
    font-weight: 400;
    font-size: 1.22rem;
    line-height: 1.15;
  }
  .words span {
    font-size: 0.8rem;
    color: #cfc3b2;
  }
  @media (min-width: 720px) {
    .tile {
      height: 210px;
    }
    .tile.wide {
      height: 190px;
    }
  }
  /* New look: deeper cards, warm rim light, a gentle lift on hover. */
  :global(html[data-look='new']) .pg > h1 {
    font-family: var(--reading-font);
    font-weight: 400;
    font-size: clamp(2.1rem, 7vw, 2.8rem);
    letter-spacing: -0.01em;
  }
  :global(html[data-look='new']) .find {
    min-height: 56px;
    border-radius: var(--radius-lg);
    background: var(--raised);
    box-shadow: var(--elev-1);
    border-color: color-mix(in srgb, var(--accent) 18%, var(--line));
  }
  :global(html[data-look='new']) .find:hover {
    border-color: color-mix(in srgb, var(--accent) 45%, var(--line));
  }
  :global(html[data-look='new']) .tiles {
    gap: var(--space-4);
  }
  :global(html[data-look='new']) .tile {
    border-radius: var(--radius-lg);
    box-shadow: var(--elev-2);
    border-color: color-mix(in srgb, var(--accent) 14%, transparent);
    transition:
      transform var(--dur-2) var(--ease-out),
      box-shadow var(--dur-2) var(--ease-out),
      border-color var(--dur-2) var(--ease-out);
  }
  :global(html[data-look='new']) .tile::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 1;
    border-radius: inherit;
    pointer-events: none;
    box-shadow: inset 0 1px 0 color-mix(in srgb, var(--accent) 22%, transparent);
  }
  :global(html[data-look='new']) .tile img {
    filter: grayscale(0.2) sepia(0.3) brightness(0.86) contrast(1.04);
  }
  @media (hover: hover) {
    :global(html[data-look='new']) .tile:hover {
      transform: translateY(-3px);
      box-shadow: var(--elev-3);
      border-color: color-mix(in srgb, var(--accent) 38%, transparent);
    }
  }
  :global(html[data-look='new']) .tile:active {
    transform: scale(0.98);
    transition-duration: var(--dur-1);
  }
  :global(html[data-look='new']) .words strong {
    font-size: 1.34rem;
  }
  @media (min-width: 720px) {
    :global(html[data-look='new']) .tiles {
      grid-template-columns: repeat(3, 1fr);
    }
    :global(html[data-look='new']) .tile.wide {
      grid-column: span 3;
      height: 220px;
    }
    /* Six rooms: the last one widens so the final row has no hole. */
    :global(html[data-look='new']) .tile:last-child {
      grid-column: span 2;
      height: 210px;
    }
  }
  /* Bold pass: each room is unveiled by a wipe of light, and its picture
     drifts against the scroll like a window onto a deeper scene. */
  :global(html[data-look='new']) .tile {
    animation: unveil 1000ms cubic-bezier(0.22, 1, 0.36, 1) both;
    animation-delay: calc(120ms + var(--i) * 90ms);
  }
  @keyframes unveil {
    from {
      clip-path: inset(100% 0 0 0 round var(--radius-lg));
      transform: translateY(40px) scale(0.94);
      opacity: 0;
    }
    to {
      clip-path: inset(0 0 0 0 round var(--radius-lg));
    }
  }
  :global(html[data-look='new']) .tile::after {
    background:
      linear-gradient(115deg, transparent 35%, color-mix(in srgb, var(--accent) 30%, transparent) 50%, transparent 65%) -200% 0 / 250% 100% no-repeat,
      linear-gradient(to top, rgb(11 9 8 / 0.94) 10%, rgb(11 9 8 / 0.3) 55%, transparent 80%);
    animation: sheen 1600ms cubic-bezier(0.22, 1, 0.36, 1) both;
    animation-delay: calc(500ms + var(--i) * 90ms);
  }
  @keyframes sheen {
    from {
      background-position: -200% 0, 0 0;
    }
    to {
      background-position: 200% 0, 0 0;
    }
  }
  @supports (animation-timeline: view()) {
    :global(html[data-look='new']) .tile img {
      inset: -12% 0;
      height: 124%;
      animation: parallax linear both;
      animation-timeline: view();
    }
  }
  @keyframes parallax {
    from {
      transform: translateY(-8%);
    }
    to {
      transform: translateY(8%);
    }
  }
  :global(html[data-look='new']) .words strong {
    font-size: 1.5rem;
    text-shadow: 0 2px 20px rgb(0 0 0 / 0.6);
  }
  :global(html[data-look='new']) .pg > h1 {
    font-size: clamp(2.8rem, 12vw, 4rem);
    animation: unveil-text 900ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }
  @keyframes unveil-text {
    from {
      opacity: 0;
      transform: translateY(0.4em);
      filter: blur(10px);
      letter-spacing: 0.08em;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    :global(html[data-look='new']) .tile,
    :global(html[data-look='new']) .tile::after,
    :global(html[data-look='new']) .tile img,
    :global(html[data-look='new']) .pg > h1 {
      animation: none;
    }
  }
</style>
