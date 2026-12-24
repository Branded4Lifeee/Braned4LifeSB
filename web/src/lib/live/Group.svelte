<script lang="ts" module>
  /** The 66 books, which a relay can be run through. */
  export const CANON = new Set('GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(' '));
</script>

<script lang="ts">
  // What one group does together: the wall of lights, the serve board, the
  // reading relay, seasons between groups, pairs, stories and its year.
  import { t, locale } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { placeName } from '../refs';
  import { accountState } from '../user/account.svelte';
  import { praying, directTo } from '../messages.svelte';
  import { group, make, put, unput, drop, ask, send, linkTo, type GroupPage, type GroupThing, type Recap, type Candle } from './api';
  import { startRoom } from './room.svelte';
  import Verse from './Verse.svelte';

  let { convo, books, go, open, openMessages }: { convo: string; books: Book[]; go: (p: Place) => void; open: (key: string) => void; openMessages: (id: string) => void } = $props();

  let page = $state<GroupPage | null>(null);
  const title = $derived(page?.title ?? '');
  const lead = $derived(!!page?.lead);
  const direct = $derived(!!page?.direct);
  let problem = $state('');
  let form = $state('');
  let lit: Candle | null = $state(null);
  let recap: Recap | null = $state(null);
  let need = $state({ title: '', when: '', note: '' });
  let book = $state(8);
  let season = $state({ title: '', weeks: 6 });
  let code = $state('');
  let pair = $state({ guide: '', friend: '' });
  let copied = $state('');

  const say = (e: unknown) => (problem = t((e as Error).message));
  async function pull() {
    try {
      page = await group(convo);
      if (lit) lit = page.candles.find((c) => c.n === lit!.n) ?? null;
    } catch (e) {
      say(e);
    }
  }
  async function act(run: () => Promise<unknown>) {
    problem = '';
    try {
      await run();
      form = '';
    } catch (e) {
      say(e);
    }
    await pull();
  }
  $effect(() => {
    if (accountState.status !== 'in') return;
    void pull();
    const timer = setInterval(() => document.hidden || void pull(), 20_000);
    return () => clearInterval(timer);
  });

  const of = (kind: GroupThing['kind']) => page?.things.filter((x) => x.kind === kind) ?? [];
  const canon = $derived(books.filter((b) => CANON.has(b.code)));
  const name = (id: string) => page?.people.find((p) => p.id === id)?.name ?? t('Someone');
  const day = (at: number) => new Date(at).toLocaleDateString(locale(), { day: 'numeric', month: 'short' });
  const taken = (x: GroupThing, slot: string) => x.marks.find((m) => m.slot === slot);

  async function live(mode: string) {
    try {
      open(`room-${await startRoom(mode, title, convo)}`);
    } catch (e) {
      say(e);
    }
  }
  async function year() {
    try {
      recap = await ask<Recap>('GET', `live/convo/${convo}/recap/${new Date().getFullYear()}`);
    } catch (e) {
      say(e);
    }
  }
  async function shareSeason(id: string) {
    if (await send(linkTo(`season-${id}`), t('Join our season')).catch(() => false)) {
      copied = id;
      setTimeout(() => (copied = ''), 2000);
    }
  }
</script>

<header class="hero">
  <h1>{title || t('Your group')}</h1>
  <div class="line">
    <button class="go" onclick={() => live('watch')}>{t('Open a live room')}</button>
    <button class="ghost" onclick={() => openMessages(convo)}>{t('Messages')}</button>
    <button class="ghost" onclick={() => open(`bible-${convo}`)}>{t('Our Bible')}</button>
    {#if page && !direct}<button class="ghost" onclick={() => open('voices')}>{t('Voices')}</button>{/if}
  </div>
</header>
{#if problem}<p class="bad" role="alert">{problem}</p>{/if}

{#if page}
  <h2>{t('Wall of lights')}</h2>
  {#if page.candles.length}
    <div class="wall">
      {#each page.candles as c, i (c.n)}
        <button class="candle" class:answered={c.answered} aria-pressed={lit?.n === c.n} style="--b: {Math.min(1, 0.3 + c.praying * 0.14)}; --i: {i % 7}" onclick={() => (lit = lit?.n === c.n ? null : c)} aria-label="{c.name ?? t('Someone')}: {c.voice ? t('A spoken prayer') : c.text}">
          <i></i><b></b>
        </button>
      {/each}
    </div>
    {#if lit}
      {@const c = lit}
      <div class="card" aria-live="polite">
        <p class="words small-words">{c.voice ? t('A spoken prayer') : c.text}</p>
        <p class="quiet">{c.name ?? t('Someone')} · {day(c.at)} · {c.answered ? t('Answered') : t('{n} praying', { n: c.praying })}</p>
        <div class="line">
          <button class="go small" onclick={() => act(() => praying(convo, c.n))}>{c.iPray ? t('Praying') : t('I will pray')}</button>
          {#if c.mine}<button class="ghost small" onclick={() => act(() => ask('POST', `messages/c/${convo}/m/${c.n}/answered`))}>{c.answered ? t('Not answered yet') : t('God answered this')}</button>{/if}
          {#if c.voice}<button class="ghost small" onclick={() => openMessages(convo)}>{t('Listen')}</button>{/if}
        </div>
      </div>
    {/if}
  {:else}<p class="quiet">{t('Each prayer request in your messages becomes a candle here, and grows brighter as people pray.')}</p>{/if}

  {#if direct}
    <h2>{t('Quiet check-in')}</h2>
    <div class="card">
      <p>{t('If you go silent for a week, your friend gets a gentle nudge to say hello. Only they are told, and only if you ask for it.')}</p>
      {#each of('checkin') as x (x.id)}
        <div class="line"><span class="ok">{x.mine ? t('Your friend will be told if you go quiet.') : t('{name} asked you to look out for them.', { name: x.by })}</span>{#if x.mine}<button class="ghost small" onclick={() => act(() => drop(x.id))}>{t('Stop')}</button>{/if}</div>
      {/each}
      {#if !of('checkin').some((x) => x.mine)}<button class="go small" onclick={() => act(() => make(`convo/${convo}/checkin`, {}))}>{t('Look out for me')}</button>{/if}
    </div>
  {/if}

  <h2>{t('Serve board')}</h2>
  {#each of('need') as x (x.id)}
    {@const who = taken(x, 'taken')}
    {@const done = taken(x, 'done')}
    <article class="card" class:finished={done}>
      <h3>{x.data.title}</h3>
      <p class="quiet">{x.by}{x.data.when ? ` · ${x.data.when}` : ''}</p>
      {#if x.data.note}<p>{x.data.note}</p>{/if}
      <div class="line">
        {#if done}<span class="ok">{t('Done. Thank you, {name}.', { name: who?.name ?? done.name })}</span>
        {:else if who}<span class="ok">{t('{name} has this one', { name: who.name })}</span>
          {#if who.mine}<button class="ghost small" onclick={() => act(() => unput(x.id, 'taken'))}>{t('I can’t after all')}</button>{/if}
          {#if who.mine || x.mine}<button class="go small" onclick={() => act(() => put(x.id, 'done'))}>{t('It is done')}</button>{/if}
        {:else}<button class="go small" onclick={() => act(() => put(x.id, 'taken'))}>{t('I can do this')}</button>{/if}
        {#if x.mine || lead}<button class="link" onclick={() => act(() => drop(x.id))}>{t('Remove')}</button>{/if}
      </div>
    </article>
  {/each}
  {#if form === 'need'}
    <form class="card" onsubmit={(e) => { e.preventDefault(); void act(async () => { await make(`convo/${convo}/need`, need); need = { title: '', when: '', note: '' }; }); }}>
      <label class="field">{t('What is needed?')}<input bind:value={need.title} maxlength="80" placeholder={t('A meal, a ride, an hour of help')} required /></label>
      <label class="field">{t('When?')}<input bind:value={need.when} maxlength="60" /></label>
      <label class="field">{t('Anything to know')}<textarea bind:value={need.note} maxlength="400"></textarea></label>
      <button class="go small">{t('Put it up')}</button>
    </form>
  {:else}<button class="ghost small" onclick={() => (form = 'need')}>{t('Ask for help')}</button>{/if}

  <h2>{t('Reading relay')}</h2>
  {#each of('relay') as x (x.id)}
    {@const next = x.marks.length + 1}
    {@const b = books.find((k) => k.id === x.data.book)}
    <article class="card">
      <h3>{b?.name}</h3>
      <div class="legs" aria-label={t('{n} of {all} chapters', { n: x.marks.length, all: x.data.chapters })}>{#each { length: x.data.chapters } as _, i (i)}<i class:run={i < x.marks.length} class:now={i === x.marks.length} title={x.marks[i]?.name}></i>{/each}</div>
      {#if next > x.data.chapters}<p class="ok">{t('Finished together.')}</p>
      {:else}
        <p>{x.marks.length ? t('{name} opened chapter {n}.', { name: x.marks.at(-1)!.name, n: next }) : t('Chapter 1 is open. Read it to open the next for everyone.')}</p>
        <div class="line">
          <button class="ghost small" onclick={() => go({ book: x.data.book, chapter: next })}>{t('Read chapter {n}', { n: next })}</button>
          {#if x.mayRun}<button class="go small" onclick={() => act(() => put(x.id, String(next)))}>{t('I read it. Pass it on')}</button>{:else}<span class="quiet">{t('Your leg is run. Waiting for the next reader.')}</span>{/if}
        </div>
      {/if}
      {#if x.mine || lead}<button class="link" onclick={() => act(() => drop(x.id))}>{t('Remove')}</button>{/if}
    </article>
  {/each}
  {#if form === 'relay'}
    <form class="card" onsubmit={(e) => { e.preventDefault(); void act(() => make(`convo/${convo}/relay`, { book })); }}>
      <label class="field">{t('Book')}<select bind:value={book}>{#each canon as b (b.id)}<option value={b.id}>{b.name} · {b.chapters}</option>{/each}</select></label>
      <button class="go small">{t('Start the relay')}</button>
    </form>
  {:else}<button class="ghost small" onclick={() => (form = 'relay')}>{t('Start a relay')}</button>{/if}

  {#if !direct}
    <h2>{t('Church league')}</h2>
    {#each of('season') as x (x.id)}
      <article class="card">
        <h3>{x.data.title}</h3>
        <p class="quiet">{x.over ? t('This season is over.') : t('Until {date}. Scored by taking part, shared out by size, so small groups can win.', { date: day(x.until ?? 0) })}</p>
        <ol class="plain table">{#each x.teams ?? [] as team, i (team.title + i)}<li class:ours={team.ours}><span>{i + 1}. {team.title}</span><b>{t('{n} days each', { n: team.each })}</b></li>{/each}</ol>
        {#if !x.over}<div class="line">
          {#if x.today}<span class="ok">{t('You took part today.')}</span>{:else}<button class="go small" onclick={() => act(() => put(x.id, 'today', { convo }))}>{t('I read, prayed or served today')}</button>{/if}
          <button class="ghost small" onclick={() => shareSeason(x.id)}>{copied === x.id ? t('Copied') : t('Invite another group')}</button>
        </div>{/if}
        {#if x.mine}<button class="link" onclick={() => act(() => drop(x.id))}>{t('Remove')}</button>{/if}
      </article>
    {/each}
    {#if lead}
      {#if form === 'season'}
        <form class="card" onsubmit={(e) => { e.preventDefault(); void act(() => make(`convo/${convo}/season`, season)); }}>
          <label class="field">{t('Name of the season')}<input bind:value={season.title} maxlength="60" required /></label>
          <label class="field">{t('Weeks')}<input type="number" min="1" max="12" bind:value={season.weeks} /></label>
          <button class="go small">{t('Begin the season')}</button>
        </form>
        <form class="card line" onsubmit={(e) => { e.preventDefault(); void act(() => ask('POST', `live/season/${code.trim().split(/season-|\//).at(-1)}`, { convo })); }}><input bind:value={code} placeholder={t('Or paste another group’s link')} aria-label={t('Or paste another group’s link')} /><button class="go small" disabled={!code.trim()}>{t('Join')}</button></form>
      {:else}<button class="ghost small" onclick={() => (form = 'season')}>{t('Start or join a season')}</button>{/if}
    {:else if !of('season').length}<p class="quiet">{t('A leader of the group can start a season with other groups.')}</p>{/if}

    <h2>{t('Walking together')}</h2>
    {#each of('mentor') as x (x.id)}
      <article class="card">
        <h3>{name(x.data.guide)} & {name(x.data.friend)}</h3>
        <p class="quiet">{x.marks.length ? t('Met {n} times, last on {date}', { n: x.marks.length, date: day(x.marks.at(-1)!.at) }) : t('Not met yet')}</p>
        <div class="line">
          {#if [x.data.guide, x.data.friend].includes(accountState.info?.account.id)}
            <button class="go small" onclick={() => act(() => put(x.id, 'met'))}>{t('We met today')}</button>
            <button class="ghost small" onclick={async () => { try { openMessages((await directTo(x.data.guide === accountState.info?.account.id ? x.data.friend : x.data.guide)).convo.id); } catch (e) { say(e); } }}>{t('Write to them')}</button>
          {/if}
          {#if lead}<button class="link" onclick={() => act(() => drop(x.id))}>{t('Remove')}</button>{/if}
        </div>
      </article>
    {:else}<p class="quiet">{t('Leaders can pair someone new in faith with someone they already trust. Only the two of them and the leaders see it.')}</p>{/each}
    {#if lead}
      {#if form === 'mentor'}
        <form class="card" onsubmit={(e) => { e.preventDefault(); void act(() => make(`convo/${convo}/mentor`, pair)); }}>
          <label class="field">{t('Guide')}<select bind:value={pair.guide} required>{#each page.people as p (p.id)}<option value={p.id}>{p.name}</option>{/each}</select></label>
          <label class="field">{t('New in faith')}<select bind:value={pair.friend} required>{#each page.people as p (p.id)}<option value={p.id}>{p.name}</option>{/each}</select></label>
          <button class="go small">{t('Pair them')}</button>
        </form>
      {:else}<button class="ghost small" onclick={() => (form = 'mentor')}>{t('Pair two people')}</button>{/if}
    {/if}
  {/if}

  <h2>{t('Stories')}</h2>
  {#each of('story') as x (x.id)}<button class="row" onclick={() => open(`story-${x.id}`)}><strong>{x.data.title}</strong><span>{x.data.by || x.by}</span></button>{:else}<p class="quiet">{t('No one has shared their story here yet.')}</p>{/each}
  <p><button class="ghost small" onclick={() => open('story')}>{t('Tell yours')}</button></p>

  <h2>{t('Our year')}</h2>
  {#if recap}
    <div class="year card">
      {#each [[recap.prayers, t('prayers asked')], [recap.prayed, t('times someone prayed')], [recap.answered, t('answered')], [recap.chapters, t('chapters in relays')], [recap.served, t('needs met')], [recap.marked, t('verses marked in our Bible')], [recap.voices, t('voice notes')], [recap.messages, t('messages')]] as [n, words] (words)}
        {#if n}<p><b>{Number(n).toLocaleString(locale())}</b><span>{words}</span></p>{/if}
      {/each}
      <Verse ref="Psalms 133:1" {books} />
    </div>
  {:else}<button class="ghost small" onclick={year}>{t('See {year} together', { year: new Date().getFullYear() })}</button>{/if}
{:else if !problem}<p class="quiet">{t('Loading…')}</p>{/if}

<style>
  .wall { display: grid; grid-template-columns: repeat(auto-fill, minmax(46px, 1fr)); gap: 4px; padding: 26px 14px 14px; border-radius: 24px; border: 1px solid color-mix(in srgb, var(--accent) 24%, var(--line)); background: linear-gradient(180deg, #0a0706, #1b110a); }
  .candle { position: relative; display: grid; justify-items: center; align-content: end; height: 88px; padding: 0; border: 0; border-radius: 14px; background: radial-gradient(60% 50% at 50% 38%, rgb(255 176 84 / calc(var(--b) * 0.55)), transparent); cursor: pointer; }
  .candle i { width: 11px; height: 24px; margin-bottom: -2px; border-radius: 50% 50% 46% 46% / 70% 70% 34% 34%; background: linear-gradient(0deg, #ff9b3d, #ffe9b0 60%, #fff); opacity: calc(0.45 + var(--b) * 0.55); transform-origin: 50% 100%; transform: scale(calc(0.6 + var(--b) * 0.7)); box-shadow: 0 0 calc(var(--b) * 30px) calc(var(--b) * 7px) rgb(255 160 70 / 0.6); animation: flame 2.4s calc(var(--i) * -0.37s) ease-in-out infinite alternate; }
  .candle b { width: 15px; height: 32px; border-radius: 4px 4px 2px 2px; background: linear-gradient(180deg, #f6e3bd, #b58d55); }
  .candle.answered b { background: linear-gradient(180deg, #ffe08a, #d79a26); }
  .candle[aria-pressed='true'] { outline: 2px solid var(--accent); }
  @keyframes flame { from { transform: scale(calc(0.56 + var(--b) * 0.66)) skewX(-3deg); } to { transform: scale(calc(0.62 + var(--b) * 0.74)) skewX(3deg); } }
  .small-words { font-size: 1.3rem !important; }
  .wall + .card { margin-top: 12px; }
  .finished { opacity: 0.62; }
  .legs { display: flex; flex-wrap: wrap; gap: 4px; margin: 8px 0 12px; }
  .legs i { flex: 1 1 10px; min-width: 8px; height: 14px; border-radius: 4px; background: color-mix(in srgb, var(--text) 13%, transparent); }
  .legs .run { background: var(--accent); }
  .legs .now { box-shadow: inset 0 0 0 2px var(--accent); }
  .table li { display: flex; justify-content: space-between; gap: 12px; padding: 9px 0; border-bottom: 1px solid color-mix(in srgb, var(--line) 60%, transparent); }
  .table .ours { color: var(--accent); }
  .table { margin-bottom: 12px !important; }
  .year p { display: flex; align-items: baseline; gap: 12px; }
  .year b { font-family: var(--reading-font); font-size: 2.6rem; font-weight: 400; line-height: 1; color: var(--accent); }
  @media (prefers-reduced-motion: reduce) { .candle i { animation: none; } }
</style>
