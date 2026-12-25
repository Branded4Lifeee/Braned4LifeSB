<script lang="ts">
  // One live room. Everyone sees what the leader shows; the leader has a desk
  // under it. With [screen], the same room fills a projector or TV.
  import { onMount, untrack } from 'svelte';
  import { t } from '../i18n/index.svelte';
  import { chapter, engravings, type Book, type Engraving, type Verse } from '../data';
  import type { Place } from '../settings.svelte';
  import { at } from '../base';
  import { placeName } from '../refs';
  import { checkTyped } from '../memory';
  import { wake, setBeds, hushSounds } from '../sound/engine';
  import { levelsAt } from '../sound/scenes';
  import { live, enter, leave, tell, leads, myName, setName, peek } from './room.svelte';
  import { linkTo, send } from './api';
  import Qr from './Qr.svelte';
  import Desk from './Desk.svelte';

  let { code, books, go, screen = false, close }: { code: string; books: Book[]; go: (p: Place) => void; screen?: boolean; close: () => void } = $props();

  const lead = $derived(leads(code));
  let name = $state(myName());
  let inside = $state(false);
  let title = $state('');
  let problem = $state('');
  let quiet = $state(false);
  let copied = $state(false);
  let asked = $state('');
  let typed = $state('');
  let now = $state(Date.now());
  const r = $derived(live.room);
  const clock = $derived(now + live.ahead);

  function join() {
    setName(name);
    // The tap that joins is what lets this page play sound later.
    wake();
    inside = true;
    enter(code, screen);
  }

  onMount(() => {
    if (screen || lead) join();
    else peek(code).then((p) => (title = p.title), (e: Error) => (problem = t(e.message)));
    const timer = setInterval(() => (now = Date.now()), 250);
    let lock: { release(): Promise<void> } | null = null;
    const awake = () => void navigator.wakeLock?.request('screen').then((l) => (lock = l), () => {});
    awake();
    const back = () => !document.hidden && awake();
    document.addEventListener('visibilitychange', back);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', back);
      void lock?.release();
      hushSounds();
      leave();
    };
  });

  // The verse everyone is on, with its engraving when the chapter has one.
  let verses: Verse[] = $state([]);
  let art: Engraving | null = $state(null);
  const spot = $derived(r?.place ? `${r.place.book}.${r.place.chapter}` : '');
  $effect(() => {
    const [b, c] = spot.split('.').map(Number);
    verses = [];
    art = null;
    if (!b) return;
    const mine = spot;
    chapter(b, c).then((v) => mine === spot && (verses = v), () => {});
    engravings(b, c).then((a) => mine === spot && (art = a[0] ?? null), () => {});
  });
  const index = $derived(r?.place ? Math.max(0, verses.findIndex((v) => parseInt(v.label, 10) === r.place!.verse)) : 0);
  const verse = $derived(verses[index]);

  // The sound the leader chose: the chapter's own scene, or a hymn.
  $effect(() => {
    const sound = r?.sound ?? null;
    const p = r?.place;
    const i = index;
    if (!inside || quiet || !sound) return void untrack(() => setBeds({}, 1));
    if (sound !== 'scene') return void untrack(() => setBeds({ [sound]: 0.3 }, 2));
    const book = p && books.find((b) => b.id === p.book);
    if (p && book) {
      const { levels, seconds } = levelsAt(book.code, p.chapter, i, 'dramatic');
      untrack(() => setBeds(levels, seconds));
    }
  });

  $effect(() => {
    void r?.duel?.from;
    typed = '';
  });
  const duel = $derived(r?.duel ?? null);
  const mine = $derived(duel?.runners.find((x) => x.mine));
  const checked = $derived(duel ? checkTyped(duel.text, typed) : null);
  let slips = 0;
  let ran = 0;
  function run() {
    if (!checked) return;
    const wrong = checked.words.filter((w) => w.state === 'wrong').length;
    slips = Math.max(slips, wrong);
    const done = Math.floor((checked.right / checked.total) * 100);
    // Every keystroke matters here, but not every one needs sending.
    if (done === 100 || Date.now() - ran > 400) {
      ran = Date.now();
      tell({ t: 'run', done, slips });
    }
  }

  async function share() {
    copied = await send(linkTo(`room-${code}`), r?.title || t('A live room')).catch(() => false);
    if (copied) setTimeout(() => (copied = false), 2000);
  }
  function askIt(e: SubmitEvent) {
    e.preventDefault();
    if (!asked.trim()) return;
    tell({ t: 'ask', text: asked });
    asked = '';
  }
  const share100 = (n: number, all: number[]) => Math.round((100 * n) / Math.max(1, all.reduce((a, b) => a + b, 0)));
  const left = (until: number) => Math.max(0, Math.ceil((until - clock) / 1000));
  const time = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const SHAPES = ['▲', '◆', '●', '■'];
</script>

{#if !inside}
  <header class="hero">
    <h1>{title || t('A live room')}</h1>
    <p>{t('See what everyone else sees, as it happens. No account needed.')}</p>
    {#if problem}<p class="bad" role="alert">{problem}</p><button class="ghost" onclick={close}>{t('Back')}</button>
    {:else}
      <form class="line" onsubmit={(e) => { e.preventDefault(); join(); }}>
        <input bind:value={name} maxlength="24" placeholder={t('Your first name')} aria-label={t('Your first name')} autocomplete="given-name" />
        <button class="go">{t('Come in')}</button>
      </form>
    {/if}
  </header>
{:else if live.status === 'none' || live.status === 'full' || live.status === 'over'}
  <header class="hero">
    <h1>{live.status === 'over' ? t('The room has closed') : live.status === 'full' ? t('The room is full') : t('No room here')}</h1>
    <p>{live.status === 'over' ? t('Thank you for being here.') : live.status === 'full' ? t('Ask the leader to put it on a screen.') : t('Check the code with the person leading.')}</p>
    <button class="go" onclick={close}>{t('Back')}</button>
  </header>
{:else if !r}
  <p class="quiet" role="status">{t('Opening the room…')}</p>
{:else}
  <div class="stage" class:screen class:leading={r.host && !screen} class:dim={!!art && !!verse && !r.card && !r.quiz && !r.duel}>
    {#if art && !r.card && !r.quiz && !r.duel}{#key art.n}<img class="art" src={at(`data/art/hero/${art.n}.webp`)} alt="" />{/key}{/if}
    <div class="top">
      <span class="dot" class:off={live.status !== 'on'}></span>
      <strong>{r.title || t('Live')}</strong>
      <span>{live.status !== 'on' ? t('Reconnecting…') : r.led ? t('{n} here', { n: r.people }) : t('The leader has stepped out')}</span>
      {#if screen}<span class="code">{code}</span>{/if}
    </div>

    <div class="show" aria-live="polite">
      {#if r.quiz}
        {@const q = r.quiz}
        <p class="say">{q.q}</p>
        {#if clock < q.from}<p class="big">{Math.ceil((q.from - clock) / 1000)}</p>
        {:else}
          {#if !q.shown}<div class="fuse"><i style="width: {Math.max(0, Math.min(100, (100 * (q.until - clock)) / (q.until - q.from)))}%"></i></div>{/if}
          <div class="picks">
            {#each q.options as o, i (i)}
              <button class="pick p{i}" class:right={q.shown && q.answer === i} class:faded={q.shown ? q.answer !== i : q.mine !== null && q.mine !== i} disabled={screen || q.shown || q.mine !== null || clock > q.until} onclick={() => { tell({ t: 'pick', o: i }); navigator.vibrate?.(20); }}>
                <span aria-hidden="true">{SHAPES[i]}</span>{o}{#if q.shown && q.counts}<em>{q.counts[i]}</em>{/if}
              </button>
            {/each}
          </div>
          <p class="under">
            {#if !q.shown}{t('{n} answered', { n: q.answers })}
            {:else}{#if q.mine !== null}<strong>{q.won ? t('Right! {n} points', { n: q.won }) : t('Not this time')}</strong>{' · '}{/if}{q.ref}{/if}
          </p>
        {/if}
        {#if q.shown && r.scores.length}
          <ol class="scores">{#each r.scores.slice(0, screen ? 8 : 5) as s, i (s.name + i)}<li class:mine={s.mine}><span>{i + 1}. {s.name || t('Someone')}</span><b>{s.points}</b></li>{/each}</ol>
        {/if}
      {:else if duel}
        <p class="ref">{duel.ref}</p>
        {#if clock < duel.from}
          <p class="say">{duel.text}</p>
          <p class="big">{Math.ceil((duel.from - clock) / 1000)}</p>
        {:else}
          {#if !screen && !mine?.at}
            <textarea rows="4" bind:value={typed} oninput={run} onpaste={(e) => e.preventDefault()} placeholder={t('Type it from memory')} aria-label={t('Type it from memory')} autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></textarea>
            {#if checked && typed}<p class="typed" aria-hidden="true">{#each checked.words as w, i (i)}{#if w.state !== 'todo'}<span class={w.state}>{w.state === 'right' ? w.word : '✕'}</span>{' '}{/if}{/each}</p>{/if}
          {:else if mine?.at}<p class="say">{t('Finished. Well done!')}</p>{/if}
          <ol class="race">{#each duel.runners as x, i (x.name + i)}<li class:mine={x.mine}><span>{x.name || t('Someone')}{#if x.at} · {((x.at - duel.from) / 1000).toFixed(1)} s{/if}</span><i style="width: {x.done}%"></i></li>{/each}</ol>
        {/if}
      {:else if r.card}
        {#if r.card.label}<p class="ref">{r.card.label}</p>{/if}
        <p class="say pre">{r.card.text}</p>
        {#if r.card.until}<p class="big" class:out={!left(r.card.until)}>{time(left(r.card.until))}</p>{/if}
      {:else if r.place}
        {#key `${spot}.${index}`}<p class="say rise">{verse?.english.replace(/\s+/g, ' ') ?? ''}</p>{/key}
        <button class="ref" disabled={screen} onclick={() => r.place && go({ book: r.place.book, chapter: r.place.chapter, verse: r.place.verse || undefined })}>{placeName({ ...r.place, verse: verse ? parseInt(verse.label, 10) || null : r.place.verse }, books)}</button>
      {:else}
        <p class="say">{screen ? t('Scan the code to come in.') : r.host ? t('Everyone sees what you choose below.') : t('You are in. The leader will begin soon.')}</p>
      {/if}
    </div>

    {#if screen && !r.quiz && !r.duel}
      <div class="joinus"><Qr link={linkTo(`room-${code}`)} label={t('Code to join')} /><p>branded4life.net/live<br /><b>{code}</b></p></div>
    {/if}
    <div class="amens" aria-hidden="true">{#each live.amens as a (a.id)}<span style="left: {8 + ((a.id * 37) % 84)}%">🙏</span>{/each}</div>
  </div>

  {#if (r.saying || live.lines.length) && !screen}
    {#await import('./Tongue.svelte') then { default: Tongue }}<Tongue saying={r.saying} {books} {go} />{/await}
  {/if}

  {#if r.poll}
    {@const p = r.poll}
    <section class="card">
      <h3>{p.q}</h3>
      {#each p.options as o, i (i)}
        <button class="opt" aria-pressed={p.mine === i} disabled={!p.open || screen} onclick={() => tell({ t: 'vote', o: i })}>
          <i style="width: {p.mine !== null || !p.open || r.host || screen ? share100(p.counts[i], p.counts) : 0}%"></i><span>{o}</span>
          {#if p.mine !== null || !p.open || r.host || screen}<b>{share100(p.counts[i], p.counts)}%</b>{/if}
        </button>
      {/each}
      <p class="quiet">{t('{n} voted', { n: p.counts.reduce((a, b) => a + b, 0) })}{p.open ? '' : ` · ${t('Closed')}`}</p>
    </section>
  {/if}

  {#if r.asking || r.questions.length}
    <section class="card">
      <h3>{t('Questions')}</h3>
      {#if r.asking && !screen}
        <form class="line" onsubmit={askIt}><input bind:value={asked} maxlength="240" placeholder={t('Ask without your name')} aria-label={t('Ask without your name')} /><button class="go small">{t('Ask')}</button></form>
      {/if}
      <ul class="plain qs">
        {#each r.questions.slice(0, screen ? 5 : 100) as q (q.id)}
          <li class:done={q.answered}>
            <button class="up" aria-pressed={q.voted} aria-label={t('I want to know this too')} disabled={screen} onclick={() => tell({ t: 'up', id: q.id })}>▲ {q.votes}</button>
            <span>{q.text}</span>
            {#if r.host}<button class="up" onclick={() => tell({ t: 'answered', id: q.id })} aria-label={t('Answered')}>✓</button><button class="up" onclick={() => tell({ t: 'answered', id: q.id, remove: true })} aria-label={t('Remove')}>✕</button>{/if}
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  {#if !screen}
    <div class="line foot">
      <button class="ghost small" onclick={() => { tell({ t: 'amen' }); navigator.vibrate?.(10); }}>🙏 {t('Amen')}</button>
      <button class="ghost small" onclick={share}>{copied ? t('Copied') : t('Invite')} · {code}</button>
      {#if r.sound}<button class="ghost small" aria-pressed={quiet} onclick={() => (quiet = !quiet)}>{quiet ? t('Sound on') : t('Sound off')}</button>{/if}
      <button class="ghost small" onclick={close}>{t('Leave')}</button>
    </div>
    {#if r.host}<Desk room={r} {books} {code} {verses} {index} />{/if}
  {/if}
{/if}

<style>
  .stage { position: relative; isolation: isolate; display: grid; grid-template-rows: auto 1fr auto; min-height: min(62vh, 560px); margin: 8px 0 14px; padding: 18px 20px 22px; overflow: hidden; border-radius: 28px; border: 1px solid color-mix(in srgb, var(--accent) 34%, var(--line)); background: radial-gradient(100% 70% at 50% -10%, color-mix(in srgb, var(--glow) 38%, transparent), transparent 70%), var(--base); box-shadow: var(--elev-3); }
  .stage.leading { min-height: 250px; }
  .stage.screen { position: fixed; inset: 0; z-index: 80; margin: 0; padding: 3vh 5vw; border: 0; border-radius: 0; font-size: 1.6vw; }
  .art { position: absolute; inset: 0; z-index: -2; width: 100%; height: 100%; object-fit: cover; opacity: 0.5; animation: drift 24s ease-out both; }
  .dim { color: #fff7ea; }
  .dim::before { content: ''; position: absolute; inset: 0; z-index: -1; background: linear-gradient(0deg, rgb(8 6 5 / 0.94) 8%, rgb(8 6 5 / 0.62) 60%, rgb(8 6 5 / 0.8)); }
  @keyframes drift { from { transform: scale(1.12); opacity: 0; } 12% { opacity: 0.5; } to { transform: scale(1); } }
  .top { display: flex; align-items: center; gap: 10px; font-size: 0.92rem; opacity: 0.9; }
  .top strong { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dot { width: 9px; height: 9px; border-radius: 50%; background: #e2553d; box-shadow: 0 0 12px #e2553d; }
  .dot.off { background: var(--muted); box-shadow: none; }
  .code { font-weight: 800; letter-spacing: 0.2em; color: var(--accent); }
  .show { align-self: center; padding: 20px 0; }
  .say { margin: 0 0 14px; font-family: var(--reading-font); font-size: clamp(1.45rem, 6vw, 2.5rem); line-height: 1.28; text-wrap: balance; }
  .screen .say { font-size: clamp(2rem, 4.4vw, 6rem); }
  .pre { white-space: pre-line; }
  .rise { animation: rise 620ms var(--ease-out) both; }
  @keyframes rise { from { opacity: 0; transform: translateY(16px); filter: blur(6px); } }
  .show .ref { margin: 0 0 10px; padding: 0; border: 0; background: none; color: var(--accent); font: inherit; font-size: 1.08rem; font-weight: 700; }
  .screen .ref { font-size: 2.4vw; }
  .big { margin: 8px 0; font-size: clamp(3.4rem, 18vw, 8rem); font-weight: 800; line-height: 1; font-variant-numeric: tabular-nums; color: var(--accent); }
  .out { opacity: 0.4; }
  .under { margin: 12px 0 0; }
  .fuse { height: 8px; margin: 0 0 14px; border-radius: 9px; background: color-mix(in srgb, var(--text) 14%, transparent); overflow: hidden; }
  .fuse i { display: block; height: 100%; background: var(--accent); transition: width 250ms linear; }
  .picks { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .pick { display: grid; align-content: space-between; justify-items: start; gap: 8px; min-height: 104px; padding: 14px; border: 0; border-radius: 18px; color: #fff; font: inherit; font-size: 1.08rem; font-weight: 700; text-align: start; cursor: pointer; transition: transform 140ms var(--ease-out), opacity 240ms; }
  .screen .pick { min-height: 17vh; font-size: 2.3vw; }
  .pick:active { transform: scale(0.96); }
  .pick em { font-style: normal; }
  .p0 { background: #a43a2c; } .p1 { background: #2a5d8c; } .p2 { background: #8a6312; } .p3 { background: #3c6b43; }
  .right { outline: 4px solid #fff; }
  .faded { opacity: 0.32; }
  .scores, .race { margin: 16px 0 0; padding: 0; list-style: none; }
  .scores li { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid color-mix(in srgb, var(--text) 14%, transparent); }
  .mine { color: var(--accent); font-weight: 700; }
  .race li { position: relative; margin: 0 0 8px; padding: 9px 12px; border-radius: 10px; overflow: hidden; background: color-mix(in srgb, var(--text) 9%, transparent); }
  .race i { position: absolute; inset: 0 auto 0 0; background: color-mix(in srgb, var(--accent) 40%, transparent); transition: width 300ms var(--ease-out); }
  .race span { position: relative; }
  .typed { min-height: 1.6em; font-family: var(--reading-font); }
  .typed .wrong { color: #ff9b8a; }
  .joinus { position: absolute; right: 3vw; bottom: 3vh; display: grid; width: 13vw; gap: 8px; text-align: center; font-size: 1.1vw; }
  .joinus p { margin: 0; } .joinus b { font-size: 2vw; letter-spacing: 0.16em; color: var(--accent); }
  .amens span { position: absolute; bottom: 0; font-size: 1.8rem; animation: up 2.6s ease-out both; }
  @keyframes up { from { transform: translateY(20px); opacity: 0; } 15% { opacity: 1; } to { transform: translateY(-320px); opacity: 0; } }
  .opt { position: relative; display: flex; justify-content: space-between; width: 100%; min-height: 50px; margin: 0 0 8px; padding: 12px 14px; overflow: hidden; border-radius: 14px; border: 1px solid var(--line); background: var(--base); color: var(--text); font: inherit; text-align: start; cursor: pointer; }
  .opt i { position: absolute; inset: 0 auto 0 0; background: color-mix(in srgb, var(--accent) 28%, transparent); transition: width 500ms var(--ease-out); }
  .opt span, .opt b { position: relative; }
  .opt[aria-pressed='true'] { border-color: var(--accent); }
  .qs li { display: flex; align-items: center; gap: 10px; padding: 10px 0; border-bottom: 1px solid color-mix(in srgb, var(--line) 60%, transparent); }
  .qs span { flex: 1; }
  .qs .done { opacity: 0.45; }
  .up { min-width: 44px; min-height: 40px; border-radius: 12px; border: 1px solid var(--line); background: none; color: var(--text); font: inherit; cursor: pointer; }
  .up[aria-pressed='true'] { border-color: var(--accent); color: var(--accent); }
  .foot { margin: 0 0 18px; }
  @media (prefers-reduced-motion: reduce) { .art, .rise, .amens span { animation: none; } }
</style>
