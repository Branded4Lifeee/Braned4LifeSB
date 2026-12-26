<script lang="ts">
  import { t, msg } from './i18n/index.svelte';
  // Explore: every way into the Bible beyond the chapter you are reading, as a
  // few rooms with a picture each. A room opens to a short list.
  import { at } from './base';
  import { newLook } from './preview';
  import { MOMENT_PAGES, viewOf, type Room as MomentRoom } from './moments/pages';
  import { ROOM_PAGES, WINGS, type Wing } from '../rooms/list';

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

  const moments = (room: MomentRoom, keys: string[]): Item[] => MOMENT_PAGES.filter((p) => p.room === room && keys.includes(p.key)).map((p) => [viewOf(p), p.title, p.under]);

  const wing = (key: Wing, under: string, art: string): Room => ({
    key,
    title: WINGS[key].title,
    under,
    art,
    wide: true,
    groups: WINGS[key].groups.map(([label, keys]) => [label, keys.map((k) => ROOM_PAGES.find((p) => p.key === k)!).map((p): Item => [`${key}/${p.key}`, p.title, p.under])]),
  });

  // With two of the live pages, which are not rooms (src/lib/live).
  const MAKE = wing('make', msg('A study wall, a printed book, sermons, voices and tap cards'), '036');
  MAKE.groups!.push([msg('To be heard'), [
    ['live/sermon', msg('Sermon pages'), msg('Record it, and it becomes a page to share')],
    ['live/voices', msg('Voices on the verse'), msg('Your group’s own voices, beside the words')],
  ]]);

  const ROOMS: Room[] = [
    { key: 'books', title: msg('Every book'), under: msg('All 232, by tradition and age'), art: '063', wide: true, view: 'library' },
    wing('daily', msg('Start my day, one thing to do, a memory house'), '093'),
    wing('sight', msg('Walk through paintings, and see the places a hundred years ago'), '088'),
    MAKE,
    { key: 'games', title: msg('Games'), under: msg('Daily puzzle, sword drill, cards and the scribe’s desk'), art: '052', wide: true, view: 'games' },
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
    wing('world', msg('Stand where it happened, watch empires rise, follow the ark'), '038'),
    {
      key: 'now',
      title: msg('For this moment'),
      under: msg('Awake, afraid, angry, thankful'),
      art: '064',
      groups: [['', moments('now', ['night', 'sos', 'breathe', 'burn', 'talk', 'thanks', 'rest'])]],
    },
    {
      key: 'discover',
      title: msg('Discover'),
      under: msg('Words, names, lost books'),
      art: '058',
      groups: [
        [msg('New every day'), moments('discover', ['word', 'history'])],
        [msg('Look closer'), moments('discover', ['names', 'lost', 'acrostics', 'cost', 'city'])],
        [msg('Make and share'), moments('discover', ['coloring', 'stickers', 'iphone'])],
      ],
    },
    {
      key: 'listen',
      title: msg('Listen'),
      under: msg('Sleep psalms, beats, battle cries'),
      art: '069',
      wide: true,
      groups: [
        [msg('Quiet'), moments('listen', ['sleep', 'whisper', 'beats', 'theater'])],
        [msg('Say and sing'), moments('listen', ['echo', 'pray', 'hymns', 'original'])],
        [msg('On the move'), moments('listen', ['drop', 'minute', 'commute', 'workout', 'battle'])],
        [msg('To share'), moments('listen', ['clip'])],
        [msg('Look closer'), moments('listen', ['instruments'])],
      ],
    },
    {
      key: 'page',
      title: msg('A smarter page'),
      under: msg('Four Gospels at once, puns, voices, letters'),
      art: '091',
      wide: true,
      groups: [
        [msg('Read it another way'), moments('page', ['chats', 'gospels', 'letters', 'look'])],
        [msg('Under the English'), moments('page', ['untranslatable', 'puns', 'families', 'travel'])],
        [msg('Beside the Bible'), moments('page', ['josephus', 'claims', 'canon'])],
        [msg('With Siege'), moments('page', ['witness', 'detective', 'thread'])],
      ],
    },
    wing('life', msg('New believer, freedom, grief, letters to God'), '075'),
    wing('sober', msg('A daily check-in, ten minutes with a craving, meetings'), '064'),
    wing('heart', msg('Verse tracks, road drills, a whole chapter, ride mode'), '015'),
    wing('dads', msg('Dad’s shelf, thirty nights, talks for the drive, things to build'), '061'),
    wing('easy', msg('One big button, pictures that talk, plain words, giant print'), '036'),
    wing('giveout', msg('Posters, flyers, pocket cards, and kits for a group, a ride or a shelter'), '063'),
    wing('wear', msg('Your verse on a shirt, stickers, a story in the collar, a coin'), '059'),
    wing('parish', msg('The week’s study, screens for Sunday, who serves, prayer, visits, weddings'), '082'),
    wing('tongues', msg('The Bible in Spanish out loud, learn English, letters home, learn to read'), '038'),
    wing('riders', msg('Ride days, made it home, help on the road, groups near you'), '029'),
    wing('giveback', msg('Open books, a Bible for someone, letters inside, your voice'), '063'),
    wing('onair', msg('Shows you missed, what just played, prayers and stories by voice'), '075'),
    wing('home', msg('Family altar, Grandma reads, street mode, the doors'), '082'),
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

  // A line icon for each page a room opens to (24 by 24, drawn with strokes).
  const ICON: Record<string, string> = {
    guides: 'M4 5h7a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4z M20 5h-7 M20 5v12h-7',
    compare: 'M4 5h6v14H4z M14 5h6v14h-6z',
    retold: 'M4 12a8 8 0 0 1 14-5.3 M20 4v4h-4 M20 12a8 8 0 0 1-14 5.3 M4 20v-4h4',
    quotes: 'M7 7h4v4c0 3-1.5 5-4 6 M15 7h4v4c0 3-1.5 5-4 6',
    variants: 'M6 4h9l4 4v12H6z M9 12h7 M9 16h4 M15 4v4h4',
    dictionary: 'M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z M5 18a2 2 0 0 1 2-2h12 M9 8h6',
    topics: 'M4 7h16 M4 12h16 M4 17h10',
    articles: 'M5 4h14v16H5z M8 8h8 M8 12h8 M8 16h5',
    kinds: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z',
    connect: 'M6 6a2 2 0 1 0 0 .1 M18 18a2 2 0 1 0 0 .1 M18 6a2 2 0 1 0 0 .1 M7.5 7.5l9 9 M8 6h8',
    packs: 'M4 8l8-4 8 4-8 4z M4 12l8 4 8-4 M4 16l8 4 8-4',
    plans: 'M5 5h14v15H5z M5 9h14 M9 3v4 M15 3v4 M8 13h3 M8 16h6',
    paths: 'M5 19c4 0 3-6 7-6s3-6 7-6 M5 19a1.5 1.5 0 1 0 0 .1 M19 7a1.5 1.5 0 1 0 0 .1',
    memory: 'M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z',
    learn: 'M3 9l9-5 9 5-9 5z M7 11v5c3 2 7 2 10 0v-5',
    aramaic: 'M4 6h16 M4 12h10 M4 18h16 M18 9l2 3-2 3',
    maps: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z M9 4v14 M15 6v14',
    timeline: 'M4 12h16 M7 8v8 M12 6v12 M17 9v6',
    charts: 'M12 4v4 M12 8l-6 5 M12 8l6 5 M6 13v4 M18 13v4 M4 17h4 M16 17h4',
    connections: 'M3 18c3-10 15-10 18 0 M7 18c2-5 8-5 10 0',
    glance: 'M4 4h4v4H4z M10 4h4v4h-4z M16 4h4v4h-4z M4 10h4v4H4z M10 10h4v4h-4z M4 16h4v4H4z',
    prayer: 'M12 3v6 M9 6h6 M6 21V11l6-3 6 3v10',
    prayerbook: 'M6 3h11a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M11 7v6 M9 9h4',
    light: 'M12 3v3 M12 18v3 M3 12h3 M18 12h3 M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
    feasts: 'M5 5h14v15H5z M5 9h14 M12 12l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z',
    guide: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M8.5 14.5c1.8 2 5.2 2 7 0 M9 10h.01 M15 10h.01',
    radio: 'M4 9h16v11H4z M7 9l10-5 M15 14a2 2 0 1 0 0 .1 M7 13h4 M7 16h4',
  };

  for (const p of MOMENT_PAGES) ICON[viewOf(p)] = p.icon;
  ICON['live/sermon'] = 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z M6 11a6 6 0 0 0 12 0 M12 17v4 M8 21h8';
  ICON['live/voices'] = 'M4 5h16v11h-8l-5 4v-4H4z M8 9v3 M11 8v5 M14 9v3 M17 10v1';
  for (const p of ROOM_PAGES) ICON[`${p.wing}/${p.key}`] = p.icon;
  const go = (v: string) => {
    const [view, key] = v.split('/');
    open(view, key ?? null);
  };

  const shown = (v: string) => !(v === 'radio' && uk) && !(v === 'light' && held.includes('kjv'));
  const room = $derived(ROOMS.find((r) => r.key === opened && r.groups));
</script>

{#if room && newLook}
  <div class="pg room">
    <header class="banner" style="--art: url({at(`data/art/hero/${room.art}.webp`)})">
      <button class="back" onclick={() => onopen(null)}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>{t('Explore')}
      </button>
      <h1>{t(room.title)}</h1>
      <p>{t(room.under)}</p>
    </header>
    {#each room.groups ?? [] as [label, items], g (g)}
      {#if label}<h2 class="group">{t(label)}</h2>{/if}
      <nav class="cards" aria-label={t(label || room.title)}>
        {#each items.filter(([v]) => shown(v)) as [view, title, under], i (view)}
          <button class="card" style="--i: {i + g * 3}" onclick={() => go(view)}>
            <span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22"><path d={ICON[view] ?? 'M12 5v14 M5 12h14'} /></svg></span>
            <strong>{t(title)}</strong>
            <span class="under">{t(under)}</span>
          </button>
        {/each}
      </nav>
    {/each}
  </div>
{:else if room}
  <div class="pg">
    <button class="back" onclick={() => onopen(null)}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>{t('Explore')}
    </button>
    <h1>{t(room.title)}</h1>
    {#each room.groups ?? [] as [label, items], g (g)}
      {#if label}<h2>{t(label)}</h2>{:else}<div class="gap"></div>{/if}
      <nav aria-label={t(label || room.title)}>
        {#each items.filter(([v]) => shown(v)) as [view, title, under], i (view)}
          <button class="row" style="--i: {i}" onclick={() => go(view)}><strong>{t(title)}</strong><span>{t(under)}</span></button>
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
  /* New look: a room opens under its own picture, and its pages are cards
     with an icon each, two to a row, instead of a plain list. */
  .room .banner {
    position: relative;
    display: grid;
    align-content: end;
    gap: var(--space-1);
    min-height: 260px;
    margin: calc(-1 * var(--space-5)) calc(-1 * var(--space-5)) var(--space-4);
    padding: var(--space-5);
    background:
      linear-gradient(to top, var(--base) 6%, color-mix(in srgb, var(--base) 55%, transparent) 55%, color-mix(in srgb, var(--base) 25%, transparent)),
      var(--art) 50% 30% / cover;
  }
  .room .banner .back {
    position: absolute;
    top: var(--space-3);
    left: var(--space-4);
    padding: 0 var(--space-3);
    border-radius: 999px;
    background: color-mix(in srgb, var(--base) 70%, transparent);
    color: var(--text);
  }
  .room .banner h1 {
    margin: 0;
  }
  .room .banner p {
    margin: 0;
    color: color-mix(in srgb, var(--text) 78%, var(--muted));
  }
  .room .group {
    margin-top: var(--space-6);
  }
  .cards {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-3);
    margin-top: var(--space-3);
  }
  .card {
    display: grid;
    align-content: start;
    gap: 6px;
    min-height: 150px;
    padding: var(--space-4);
    border-radius: var(--radius-lg);
    border: 1px solid color-mix(in srgb, var(--accent) 16%, var(--line));
    background: linear-gradient(180deg, color-mix(in srgb, var(--accent) 6%, var(--surface)), var(--surface));
    box-shadow: var(--elev-1);
    color: var(--text);
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition:
      border-color 200ms ease,
      transform 160ms cubic-bezier(0.23, 1, 0.32, 1);
    animation: card-in 420ms cubic-bezier(0.23, 1, 0.32, 1) backwards;
    animation-delay: calc(min(var(--i), 8) * 40ms);
  }
  .card:active {
    transform: scale(0.97);
  }
  @media (hover: hover) and (pointer: fine) {
    .card:hover {
      border-color: color-mix(in srgb, var(--accent) 45%, var(--line));
    }
  }
  .card .ico {
    display: grid;
    place-items: center;
    width: 42px;
    height: 42px;
    margin-bottom: var(--space-2);
    border-radius: 12px;
    background: color-mix(in srgb, var(--accent) 14%, transparent);
    color: var(--accent);
  }
  .card .ico svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .card strong {
    font-family: var(--reading-font);
    font-weight: 500;
    font-size: 1.08rem;
    line-height: 1.2;
  }
  .card .under {
    color: var(--muted);
    font-size: 0.86rem;
    line-height: 1.35;
  }
  @keyframes card-in {
    from {
      opacity: 0;
      transform: translateY(12px);
    }
  }
  @media (min-width: 720px) {
    .cards {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .card {
      animation: none;
    }
  }
</style>
