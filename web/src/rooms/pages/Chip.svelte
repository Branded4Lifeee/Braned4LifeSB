<script lang="ts">
  // Chip night: the people you pick each record a few words, and on the day
  // they are played one after the other. Until then only the maker sees them.
  import { onDestroy } from 'svelte';
  import { host, isoDay, daysTo, t } from '../host';
  import { behind, markName, marks, sober } from '../sober';
  import { sheetPage } from '../sheets.svelte';
  import { shake, wait } from '../aloud';
  import Ending from '../parts/Ending.svelte';
  import Mine from '../parts/Mine.svelte';
  import Recorder from '../parts/Recorder.svelte';
  import Ref from '../parts/Ref.svelte';
  import Sent from '../parts/Sent.svelte';
  const s = sober();
  const x = sheetPage('chip', 'sober/chip');
  const next = marks(behind(s)).find((m) => m.days > behind(s));
  const inDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return isoDay(d); };
  let name = $state(x.who.name), days = $state(next?.days ?? 30), day = $state(next ? inDays(next.days - behind(s)) : inDays(7));
  const MARKS = [1, 7, 30, 60, 90, 180, 270, 365, 730, 1095, 1460, 1825, 3650];
  const mark = $derived(x.p.sheet ? t(...markName(Number(x.p.sheet.about.days) || 1)) : '');
  const left = $derived(x.p.sheet ? daysTo(isoDay(), String(x.p.sheet.about.day)) : 0);
  const voices = $derived((x.p.sheet?.lines ?? []).filter((l) => l.sound));
  let anyway = $state(false), now = $state(-1), sent = $state(false), run = 0;
  let sound: HTMLAudioElement | null = null;
  async function play() {
    const mine = ++run;
    host.awake(true);
    for (let i = 0; i < voices.length && mine === run; i++) {
      now = i;
      await wait(1400);
      const f = await x.box.hear(x.p.id, String(voices[i].sound)).catch(() => null);
      if (!f || mine !== run) continue;
      const u = URL.createObjectURL(f);
      await new Promise<void>((done) => { sound = new Audio(u); sound.onended = sound.onerror = sound.onpause = () => done(); sound.play().catch(() => done()); });
      URL.revokeObjectURL(u);
    }
    if (mine === run) { now = voices.length; shake([80, 60, 80, 60, 240]); }
  }
  function shut() { run++; sound?.pause(); now = -1; host.awake(false); }
  onDestroy(shut);
</script>

{#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if x.p.id && x.p.sheet}
  {@const w = x.p.sheet}
  {#if w.mine}
    <div class="chipface"><b>{mark}</b><span>{w.title}</span></div>
    <p class="lead">{voices.length === 1 ? t('One person has recorded something.') : t('{n} people have recorded something.', { n: voices.length })}</p>
    <Sent {x} words={t('{name} has a milestone coming: {mark}. Record a few words for that night. It is a surprise.', { name: w.title, mark })} label={t('Send it to the people you pick')} />
    {#if left > 0 && !anyway}<p class="card">{t('It opens in {n} days. Whoever it is for should not see this page before then.', { n: left })}</p><button class="btn soft wide" onclick={() => (anyway = true)}>{t('Open it early')}</button>
    {:else if voices.length}<button class="btn wide big" onclick={play}>{t('Play them all')}</button>{/if}
    <ul>{#each w.lines as l (l.n)}<li><strong>{l.name}</strong><button class="btn soft" onclick={() => x.act(() => x.box.wipe(x.p.id, l.n))}>{t('Take it out')}</button></li>{/each}</ul>
  {:else if sent}
    <div class="chipface"><b>{mark}</b><span>{w.title}</span></div><p class="lead">{t('They will hear you that night. Thank you.')}</p><button class="btn soft wide" onclick={() => (sent = false)}>{t('Record again')}</button>
  {:else}
    <div class="chipface"><b>{mark}</b><span>{w.title}</span></div>
    <p class="lead">{t('{name} has been clean for this long. Say a few words for that night: what you have seen change, or what you are thankful for.', { name: w.title })}</p>
    <label>{t('Your name')}<input type="text" bind:value={x.who.name} maxlength="40" /></label>
    {#if x.who.name.trim()}<Recorder busy={x.p.busy} done={(f, secs) => { if (secs > 60) { x.p.bad = t('That is over a minute. Say it shorter.'); return; } const old = w.lines.find((l) => l.me); void x.act(async () => { await x.box.sing(x.p.id, w.title, { name: x.who.name }, f, old?.n); sent = true; }); }} />{/if}
  {/if}
  <Ending sheet={w} end={x.end} back={x.back} note={t('Only whoever made this hears the recordings.')} />
{:else if !x.p.id}
  <div class="hero"><img src={host.art(63, true)} alt="" /><h2>{t('Chip night')}</h2><p>{t('A chip is a small thing. The voices of the people who watched you earn it are not.')}</p></div>
  <Mine list={x.box.mine} pick={(k) => (x.p.id = k)} />
  <form class="card" onsubmit={(e) => { e.preventDefault(); void x.make(name.trim(), { days: String(days), day }, +new Date(`${day}T23:59`) + 7 * 864e5); }}>
    <label>{t('Who is it for?')}<input type="text" bind:value={name} maxlength="40" required /></label>
    <label>{t('The milestone')}<select bind:value={days}>{#each MARKS.includes(days) ? MARKS : [...MARKS, days].sort((a, b) => a - b) as d}<option value={d}>{t(...markName(d))}</option>{/each}</select></label>
    <label>{t('The night')}<input type="date" bind:value={day} min={isoDay()} required /></label>
    <button class="btn wide" disabled={x.p.busy || !name.trim() || !day}>{t('Start collecting')}</button>
  </form>
  <p class="note">{t('Make it for yourself, or for someone you sponsor. Each person gets up to a minute.')}</p>
{/if}

{#if now >= 0}
  <div class="full night" role="dialog" aria-modal="true" aria-label={t('Chip night')}>
    <button class="shut" aria-label={t('Close')} onclick={shut}>✕</button>
    <div class="mid">
      {#if now < voices.length}<div class="chipface turn"><b>{mark}</b></div>{#key now}<h2>{voices[now].name}</h2>{/key}
      {:else}<div class="chipface won"><b>{mark}</b><span>{x.p.sheet?.title}</span></div><Ref at="PSA 126:3" big /><button class="btn wide" onclick={shut}>{t('Thank You, Lord')}</button>{/if}
    </div>
  </div>
{/if}

<style>
  .big { min-height: 64px; font-size: 1.15rem; margin-top: 12px; } ul { list-style: none; margin: 0; padding: 0; } li { display: flex; justify-content: space-between; align-items: center; min-height: 60px; border-bottom: 1px solid var(--line); }
  .chipface { display: grid; place-content: center; justify-items: center; text-align: center; gap: 4px; width: min(62vw, 270px); aspect-ratio: 1; margin: var(--space-4) auto; border-radius: 50%; color: #1f1205; background: radial-gradient(circle at 34% 28%, #ffe7ae, #d99a3a 46%, #8d5417); box-shadow: inset 0 0 0 9px rgb(95 52 10 / 0.55), inset 0 0 0 13px rgb(255 226 160 / 0.45), 0 16px 40px rgb(0 0 0 / 0.45); }
  .chipface b { font: 700 clamp(1.7rem, 8vw, 2.5rem)/1.05 var(--reading-font); max-width: 6em; } .chipface span { font-weight: 600; }
  .night { place-items: center; background: radial-gradient(80% 60% at 50% 40%, #40240f, #0b0908 72%); } .mid { display: grid; gap: var(--space-4); justify-items: center; padding: var(--space-5); text-align: center; max-width: 560px; }
  :global(.pg.rm) .night h2 { border: 0; padding: 0; font: 600 clamp(2.2rem, 11vw, 4rem)/1.05 var(--reading-font); color: #fdf1d9; margin: 0; animation: come 700ms var(--ease-out); }
  .turn { animation: turn 9s linear infinite; } .won { animation: won 900ms var(--ease-out); }
  @keyframes turn { from { transform: rotateY(0); } to { transform: rotateY(360deg); } } @keyframes won { from { transform: scale(0.6); opacity: 0; } } @keyframes come { from { opacity: 0; transform: translateY(14px); } }
  @media (prefers-reduced-motion: reduce) { .turn, .won, :global(.pg.rm) .night h2 { animation: none; } }
</style>
