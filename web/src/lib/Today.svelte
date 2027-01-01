<script lang="ts">
  import { clipOf } from './sound/clipAt';
  import { shareCreation } from './share/share';
  import { season } from '../rooms/easter';
  import { MOMENTS, historyFor, smallHours } from './moments/moments';
  import { dayNumber as kidDay } from './kids';
  import { siege, openSiege } from './siege/siege.svelte';
  import { t, lang, locale } from './i18n/index.svelte';
  // Where the site opens, as lib/today/today_screen.dart: today's reading over
  // its picture, and under it only what is waiting for the reader.
  import { onMount } from 'svelte';
  import { at } from './base';
  import { newLook } from './preview';
  import { allEngravings, chapter as loadChapter, type Book, type Engraving } from './data';
  import type { Place } from './settings.svelte';
  import { onChange, memories } from './user/store';
  import { saving } from './user/status.svelte';
  import BackupNudge from './BackupNudge.svelte';
  import ForYou from './guide/ForYou.svelte';
  import DayStart from './DayStart.svelte';
  import Invite from './room/Invite.svelte';
  import { settings as chosen } from './settings.svelte';
  import { aroundOf, aroundText } from './page/around.svelte';
  import PairCard from './PairCard.svelte';
  import Streak from './Streak.svelte';
  import DevotionalCard from './DevotionalCard.svelte';
  import { noteReadingDay } from './streak';
  import { allFeasts, upcomingFeasts, feastDate, daysUntil, todayCount, type FeastDay } from './feasts';
  import { studyPaths, findPath, progress, activePath, pathSteps } from './paths';
  import { lectionary, churchDay, appointment, officeSummary, eveningAt } from './prayer';
  import { allPlans, planDays, minutes, runs, daysRead, followed, activePlan, nextDay, setDayRead, setActive, unfollow, type Plan, type Passage } from './plans';

  let {
    books,
    last,
    go,
    resume,
    openPlans,
    openGuide,
    openPrayer,
    openFeasts,
    openLight,
    openPath,
    openMemory,
    openYours,
    openTogether,
    openDevotional,
    openMoment,
    openPage,
    held = [],
  }: {
    books: Book[];
    last: Place;
    go: (p: Place) => void;
    resume: () => void;
    openPlans: (key?: string) => void;
    openGuide: () => void;
    openPrayer: () => void;
    openFeasts: () => void;
    openLight: () => void;
    openMoment: (room: 'now' | 'discover' | 'home' | 'life' | 'daily', key: string) => void;
    openPage: (view: string) => void;
    openPath: (id: string | null, step?: number | null) => void;
    openMemory: () => void;
    openYours: () => void;
    openTogether: () => void;
    openDevotional: () => void;
    held?: string[];
  } = $props();

  /** Advent or Holy Week: a door a day (src/rooms/pages/Doors.svelte). */
  const doors = season();

  /** Engravings that head Today on days whose reading has none of its own. */
  const TURNS = [57, 68, 78, 36, 91, 92, 63];

  interface Row {
    plan: Plan;
    day: number;
    chapters: Passage[];
  }

  let today: Row | null = $state(null);
  let others: Row[] = $state([]);
  let following: string[] = $state([]);
  let firstVerse = $state('');
  let art: Engraving | null = $state(null);
  let pictured = $state(false);
  let todayMinutes = $state(0);
  let ready = $state(false);
  let prayer = $state('');
  let feast: FeastDay | null = $state(null);
  let practise = $state(0);
  let study: { id: string; next: number; under: string } | null = $state(null);

  /** The verse of the day, the same one the verse box and the add-on show (data/daily.json). */
  let verse: { ref: string; text: string; place: Place | null } | null = $state(null);

  const now = new Date();
  const word = MOMENTS.words[kidDay(now) % MOMENTS.words.length];
  const past = historyFor(now);
  const greeting = $derived(now.getHours() < 12 ? t('Good morning') : now.getHours() < 18 ? t('Good afternoon') : t('Good evening'));
  /** A feast's date and how far off it is, in the chosen language. */
  const when = (day: number) => {
    if (lang.code === 'en') return `${feastDate(day)}, ${daysUntil(day, now)}`;
    const n = day - todayCount(now);
    const date = new Date(day * 86400000).toLocaleDateString(locale(), { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
    return `${date}, ${n === 0 ? t('today') : n === 1 ? t('tomorrow') : t('in {n} days', { n })}`;
  };
  const dayNumber = Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(1970, 0, 1)) / 86400000);
  const bookName = (id: number) => books.find((b) => b.id === id)?.name ?? '';

  async function refresh() {
    const [plans, keys, active] = await Promise.all([allPlans().catch(() => [] as Plan[]), followed(), activePlan()]);
    following = keys;
    const rows: Row[] = [];
    for (const key of keys) {
      const plan = plans.find((p) => p.key === key);
      if (!plan) continue;
      const day = nextDay(plan, await daysRead(key));
      rows.push({ plan, day, chapters: day < plan.days ? ((await planDays(plan, books))[day] ?? []) : [] });
    }
    // The plan last worked on, or else any being followed.
    const current = rows.find((r) => r.plan.key === active) ?? rows[0];
    const head = current && current.day < current.plan.days && current.chapters.length ? current : null;
    today = head;
    others = rows.filter((r) => r !== head);
    todayMinutes = head ? await minutes(head.chapters) : 0;
    await pickArt();
    ready = true;
  }

  /** The art for the reading, else for where the reader is, else the day's turn. */
  async function pickArt() {
    const all = await allEngravings().catch(() => [] as Engraving[]);
    const t = today as Row | null;
    const chapters = t ? t.chapters : [last];
    for (const c of chapters) {
      const found = all.find((a) => a.book === c.book && a.chapter === c.chapter);
      if (found) {
        art = found;
        pictured = true;
        return;
      }
    }
    art = all.find((a) => a.n === TURNS[dayNumber % TURNS.length]) ?? null;
    pictured = false;
  }

  onMount(() => {
    fetch(at('data/daily.json'))
      .then((r) => (r.ok ? r.json() : null))
      .then((d: [string, string, string, number, number][] | null) => {
        const v = d?.length ? d[dayNumber % d.length] : null;
        if (!v) return;
        const b = books.find((x) => x.code === v[2]);
        verse = { ref: v[0], text: v[1], place: b ? { book: b.id, chapter: v[3], verse: v[4] } : null };
      })
      .catch(() => {});
    lectionary()
      .then((lect) => {
        const a = appointment(lect, churchDay(lect, now.getFullYear(), now.getMonth() + 1, now.getDate()));
        const evening = eveningAt(now);
        prayer = `${a.title}. ${evening ? t('Evening Prayer') : t('Morning Prayer')}: ${officeSummary(evening ? a.evening : a.morning)}`;
      })
      .catch(() => {});
    // Verses due for practice.
    const countDue = () => memories().then((m) => (practise = m.filter((x) => x.due <= dayNumber).length)).catch(() => {});
    void countDue();
    const stopMemory = onChange((what) => what === 'memory' && void countDue());
    // The study path being followed, unless it is finished.
    void Promise.all([studyPaths(), activePath()])
      .then(async ([all, id]) => {
        const p = findPath(all, books, id);
        if (!p) return;
        const next = progress(await pathSteps(p.id), p).next;
        if (next < p.steps.length) study = { id: p.id, next, under: `${p.title}: ${t('step {n} of {all}', { n: next + 1, all: p.steps.length })}` };
      })
      .catch(() => {});
    // The next feast within a fortnight, church or Jewish.
    allFeasts()
      .then((f) => {
        const next = upcomingFeasts(f, now, 1)[0];
        if (next && next.day - todayCount(now) <= 14) feast = next;
      })
      .catch(() => {});
    void refresh();
    if (!today) {
      void loadChapter(last.book, last.chapter)
        .then((v) => (firstVerse = v.find((x) => x.label !== '0')?.english ?? ''))
        .catch(() => {});
    }
    const stop = onChange((what) => {
      if (what === 'kv' || what === 'read') void refresh();
    });
    return () => {
      stop();
      stopMemory();
    };
  });

  const todayRuns = $derived.by(() => {
    const t = today as Row | null;
    return t ? runs(t.chapters, books) : [];
  });

  function readToday() {
    if (!today || !todayRuns[0]) return resume();
    void setActive(today.plan.key);
    go(todayRuns[0].start);
  }

  function markDay() {
    if (!today) return;
    const { plan, day } = today;
    void noteReadingDay();
    void saving(setActive(plan.key).then(() => setDayRead(plan.key, day, true)));
  }

  async function shareVerse() {
    const v = verse;
    if (!v) return;
    const text = `“${v.text}” ${v.ref}${around && aroundOpen ? `\n\n${aroundText(around)}` : ''}`;
    const url = `${location.origin}${at('')}`;
    await shareCreation({ words: v.text, reference: v.ref, text: `${text}\n${url}` }, { place: v.place, onclip: v.place ? () => { clipOf(v.place!); openPage('listen/clip'); } : undefined });
  }

  /** "JER 29:11", when it is one of the hundred verses quoted by themselves. */
  const around = $derived.by(() => {
    const p = verse?.place;
    const code = p && books.find((b) => b.id === p.book)?.code;
    return code ? aroundOf(`${code} ${p.chapter}:${p.verse}`) : null;
  });
  let aroundOpen = $state(false);

  const inGroup = $derived(following.some((k) => k.startsWith('own.g-')));

  async function startJohn() {
    const first = (await allPlans())[0];
    if (first) await saving(setActive(first.key));
  }
</script>

<div class="today">
  {#if newLook}
    <h1 class="hello"><span class="sr">{greeting}</span>{#each greeting.split(' ') as word, w (w)}{w ? ' ' : ''}<span class="whole" aria-hidden="true">{#each [...word] as ch, i (i)}<span class="ch" style="--c: {w * 5 + i}">{ch}</span>{/each}</span>{/each}</h1>
  {:else}
    <h1 class="hello">{greeting}</h1>
  {/if}
  {#if verse}
    {@const v = verse as { ref: string; text: string; place: Place | null }}
    <section class="hero" class:ready aria-labelledby="vod-title">
      {#if art}<img class="art" src={at(`data/${art.image}`)} alt="" decoding="async" />{/if}
      <div class="fade" aria-hidden="true"></div>
      {#if newLook}<div class="rays" aria-hidden="true"></div>{/if}
      <div class="words">
        <h2 id="vod-title">{t('Verse of the day')}</h2>
        {#if newLook}
          <p class="vod" lang="en"><span class="sr">{v.text}</span>{#each v.text.split(' ') as word, i (i)}<span class="w" style="--w: {i}" aria-hidden="true">{word}</span>{' '}{/each}</p>
        {:else}
          <p class="vod" lang="en">{v.text}</p>
        {/if}
        <div class="vod-foot">
          <span>{v.ref}</span>
          <span class="acts">
            {#if around}<button class="soft" aria-expanded={aroundOpen} onclick={() => (aroundOpen = !aroundOpen)}>{t('Read around it')}</button>{/if}
            {#if v.place}<button class="soft" onclick={() => v.place && go(v.place)}>{t('Read in context')}</button>{/if}
            <button class="soft round" onclick={shareVerse} aria-label={t('Share the verse')}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3v13M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" /></svg>
            </button>
          </span>
        </div>
        {#if around && aroundOpen}
          <dl class="around"><dt>{t('Who is speaking, and to whom')}</dt><dd>{around[0]}</dd><dt>{t('Just before')}</dt><dd>{around[1]}</dd><dt>{t('Just after')}</dt><dd>{around[2]}</dd></dl>
        {/if}
      </div>
    </section>
  {/if}

  {#if newLook && !chosen.room && !chosen.roomAsked && !chosen.kids && !('B4L' in globalThis)}<Invite />{/if}
  <ForYou open={openPage} />
  <DayStart open={(key) => openMoment('daily', key)} />

  <section class="next" aria-labelledby="next-title">
    {#if today}
      <div class="next-top"><h2 id="next-title">{t('Today’s reading')}</h2><span>{t('Day {n} of {all}', { n: today.day + 1, all: today.plan.days })}</span></div>
      <div class="next-main">
        <div class="next-words">
          <strong>{todayRuns.map((r) => r.label).join(', ')}</strong>
          <span>{today.plan.title}{todayMinutes ? ` · ${t('about {n} min', { n: todayMinutes })}` : ''}</span>
        </div>
        <button class="primary" onclick={readToday}>{t('Read')}</button>
      </div>
      <div class="bar" aria-hidden="true"><div style="width: {Math.round(((today.day) / today.plan.days) * 100)}%"></div></div>
      <button class="link mark" onclick={markDay}>{t('✓ Mark day read')}</button>
    {:else}
      <div class="next-top"><h2 id="next-title">{t('Continue reading')}</h2></div>
      <div class="next-main">
        <div class="next-words">
          <strong>{bookName(last.book)} {last.chapter}</strong>
          {#if firstVerse}<span class="first">{firstVerse}</span>{/if}
        </div>
        <button class="primary" onclick={readToday}>{t('Read')}</button>
      </div>
    {/if}
    {#if pictured && art}<p class="pictured">{t('Pictured: {title}', { title: art.title })}</p>{/if}
  </section>

  <PairCard />

  <Streak />

  <DevotionalCard open={openDevotional} />

  {#if inGroup}
    <button class="group" onclick={openTogether}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="9" cy="8" r="3.2" /><circle cx="17" cy="9" r="2.5" /><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M15 14.2c3 0 5.5 1.8 5.5 4.8" /></svg>
      <span><strong>{t('Your group is reading')}</strong><small>{t('See who has read today')}</small></span>
    </button>
  {/if}

  <div class="rows">
    {#if today}
      <button class="row" onclick={resume}>
        <strong>Continue in {bookName(last.book)} {last.chapter}</strong>
        <span>{t('Where you left off')}</span>
      </button>
    {/if}
    {#each others as r (r.plan.key)}
      {#if r.day >= r.plan.days}
        <div class="row">
          <strong>{r.plan.title}</strong>
          <span>{t('Finished. Every day is ticked.')}</span>
          <button class="link" onclick={() => saving(unfollow(r.plan.key))}>{t('Take off Today')}</button>
        </div>
      {:else}
        {@const rs = runs(r.chapters, books)}
        <button class="row" onclick={() => rs[0] && go(rs[0].start)} disabled={!rs.length}>
          <strong>{r.plan.title}</strong>
          <span>{t('Day {n} of {all}', { n: r.day + 1, all: r.plan.days })}: {rs.map((x) => x.label).join(', ')}</span>
        </button>
      {/if}
    {/each}
    {#if practise}
      <button class="row" onclick={openMemory}>
        <strong>{practise === 1 ? t('1 verse to practice') : t('{n} verses to practice', { n: practise })}</strong>
        <span>{t('Learn by heart')}</span>
      </button>
    {/if}
    {#if study}
      {@const st = study as { id: string; next: number; under: string }}
      <button class="row" onclick={() => openPath(st.id, st.next)}>
        <strong>{t('Continue your study')}</strong>
        <span>{st.under}</span>
      </button>
    {/if}
    <BackupNudge {openYours} />
    {#if ready && !following.length}
      <div class="row">
        <button class="bare" onclick={() => openPlans()}>
          <strong>{t('Read a little each day')}</strong>
          <span>{t('Plans have no dates, so you cannot fall behind.')}</span>
        </button>
        <button class="link" onclick={startJohn}>{t('Start John')}</button>
      </div>
    {/if}
  </div>

  <section class="for" aria-labelledby="for-title">
    <h2 id="for-title">{t('For today')}</h2>
    <div class="cards">
      {#if doors}
        <button class="card" onclick={() => openMoment('home', 'doors')}>
          <small>{doors.kind === 'advent' ? t('Christmas') : t('Easter')}</small>
          <strong>{t('Door {n} is open', { n: doors.day })}</strong>
          <span>{t('A scene behind each door, one a day')}</span>
        </button>
      {/if}
      {#if smallHours(now)}
        <button class="card" onclick={() => openMoment('now', 'night')}>
          <small>{t('Awake?')}</small>
          <strong>{t('3 a.m.')}</strong>
          <span>{t('Awake in the dark: one psalm, one prayer')}</span>
        </button>
      {/if}
      <button class="card" onclick={openPrayer}>
        <small>{eveningAt(now) ? t('Evening prayer') : t('Morning prayer')}</small>
        <strong>{t('Daily prayer')}</strong>
        <span>{prayer || t('Morning and Evening Prayer for the day')}</span>
      </button>
      {#if feast}
        {@const f = feast as FeastDay}
        <button class="card" onclick={openFeasts}>
          <small>{t('Coming up')}</small>
          <strong>{f.feast.name}</strong>
          <span>{when(f.day)}</span>
        </button>
      {/if}
      {#if !held.includes('kjv')}
        <button class="card" onclick={openLight}>
          <small>{eveningAt(now) ? t('Evening') : t('Morning')}</small>
          <strong>{t('Daily Light')}</strong>
          <span>{t('A short reading made of verses')}</span>
        </button>
      {/if}
      {#if siege.on}
        <button class="card" onclick={() => openSiege()}>
          <small>{t('Ask anything')}</small>
          <strong>{t('Siege')}</strong>
          <span>{t('A Bible teacher who opens the verses with you')}</span>
        </button>
      {/if}
      <button class="card" onclick={openGuide}>
        <small>{t('When you need it')}</small>
        <strong>{t('How are you?')}</strong>
        <span>{t('Passages for how you feel')}</span>
      </button>
      <button class="card" onclick={() => openMoment('now', 'sos')}>
        <small>{t('Right now')}</small>
        <strong>{t('Emergency verses')}</strong>
        <span>{t('Fear, anger, temptation, grief')}</span>
      </button>
      <button class="card" onclick={() => openMoment('discover', 'word')}>
        <small>{t('Word of the day')}</small>
        <strong lang="en">{word[2]}</strong>
        <span lang="en">{word[3]}</span>
      </button>
      <button class="card" onclick={() => openMoment('discover', 'history')}>
        <small>{past.days ? t('Next, in {n} days', { n: past.days }) : t('On this day')}</small>
        <strong>{past.entry.year}</strong>
        <span lang="en">{past.entry.what}</span>
      </button>
    </div>
  </section>
</div>

<style>
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .today {
    max-width: 720px;
    margin: 0 auto;
    padding: var(--space-4) var(--space-4) 130px;
    box-sizing: border-box;
  }
  .hello {
    margin: var(--space-2) var(--space-2) var(--space-3);
    font-family: var(--ui-font);
    font-size: 0.74rem;
    font-weight: 600;
    letter-spacing: 0.22em;
    text-transform: uppercase;
    color: var(--muted);
  }
  .hero {
    position: relative;
    min-height: clamp(250px, 36vh, 380px);
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    overflow: hidden;
    border-radius: 24px;
    border: 1px solid color-mix(in srgb, var(--accent) 20%, transparent);
    background: var(--surface);
  }
  .art {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 50% 28%;
    opacity: 0;
    transform: scale(1.06);
    transition: opacity 900ms var(--ease-out), transform 2400ms var(--ease-out);
  }
  .ready .art {
    opacity: 1;
    transform: none;
  }
  .fade {
    position: absolute;
    inset: 0;
    background: linear-gradient(to top, var(--base) 4%, color-mix(in srgb, var(--base) 70%, transparent) 50%, color-mix(in srgb, var(--base) 15%, transparent) 100%);
  }
  .words {
    position: relative;
    padding: var(--space-5);
    animation: rise var(--dur-calm) var(--ease-out) both;
  }
  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(16px);
    }
  }
  .words h2,
  .next h2 {
    margin: 0;
    font-family: var(--ui-font);
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    color: var(--accent);
  }
  .vod {
    margin: var(--space-2) 0 var(--space-3);
    font-family: var(--reading-font);
    font-weight: 300;
    font-size: clamp(1.4rem, 5.4vw, 1.9rem);
    line-height: 1.25;
  }
  .vod-foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    color: color-mix(in srgb, var(--text) 80%, var(--muted));
    font-size: 0.92rem;
  }
  .around { margin: var(--space-4) 0 0; }
  .around dt { font: 600 0.78rem var(--ui-font); color: var(--accent); }
  .around dd { margin: 2px 0 var(--space-3); line-height: 1.5; }
  .acts {
    display: flex;
    gap: var(--space-2);
  }
  .soft {
    min-height: 40px;
    padding: 0 var(--space-4);
    border-radius: 999px;
    border: none;
    background: color-mix(in srgb, var(--text) 13%, transparent);
    color: var(--text);
    font: inherit;
    font-size: 0.88rem;
    font-weight: 600;
    cursor: pointer;
    backdrop-filter: blur(8px);
  }
  .soft.round {
    width: 40px;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .soft svg,
  .group svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.7;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .next {
    margin-top: var(--space-4);
    padding: var(--space-4) var(--space-5);
    border-radius: 22px;
    border: 1px solid color-mix(in srgb, var(--line) 80%, transparent);
    background: color-mix(in srgb, var(--surface) 85%, transparent);
    display: grid;
    gap: var(--space-3);
  }
  .next-top {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    font-size: 0.85rem;
    color: var(--muted);
  }
  .next-main {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
  }
  .next-words {
    display: grid;
    gap: 2px;
    min-width: 0;
  }
  .next-words strong {
    font-family: var(--heading-font), serif;
    font-weight: 400;
    font-size: 1.6rem;
    line-height: 1.15;
  }
  .next-words span {
    color: var(--muted);
    font-size: 0.92rem;
  }
  .next-words .first {
    font-family: var(--reading-font);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .bar {
    height: 4px;
    border-radius: 2px;
    background: color-mix(in srgb, var(--text) 10%, transparent);
  }
  .bar div {
    height: 100%;
    min-width: 4px;
    border-radius: 2px;
    background: linear-gradient(90deg, var(--glow), var(--accent));
  }
  .mark {
    min-height: 36px !important;
  }
  .group {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    margin-top: var(--space-3);
    padding: var(--space-3) var(--space-4);
    border-radius: 18px;
    border: 1px solid color-mix(in srgb, var(--glow) 35%, transparent);
    background: color-mix(in srgb, var(--glow) 10%, transparent);
    color: var(--text);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .group span {
    display: grid;
  }
  .group small {
    color: var(--muted);
    font-size: 0.86rem;
  }
  .group svg {
    color: var(--accent);
    flex: none;
  }
  .pictured {
    font-size: 0.8rem;
    color: var(--muted);
    margin: var(--space-1) 0 0;
  }
  .primary {
    min-height: 50px;
    padding: 0 var(--space-6);
    border-radius: 999px;
    border: none;
    background: var(--accent);
    color: var(--base);
    font: inherit;
    font-weight: 600;
    letter-spacing: 0.02em;
    cursor: pointer;
    box-shadow: 0 8px 28px -14px color-mix(in srgb, var(--accent) 80%, transparent);
    transition: transform var(--dur-quick) var(--ease-out), filter var(--dur-quick);
  }
  .primary:hover { filter: brightness(1.06); }
  .primary:active { transform: scale(0.97); }
  .link {
    min-height: 44px;
    padding: 0 var(--space-3);
    border: none;
    background: none;
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }
  .link {
    color: var(--accent);
    font-weight: 600;
    justify-self: start;
    padding: 0;
  }
  .rows {
    margin-top: var(--space-2);
    padding: 0 var(--space-2);
    display: grid;
  }
  .row,
  .bare {
    display: grid;
    gap: 2px;
    width: 100%;
    padding: var(--space-4) 0;
    border: none;
    border-bottom: 1px solid color-mix(in srgb, var(--line) 55%, transparent);
    background: none;
    color: var(--text);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  button.row {
    position: relative;
    padding-right: 28px;
  }
  button.row::after {
    content: '';
    position: absolute;
    right: 6px;
    top: 50%;
    width: 7px;
    height: 7px;
    border: solid var(--muted);
    border-width: 1.5px 1.5px 0 0;
    transform: translateY(-50%) rotate(45deg);
    opacity: 0.6;
  }
  .bare {
    border: none;
    padding: 0;
  }
  div.row {
    cursor: default;
  }
  .row strong {
    font-family: var(--reading-font);
    font-size: 1.16rem;
    font-weight: 500;
  }
  .row span {
    color: var(--muted);
    font-size: 0.95rem;
  }
  .for {
    margin-top: var(--space-5);
  }
  .for h2 {
    margin: 0 var(--space-2) var(--space-3);
    font-family: var(--ui-font);
    font-size: 0.74rem;
    font-weight: 600;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: var(--accent);
  }
  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: var(--space-3);
  }
  .cards::-webkit-scrollbar {
    display: none;
  }
  .card {
    display: grid;
    align-content: start;
    gap: 4px;
    padding: var(--space-4);
    border-radius: 18px;
    border: 1px solid color-mix(in srgb, var(--line) 80%, transparent);
    background: color-mix(in srgb, var(--surface) 85%, transparent);
    color: var(--text);
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition: border-color var(--dur-quick), transform var(--dur-quick) var(--ease-out);
  }
  .card:hover {
    border-color: color-mix(in srgb, var(--accent) 45%, var(--line));
  }
  .card:active {
    transform: scale(0.98);
  }
  .card small {
    font-size: 0.68rem;
    font-weight: 600;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: var(--muted);
    margin-bottom: var(--space-1);
  }
  .card strong {
    font-family: var(--reading-font);
    font-weight: 400;
    font-size: 1.18rem;
    line-height: 1.2;
  }
  .card span {
    font-size: 0.86rem;
    line-height: 1.4;
    color: var(--muted);
  }
  @media (prefers-reduced-motion: reduce) {
    .art {
      transition: none;
      transform: none;
    }
    .words {
      animation: none;
    }
  }

  /* ---- New look (?look=new): one large greeting, the verse as the page's
     centrepiece, labels in plain case, cards that scroll sideways on a phone. */
  :global(html[data-look='new']) .hello {
    margin: var(--space-4) var(--space-2) var(--space-4);
    font-family: var(--heading-font), serif;
    font-size: clamp(1.9rem, 8vw, 2.6rem);
    font-weight: 400;
    letter-spacing: -0.01em;
    text-transform: none;
    line-height: 1.05;
    color: var(--text);
  }
  :global(html[data-look='new']) .hero {
    min-height: clamp(340px, 52vh, 520px);
    border-radius: var(--radius-lg);
    border-color: color-mix(in srgb, var(--accent) 26%, transparent);
    box-shadow: var(--elev-2);
  }
  :global(html[data-look='new']) .fade {
    background:
      radial-gradient(120% 70% at 50% 100%, var(--base) 18%, transparent 70%),
      linear-gradient(to top, var(--base) 2%, color-mix(in srgb, var(--base) 55%, transparent) 45%, transparent 100%);
  }
  :global(html[data-look='new']) .words {
    display: flex;
    flex-direction: column;
    padding: var(--space-5) var(--space-5) var(--space-5);
  }
  :global(html[data-look='new']) .words h2 {
    order: 2;
    margin-bottom: var(--space-3);
    font-size: 0.86rem;
    letter-spacing: 0.01em;
    text-transform: none;
    font-weight: 600;
  }
  :global(html[data-look='new']) .vod {
    order: 1;
    margin: 0 0 var(--space-3);
    font-size: clamp(1.6rem, 6.6vw, 2.3rem);
    line-height: 1.2;
    text-wrap: balance;
    text-shadow: 0 1px 18px color-mix(in srgb, var(--base) 70%, transparent);
  }
  :global(html[data-look='new']) .vod-foot {
    order: 3;
  }
  :global(html[data-look='new']) .soft {
    background: color-mix(in srgb, var(--text) 10%, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--text) 14%, transparent);
    transition: background-color var(--dur-1), transform var(--dur-1) var(--ease-out);
  }
  @media (hover: hover) and (pointer: fine) {
    :global(html[data-look='new']) .soft:hover {
      background: color-mix(in srgb, var(--text) 16%, transparent);
    }
  }
  :global(html[data-look='new']) .soft:active {
    transform: scale(0.96);
  }
  :global(html[data-look='new']) .next {
    margin-top: var(--space-5);
    border-radius: var(--radius-lg);
    background: var(--surface);
    box-shadow: var(--elev-1);
  }
  :global(html[data-look='new']) .next h2,
  :global(html[data-look='new']) .for h2 {
    font-size: 0.86rem;
    letter-spacing: 0.01em;
    text-transform: none;
    color: var(--muted);
  }
  :global(html[data-look='new']) .next-words strong {
    font-size: 1.9rem;
  }
  :global(html[data-look='new']) .bar {
    height: 6px;
    border-radius: 3px;
  }
  :global(html[data-look='new']) .bar div {
    border-radius: 3px;
  }
  :global(html[data-look='new']) .for {
    margin-top: var(--space-6);
  }
  :global(html[data-look='new']) .for h2 {
    font-family: var(--heading-font), serif;
    font-size: 1.45rem;
    font-weight: 400;
    color: var(--text);
  }
  :global(html[data-look='new']) .card {
    min-height: 150px;
    border-radius: var(--radius-lg);
    background: var(--surface);
    transition:
      border-color var(--dur-1),
      transform var(--dur-2) var(--ease-out),
      box-shadow var(--dur-2) var(--ease-out);
  }
  @media (hover: hover) and (pointer: fine) {
    :global(html[data-look='new']) .card:hover {
      transform: translateY(-2px);
      box-shadow: var(--elev-2);
    }
  }
  :global(html[data-look='new']) .card small {
    font-size: 0.8rem;
    letter-spacing: 0.01em;
    text-transform: none;
    color: var(--accent);
  }
  @media (max-width: 640px) {
    :global(html[data-look='new']) .cards {
      display: flex;
      overflow-x: auto;
      scroll-snap-type: x mandatory;
      scroll-padding-inline: var(--space-4);
      margin-inline: calc(-1 * var(--space-4));
      padding: 2px var(--space-4) var(--space-3);
      scrollbar-width: none;
    }
    :global(html[data-look='new']) .card {
      flex: 0 0 68%;
      scroll-snap-align: start;
    }
  }
  /* ---- New look, bold pass: the verse of the day as a film still. The
     picture runs edge to edge and dissolves into the page, drifts slowly
     (Ken Burns), light rays turn behind it, and the words surface one by one. */
  .rays {
    display: none;
  }
  :global(html[data-look='new']) .hello {
    font-size: clamp(2.6rem, 12vw, 4rem);
    margin: var(--space-5) var(--space-2) var(--space-2);
    color: var(--text);
  }
  .whole {
    display: inline-block;
    white-space: nowrap;
  }
  .ch {
    display: inline-block;
    animation: letter 900ms cubic-bezier(0.22, 1, 0.36, 1) both;
    animation-delay: calc(var(--c) * 38ms);
  }
  @keyframes letter {
    from {
      opacity: 0;
      transform: translateY(0.45em);
    }
  }
  :global(html[data-look='new']) .hero {
    min-height: clamp(460px, 74vh, 720px);
    margin-inline: calc(-1 * var(--space-4));
    border: none;
    border-radius: 0;
    box-shadow: none;
    background: transparent;
    -webkit-mask-image: linear-gradient(to bottom, transparent 0, black 14%, black 86%, transparent 100%);
    mask-image: linear-gradient(to bottom, transparent 0, black 14%, black 86%, transparent 100%);
  }
  :global(html[data-look='new']) .ready .art {
    animation: drift 28s ease-in-out 1s infinite alternate;
    will-change: transform;
    filter: sepia(0.35) saturate(1.1) contrast(1.08) brightness(0.92);
  }
  @keyframes drift {
    from {
      transform: scale(1) translate(0, 0);
    }
    to {
      transform: scale(1.16) translate(-3%, 2%);
    }
  }
  :global(html[data-look='new']) .rays {
    display: block;
    position: absolute;
    inset: -40%;
    pointer-events: none;
    background: repeating-conic-gradient(
      from 0deg at 50% 18%,
      color-mix(in srgb, var(--glow) 28%, transparent) 0deg 4deg,
      transparent 4deg 13deg
    );
    -webkit-mask-image: radial-gradient(circle at 50% 18%, black 0, transparent 55%);
    mask-image: radial-gradient(circle at 50% 18%, black 0, transparent 55%);
    opacity: 0.4;
  }
  @keyframes turn {
    to {
      rotate: 360deg;
    }
  }
  :global(html[data-look='new']) .words {
    padding: var(--space-6) var(--space-5) calc(var(--space-6) + 4vh);
  }
  :global(html[data-look='new']) .vod {
    font-size: clamp(2rem, 8.6vw, 3.1rem);
    line-height: 1.12;
    font-weight: 300;
    letter-spacing: -0.012em;
  }
  .w {
    display: inline-block;
    animation: word 1100ms cubic-bezier(0.22, 1, 0.36, 1) both;
    animation-delay: calc(500ms + var(--w) * 70ms);
  }
  @keyframes word {
    from {
      opacity: 0;
      transform: translateY(0.6em);
    }
  }
  :global(html[data-look='new']) .words h2 {
    color: var(--accent);
    letter-spacing: 0.22em;
    text-transform: uppercase;
    font-size: 0.74rem;
    animation: word 900ms cubic-bezier(0.22, 1, 0.36, 1) 1.4s both;
  }
  :global(html[data-look='new']) .vod-foot {
    animation: word 900ms cubic-bezier(0.22, 1, 0.36, 1) 1.6s both;
  }
  /* Cards rise into place as they scroll into view. */
  @supports (animation-timeline: view()) {
    :global(html[data-look='new']) .next,
    :global(html[data-look='new']) .card,
    :global(html[data-look='new']) .for h2 {
      animation: surface linear both;
      animation-timeline: view();
      animation-range: entry 0% entry 80%;
    }
  }
  @keyframes surface {
    from {
      opacity: 0;
      transform: translateY(32px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .ch,
    .w,
    .rays,
    :global(html[data-look='new']) .hello,
    :global(html[data-look='new']) .ready .art,
    :global(html[data-look='new']) .words h2,
    :global(html[data-look='new']) .vod-foot,
    :global(html[data-look='new']) .next,
    :global(html[data-look='new']) .card {
      animation: none !important;
    }
  }
  /* Every row on Today is a card of its own too, like the For today boxes. */
  :global(html[data-look='new']) .rows {
    gap: 10px;
    padding: 0;
    margin-top: var(--space-4);
  }
  :global(html[data-look='new']) .rows .row {
    padding: var(--space-4) 40px var(--space-4) var(--space-4);
    border-radius: 18px;
    border: 1px solid color-mix(in srgb, var(--accent) 14%, var(--line));
    background: var(--surface);
    box-shadow: var(--elev-1);
    transition: border-color var(--dur-1), transform var(--dur-2) var(--ease-out);
  }
  :global(html[data-look='new']) .rows div.row {
    padding-right: var(--space-4);
  }
  :global(html[data-look='new']) .rows button.row::after {
    right: 18px;
    border-color: var(--accent);
  }
  :global(html[data-look='new']) .rows .row:active {
    transform: scale(0.98);
  }
  @media (hover: hover) and (pointer: fine) {
    :global(html[data-look='new']) .rows .row:hover {
      border-color: color-mix(in srgb, var(--accent) 45%, var(--line));
    }
  }
</style>
