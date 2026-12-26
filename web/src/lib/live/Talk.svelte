<script lang="ts">
  // A sermon's own page: the player, the outline that follows it, the verses,
  // and three moments to share.
  import { lang, locale, t } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import { resolveRef, spoken } from '../refs';
  import type { Place } from '../settings.svelte';
  import { accountState } from '../user/account.svelte';
  import { clock, give, linkTo, plainRef, send, appHears } from './api';
  import type { Moment } from './align';
  import { canFilm, film } from './clipvideo';
  import { change, dropTalk, reportTalk, soundOf, talk, talks, type TalkForm, type TalkPage } from './pulpit.svelte';
  import Qr from './Qr.svelte';
  import TalkEdit from './TalkEdit.svelte';
  import Verse from './Verse.svelte';

  let { id, books, go, open }: { id: string; books: Book[]; go: (p: Place) => void; open: (key: string | null) => void } = $props();
  let page = $state<TalkPage | null>(null);
  let problem = $state('');
  let copied = $state(false);
  let told = $state(false);
  let sure = $state(false);
  let form = $state<TalkForm | null>(null);
  let churches = $state<{ id: string; name: string }[]>([]);
  const pull = () => talk(id).then((p) => (page = p), (e) => (problem = t(e.message)));
  $effect(() => { void accountState.status; void pull(); });

  let audio = $state<HTMLAudioElement>();
  let now = $state(0);
  let long = $state(0);
  let playing = $state(false);
  let fast = $state(1);
  let until = Infinity;
  const total = $derived(page?.secs || long || 1);
  const on = $derived(page ? page.points.filter((p) => p.at <= now + 0.5).length - 1 : -1);
  let list = $state<HTMLElement>();
  // The outline follows, but only while the page itself is being looked at from the player on.
  $effect(() => {
    if (!playing || on < 0) return;
    const el = list?.children[on] as HTMLElement | undefined;
    const r = el?.getBoundingClientRect();
    if (r && r.top > innerHeight - 90 && r.top < innerHeight * 1.6) el!.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  function to(at: number, end = Infinity) {
    if (!audio) return;
    until = end;
    audio.currentTime = Math.max(0, at);
    now = at;
    void audio.play().catch(() => (problem = t('The recording could not be played. Check the connection.')));
  }
  const flip = () => { until = Infinity; if (playing) audio?.pause(); else void audio?.play().catch(() => (problem = t('The recording could not be played. Check the connection.'))); };
  const say = (ref: string) => spoken(plainRef(ref), books);
  function openRef(ref: string) { const p = resolveRef(plainRef(ref), books); if (p) go(p); }
  const day = (d: string) => (d ? new Date(`${d}T12:00`).toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '');

  let filming = $state(-1);
  let part = $state(0);
  let quit: AbortController | null = null;
  async function video(m: Moment, i: number) {
    audio?.pause();
    problem = '';
    filming = i;
    part = 0;
    quit = new AbortController();
    try {
      const r = await film(soundOf(id), $state.snapshot(m), page!.by || page!.title, page!.passage && plainRef(page!.passage), books, (n) => (part = n), quit.signal);
      await give(r.file, `${(m.title || page!.title).replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 60)}.${r.end}`);
    } catch (e) {
      if ((e as Error).name !== 'AbortError') problem = t('The video could not be made on this device.');
    }
    filming = -1;
  }
  $effect(() => () => quit?.abort());

  async function edit() {
    churches = (await talks().catch(() => ({ churches: [] }))).churches;
    const p = $state.snapshot(page)!;
    form = { title: p.title, by: p.by, date: p.date, idea: p.idea, passage: p.passage, points: p.points, verses: p.verses, clips: p.clips, week: p.week, secs: p.secs, church: p.church?.id ?? null };
  }
  async function save(up: boolean) {
    problem = '';
    try {
      const f = form ? $state.snapshot(form) : (await edit(), $state.snapshot(form)!);
      const oldest = await change(id, f, up);
      if (oldest) return void (problem = t('There is room for 20 sermons. Take one down first.'));
      form = null;
      await pull();
    } catch (e) {
      problem = t((e as Error).message);
    }
  }
  // The week's study: questions for groups, made from the page itself.
  let studying = $state(false);
  async function makeWeek() {
    if (!page) return;
    studying = true;
    problem = '';
    const notes = [page.idea, ...page.points.map((p) => `${p.title}. ${p.says}`)].filter(Boolean).join('\n');
    const r = await fetch('/StudyBible/api/siege/week', { method: 'POST', headers: { 'content-type': 'application/json', 'x-b4l': '1' }, body: JSON.stringify({ ref: page.passage ?? page.verses[0]?.ref ?? '', title: page.title, notes, lang: lang.code }) }).catch(() => null);
    const made = r?.ok ? await r.json().catch(() => null) : null;
    if (made?.ask) { await edit(); form!.week = { sum: made.sum, ask: made.ask, pray: made.pray }; await save(page.open); }
    else problem = t('The study could not be made just now. It needs a main passage and an outline. Try again in a while.');
    studying = false;
  }
  const weekText = () => { const w = page!.week!; return [page!.title, ...w.sum, '', ...w.ask.map((q, i) => `${i + 1}. ${q}`), '', w.pray, '', linkTo(`sermon-${id}`)].join('\n'); };
  async function away() {
    if (!sure) return void (sure = true);
    try { await dropTalk(id); open('sermon'); } catch (e) { problem = t((e as Error).message); }
  }
</script>

{#if page && form}
  <TalkEdit bind:form sound={soundOf(id)} {churches} {books} />
  <div class="line foot"><button class="go" disabled={!form.title.trim()} onclick={() => save(page!.open)}>{t('Save')}</button><button class="ghost" onclick={() => (form = null)}>{t('Cancel')}</button></div>
{:else if page}
  <header class="hero">
    {#if page.passage}<button class="ref pass" onclick={() => openRef(page!.passage!)}>{say(page.passage)}</button>{/if}
    <h1>{page.title}</h1>
    <p>{[page.by, day(page.date)].filter(Boolean).join(' · ')}</p>
    {#if page.church}<button class="link" onclick={() => open(`church-${page!.church!.id}`)}>{page.church.name}</button>{/if}
  </header>
  {#if page.mine && !page.open}<p class="card">{t('This page is not up. Only you can see it.')} <button class="link" onclick={() => save(true)}>{t('Put it up')}</button></p>{/if}
  {#if page.idea}<p class="idea">{page.idea}</p>{/if}

  <audio bind:this={audio} src={soundOf(id)} preload="metadata" onplay={() => (playing = true)} onpause={() => (playing = false)} ondurationchange={() => (long = Number.isFinite(audio!.duration) ? audio!.duration : 0)} ontimeupdate={() => { now = audio!.currentTime; if (now >= until) { until = Infinity; audio!.pause(); } }}></audio>
  <div class="player">
    <button class="play" onclick={flip} aria-label={playing ? t('Pause') : t('Play')}><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="currentColor" d={playing ? 'M6 5h4v14H6z M14 5h4v14h-4z' : 'M7 4l13 8-13 8z'} /></svg></button>
    <div class="mid">
      <span class="what">{page.points[on]?.title ?? page.title}</span>
      <div class="track"><input type="range" min="0" max={total} step="1" value={now} oninput={(e) => { until = Infinity; now = Number(e.currentTarget.value); if (audio) audio.currentTime = now; }} aria-label={t('Where in the sermon')} aria-valuetext={clock(now)} style="--p: {(now / total) * 100}%" />{#each page.points as p (p)}<i style="left: {(p.at / total) * 100}%"></i>{/each}</div>
      <span class="time"><span>{clock(now)}</span><span><button onclick={() => to(now - 15)} aria-label={t('Fifteen seconds back')}>−15</button><button onclick={() => { fast = fast >= 1.75 ? 1 : fast + 0.25; if (audio) audio.playbackRate = fast; }} aria-label={t('Speed')}>{fast}×</button><button onclick={() => to(now + 30)} aria-label={t('Thirty seconds on')}>+30</button></span><span>{clock(total)}</span></span>
    </div>
  </div>

  {#if page.points.length}
    <h2>{t('The outline')}</h2>
    <ol class="plain points" bind:this={list}>
      {#each page.points as p, i (p)}<li class:on={i === on && now > 0} class:past={i < on}><button class="jump" onclick={() => to(p.at)}><span class="when">{clock(p.at)}</span><strong>{p.title}</strong><span class="says">{p.says}</span></button>{#if p.ref}<button class="ref" onclick={() => openRef(p.ref!)}>{say(p.ref)}</button>{/if}</li>{/each}
    </ol>
  {/if}
  {#if page.clips.length}
    <h2>{t('Moments to share')}</h2>
    {#each page.clips as c, i (c)}
      <div class="card"><h3>{c.title || page.title}</h3>{#if c.says}<p class="quote">{c.says}</p>{/if}
        <div class="line"><button class="ghost small" onclick={() => to(c.from, c.to)}>▶ {Math.round(c.to - c.from)} s</button>
          {#if filming === i}<button class="ghost small" onclick={() => quit?.abort()}>{t('Making it… {n}%', { n: Math.round(part * 100) })} ✕</button>{:else if canFilm() && appHears}<button class="ghost small" disabled={filming >= 0} onclick={() => video(c, i)}>{t('As a video')}</button>{/if}</div></div>
    {/each}
  {/if}
  {#if page.week}
    <h2>{t('The week’s study')}</h2>
    <div class="card week">{#each page.week.sum as s (s)}<p>{s}</p>{/each}<ol>{#each page.week.ask as q (q)}<li>{q}</li>{/each}</ol><p class="quote whole">{page.week.pray}</p>
      <div class="line"><button class="ghost small" onclick={() => void send(weekText(), page!.title).catch(() => {})}>{t('Send it to a group')}</button>{#if page.mine}<button class="link" disabled={studying} onclick={makeWeek}>{studying ? t('Siege is writing it…') : t('Make it again')}</button>{/if}</div></div>
  {:else if page.mine && (page.points.length || page.idea)}
    <h2>{t('The week’s study')}</h2>
    <div class="card"><p>{t('Five questions and a prayer for groups that meet this week, made from this page. Everyone who opens the sermon sees them.')}</p><button class="ghost" disabled={studying} onclick={makeWeek}>{studying ? t('Siege is writing it…') : t('Make the week’s study')}</button></div>
  {/if}
  {#if page.verses.length}
    <h2>{t('Verses')}</h2>
    {#each page.verses as v (v)}<div class="card v">{#if v.why}<p class="quiet">{v.why}</p>{/if}<Verse ref={plainRef(v.ref)} {books} {go} /></div>{/each}
  {/if}

  <div class="line foot">
    <button class="go" onclick={async () => (copied = await send(linkTo(`sermon-${id}`), page!.title).catch(() => false))}>{copied ? t('Copied') : t('Send the link')}</button>
    {#if page.mine}<button class="ghost" onclick={edit}>{t('Change it')}</button>{#if page.open}<button class="ghost" onclick={() => save(false)}>{t('Take it down')}</button>{/if}<button class="link" onclick={away}>{sure ? t('Really delete it?') : t('Delete')}</button>
    {:else if told}<span class="quiet">{t('Thank you. We will look at it.')}</span>{:else}<button class="link" onclick={() => void reportTalk(id).then(() => (told = true), (e) => (problem = t(e.message)))}>{t('Report')}</button>{/if}
  </div>
  {#if page.mine && page.open}<div class="qr"><Qr link={linkTo(`sermon-${id}`)} label={t('Code for this page')} /><p class="quiet">{t('Print this code, or put it on the projector.')}</p></div>{/if}
{:else if !problem}<p class="quiet">{t('Loading…')}</p>{/if}
{#if problem}<p class="bad" role="alert">{problem}</p>{/if}

<style>
  .pass { border: 0; background: none; padding: 0; margin: 0 0 8px; font: 700 0.95rem var(--ui-font); cursor: pointer; } .idea { font-family: var(--reading-font); font-size: clamp(1.25rem, 5vw, 1.6rem); line-height: 1.42; margin: 0 0 var(--space-4); text-wrap: pretty; }
  .player { position: sticky; top: calc(8px + env(safe-area-inset-top)); z-index: 6; display: grid; grid-template-columns: auto 1fr; gap: 14px; align-items: center; margin: 0 0 var(--space-4); padding: 14px 16px; border-radius: 24px; color: #f6ecd8; background: radial-gradient(90% 160% at 0 0, #6b2b17, #1c0f0a 70%); box-shadow: 0 18px 40px -16px rgb(0 0 0 / 0.7); }
  .play { display: grid; place-items: center; width: 60px; height: 60px; border: 0; border-radius: 50%; background: #ffcf7a; color: #2a0f06; cursor: pointer; } .mid { min-width: 0; } .what { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: 600 1.05rem var(--reading-font); }
  .track { position: relative; } .track i { position: absolute; top: 50%; width: 3px; height: 10px; margin: -5px 0 0 -1px; border-radius: 3px; background: rgb(255 236 200 / 0.55); pointer-events: none; }
  .track input { appearance: none; width: 100%; height: 30px; min-height: 0 !important; padding: 0 !important; margin: 0; border: 0 !important; background: linear-gradient(90deg, #ffcf7a var(--p), rgb(255 236 200 / 0.22) var(--p)) center / 100% 5px no-repeat !important; cursor: pointer; } .track input::-webkit-slider-thumb { appearance: none; width: 18px; height: 18px; border-radius: 50%; background: #ffcf7a; } .track input::-moz-range-thumb { width: 18px; height: 18px; border: 0; border-radius: 50%; background: #ffcf7a; }
  .time { display: flex; align-items: center; justify-content: space-between; font-size: 0.86rem; font-variant-numeric: tabular-nums; color: #d9c5a4; } .time button { min-width: 44px; min-height: 40px; border: 0; background: none; color: #f6ecd8; font: 700 0.92rem var(--ui-font); cursor: pointer; }
  .points { border-inline-start: 2px solid var(--line); } .points li { position: relative; padding: 0 0 20px 20px; transition: opacity 300ms; } .points li::before { content: ''; position: absolute; left: -8px; top: 5px; width: 14px; height: 14px; border-radius: 50%; background: var(--base); border: 2px solid var(--line); transition: background 300ms, box-shadow 300ms; } .points .past::before { background: var(--accent); border-color: var(--accent); } .points .on::before { background: var(--accent); border-color: var(--accent); box-shadow: 0 0 0 7px color-mix(in srgb, var(--accent) 28%, transparent); }
  .jump { display: grid; gap: 3px; width: 100%; padding: 0; border: 0; background: none; color: var(--text); font: inherit; text-align: start; cursor: pointer; } .jump strong { font: 600 1.26rem/1.25 var(--reading-font); } .on .jump strong { color: var(--accent); } .when { font-size: 0.86rem; color: var(--muted); font-variant-numeric: tabular-nums; } .says { line-height: 1.55; color: color-mix(in srgb, var(--text) 82%, var(--muted)); } .points .ref { min-height: 40px; padding: 0; border: 0; background: none; font: 700 0.95rem var(--ui-font); cursor: pointer; }
  .quote { font-family: var(--reading-font); font-size: 1.08rem; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 5; line-clamp: 5; overflow: hidden; } .v :global(blockquote) { margin: 0; }
  .week ol { padding-left: 1.2em; } .week li { margin: 12px 0; font-size: 1.1rem; line-height: 1.45; } .whole { display: block; -webkit-line-clamp: none; line-clamp: none; }
  .foot { margin: 26px 0; } .qr { max-width: 220px; margin: 0 auto; text-align: center; }
</style>
