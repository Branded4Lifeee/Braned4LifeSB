<script lang="ts">
  // One button, and the day begins: a verse, a reading, a verse from memory, a
  // prayer and one thing to do, one after another without a touch.
  import { onDestroy, onMount, untrack } from 'svelte';
  import { host, isoDay, t } from '../host';
  import { keep } from '../keep.svelte';
  import { askAt, NO_DEEDS, type DeedState } from '../deeds';
  import type { House } from '../house';
  import { build, FIRST, long, type Beat, type BeginState, type Kind } from '../session';
  import Kept from '../parts/Kept.svelte';

  const s = keep<BeginState>('begin', FIRST);
  const deed = keep<DeedState>('deed', NO_DEEDS);
  const house = keep<House>('house', { rooms: [] });
  const ART: Record<Kind, number> = { verse: 63, reading: 92, memory: 36, house: 36, teach: 61, prayer: 84, deed: 75, end: 93 };
  const NAME: Record<Kind, string> = $derived({ verse: t('Verse of the day'), reading: t('Reading'), memory: t('Say it from memory'), house: t('Memory house'), teach: t('Teach it back'), prayer: t('Prayer'), deed: t('Do one thing'), end: '' });

  let beats = $state.raw<Beat[]>([]);
  let i = $state(-1);
  let paused = $state(false);
  let days = $state(0);
  let ended = $state(false);
  let taken = $state(false);
  let judged = $state<boolean | null>(null);
  const b = $derived<Beat | undefined>(beats[i]);
  const parts = $derived([...new Set(beats.map((x) => x.kind))]);
  let turn = 0;
  let timers: ReturnType<typeof setTimeout>[] = [];
  const wait = (secs: number) => new Promise<void>((go) => timers.push(setTimeout(go, secs * 1000)));

  async function begin(minutes: number) {
    s.minutes = minutes;
    host.awake(true);
    beats = await build($state.snapshot(s) as BeginState, $state.snapshot(house) as House);
    s.sessions++;
    void play(0);
  }
  /** Plays from one beat to the end, unless something else starts first. */
  async function play(from: number) {
    const mine = ++turn;
    timers.forEach(clearTimeout);
    timers = [];
    host.hush();
    paused = false;
    for (let n = from; n < beats.length; n++) {
      i = n;
      judged = null;
      const beat = beats[n];
      const said = beat.say ?? beat.text;
      // A voice may be missing or never say that it has ended.
      const voice = s.voice && said ? Promise.race([host.say(said, beat.english ? 'en' : document.documentElement.lang || 'en'), wait(long(said) * 2.2 + 6)]) : null;
      await Promise.all([voice, wait(said ? long(said) * (s.voice ? 0.45 : 1) : 0)]);
      if (mine !== turn) return;
      await wait(beat.rest);
      if (mine !== turn) return;
      after(beat, beats[n + 1]);
    }
    await finish(mine);
  }
  function after(beat: Beat, next?: Beat) {
    if (beat.kind === 'reading') {
      s.from = beat.next ?? null;
      if (beat.ends) void host.read(beat.ends);
    }
    if (next?.kind !== beat.kind && s.skips[beat.kind]) s.skips[beat.kind]! -= 1;
  }
  async function finish(mine: number) {
    ended = true;
    days = await host.streak();
    host.awake(false);
    if (s.voice) void host.say(line, document.documentElement.lang || 'en');
    await wait(12);
    if (mine === turn) host.visit('today');
  }
  const line = $derived(days > 1 ? t('That was your {n} minutes. {days} days in a row. Go with God.', { n: s.minutes, days }) : t('That was your {n} minutes. Go with God.', { n: s.minutes }));
  function pause() {
    if (paused) return void play(i);
    turn++;
    timers.forEach(clearTimeout);
    host.hush();
    paused = true;
  }
  /** Leaves out the rest of this part, and offers it less from now on. */
  function skip() {
    if (!b) return;
    const kind = b.kind;
    if (kind !== 'reading' && kind !== 'verse') s.skips[kind] = Math.min(4, (s.skips[kind] ?? 0) + 1);
    if (kind === 'reading' && b.place) s.from = b.place;
    const n = beats.findIndex((x, k) => k > i && x.kind !== kind);
    if (n < 0) return void ((i = beats.length), finish(++turn));
    void play(n);
  }
  function judge(knew: boolean) {
    if (!b?.answer) return;
    judged = knew;
    void host.practised(b.answer, knew);
  }
  function take() {
    if (!b?.deed) return;
    taken = true;
    deed.now = { ...b.deed, day: isoDay() };
    void askAt($state.snapshot(deed) as DeedState);
  }
  function stop() {
    turn++;
    timers.forEach(clearTimeout);
    host.hush();
    host.awake(false);
    i = -1;
    ended = false;
    beats = [];
  }
  onMount(() => { const m = untrack(() => host.given?.minutes); if (m) void begin(m); });
  onDestroy(() => { turn++; timers.forEach(clearTimeout); host.hush(); host.awake(false); });
</script>

<div class="hero"><img src={host.art(93, true)} alt="" /><h2>{t('How long do you have?')}</h2><p>{t('Choose, and put the phone down. The rest plays by itself.')}</p></div>
<div class="times">{#each [5, 10, 20] as n}<button onclick={() => begin(n)}><strong>{n}</strong><span>{t('minutes')}</span></button>{/each}</div>
<label class="tick"><input type="checkbox" bind:checked={s.voice} />{t('Read everything aloud')}</label>
<p class="note">{t('It uses what you already have: your plan, the verses you are learning and the prayers still waiting. What you skip is offered less, and only this device knows it.')}</p>

{#if ended || b}
  <div class="full play" class:calm={host.calm}>
    {#key ended ? 'end' : b!.photo?.name ?? b!.kind}<div class="back" style={b?.photo && !ended ? `--x:${b.photo.x * 100}%;--y:${b.photo.y * 100}%` : ''}>{#if b?.photo && !ended}<Kept name={b.photo.name} />{:else}<img src={host.art(ART[ended ? 'end' : b!.kind], true)} alt="" />{/if}</div>{/key}
    <div class="veil"></div>
    <button class="shut" onclick={stop} aria-label={t('Close')}>✕</button>
    {#if ended}
      <div class="say last"><p class="big">{line}</p>{#if days > 1}<strong class="count">{days}</strong>{/if}<button class="btn" onclick={() => host.visit('today')}>{t('Done')}</button></div>
    {:else if b}
      <ol class="parts" aria-label={t('The parts of this session')}>{#each parts as p}<li class:on={p === b.kind} class:past={parts.indexOf(p) < parts.indexOf(b.kind)}><span>{NAME[p]}</span></li>{/each}</ol>
      <div class="say" aria-live="polite">
        {#key i}<div class="beat">
          <span class="eyebrow">{NAME[b.kind]}</span>
          <h2 lang={b.english && b.kind !== 'deed' ? 'en' : undefined}>{b.title}</h2>
          {#if b.text}<p class="big" class:faint={b.ask} class:small={b.text.length > 230} lang={b.english ? 'en' : undefined}>{b.text}</p>{:else}<p class="note">{t('Say the words that live here.')}</p>{/if}
          {#if b.kind === 'prayer' || b.kind === 'teach'}<i class="breath" style="animation-play-state:{paused ? 'paused' : 'running'}"></i>{/if}
          {#if b.answer}<div class="line"><button class="btn soft" aria-pressed={judged === true} class:lit={judged === true} onclick={() => judge(true)}>{t('I knew it')}</button><button class="btn soft" aria-pressed={judged === false} class:lit={judged === false} onclick={() => judge(false)}>{t('Not yet')}</button></div>{/if}
          {#if b.deed}<button class="btn" disabled={taken} onclick={take}>{taken ? t('It is yours for today') : t('I will do this')}</button>{/if}
        </div>{/key}
      </div>
      <div class="keys"><button class="round" onclick={pause} aria-label={paused ? t('Go on') : t('Pause')}><svg viewBox="0 0 24 24" class="ln">{#if paused}<path d="M8 5l11 7-11 7z" />{:else}<path d="M8 5v14M16 5v14" />{/if}</svg></button><button class="btn soft" onclick={skip}>{t('Skip this part')}</button></div>
    {/if}
  </div>
{/if}

<style>
  .times { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .times button { display: grid; justify-items: center; padding: 18px 6px 16px; border-radius: 22px; border: 1px solid var(--accent); background: color-mix(in srgb, var(--accent) 14%, var(--surface)); color: var(--text); font: inherit; cursor: pointer; }
  .times strong { font: 600 clamp(3rem, 17vw, 5rem) / 0.95 var(--reading-font); color: var(--accent); }
  .times span { font-size: 0.9rem; color: var(--muted); }
  .play { grid-template-rows: auto 1fr auto; padding: max(20px, env(safe-area-inset-top)) 22px max(24px, env(safe-area-inset-bottom)); }
  .back { position: absolute; inset: 0; animation: come 1.4s var(--ease-out); }
  .back :global(img) { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: var(--x, 50%) var(--y, 50%); transform-origin: var(--x, 50%) var(--y, 40%); animation: rm-drift 26s ease-in-out infinite alternate; }
  .calm .back, .calm .beat, .calm .back :global(img), .calm .breath { animation: none; }
  @keyframes come { from { opacity: 0; } }
  .veil { position: absolute; inset: 0; background: linear-gradient(to top, rgb(8 6 5 / 0.96) 12%, rgb(8 6 5 / 0.72) 55%, rgb(8 6 5 / 0.5)); }
  .parts { position: relative; display: flex; gap: 6px; margin: 18px 56px 0 0; padding: 0; list-style: none; }
  .parts li { flex: 1; height: 4px; border-radius: 4px; background: rgb(246 236 216 / 0.22); }
  .parts li span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .parts .past, .parts .on { background: #e8c37a; }
  .parts .on { box-shadow: 0 0 14px #e8c37a; }
  .say { position: relative; align-self: end; width: 100%; max-width: 760px; margin: 0 auto; padding: 24px 0 28px; }
  .beat { animation: up 700ms var(--ease-out); }
  @keyframes up { from { opacity: 0; transform: translateY(22px); } }
  .play .eyebrow { color: #e8c37a; }
  .play h2 { margin: 6px 0 12px !important; padding: 0 !important; border: 0 !important; font: 600 1.2rem/1.25 var(--reading-font) !important; color: #ddcfb6 !important; }
  .big { margin: 0 0 18px; font: 400 clamp(1.6rem, 6.4vw, 2.6rem) / 1.28 var(--reading-font); color: #fbf3e2; text-wrap: pretty; }
  .small { font-size: clamp(1.25rem, 5vw, 1.9rem); line-height: 1.38; }
  .faint { color: rgb(251 243 226 / 0.6); letter-spacing: 0.06em; }
  .play .note { color: #ddcfb6; font-size: 1.1rem; }
  .play .btn { --accent: #e8c37a; --base: #14100b; }
  .play .btn.lit { background: #e8c37a; color: #14100b; }
  .breath { display: block; width: 74px; height: 74px; margin: 10px 0; border-radius: 50%; border: 2px solid #e8c37a; animation: breathe 9s ease-in-out infinite; }
  @keyframes breathe { 50% { transform: scale(1.35); opacity: 0.45; } }
  .keys { position: relative; display: flex; align-items: center; justify-content: space-between; width: 100%; max-width: 760px; margin: 0 auto; }
  .round { width: 66px; height: 66px; border-radius: 50%; border: 0; background: #e8c37a; color: #14100b; cursor: pointer; }
  .round svg { width: 28px; height: 28px; }
  .last { text-align: center; grid-row: 1 / -1; align-self: center; }
  .count { display: block; margin: 0 0 20px; font: 600 clamp(6rem, 36vw, 11rem) / 0.9 var(--reading-font); color: #e8c37a; }
</style>
