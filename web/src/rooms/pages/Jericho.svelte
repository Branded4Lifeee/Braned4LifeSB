<script lang="ts">
  // Joshua 6 with your own feet: once round for six days, seven times on the
  // seventh. The phone counts a lap when it comes back to where it began; no
  // place is kept once the lap is over.
  import { onDestroy } from 'svelte';
  import { daysTo, host, isoDay, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import { endSound, shake, sound, spoken, stopSpoken } from '../aloud';
  import live from '../content/live.json';
  import Ref from '../parts/Ref.svelte';
  const s = keep<{ wall: string; ref: string; began: string; laps: Record<string, number>; fell: { wall: string; day: string }[] }>('jericho', { wall: '', ref: '', began: '', laps: {}, fell: [] });
  let naming = $state('');
  let pick = $state('');
  const today = isoDay();
  /** The day of the walk, 1 to 7; a missed day is waited for, not counted against you. */
  const walked = $derived(Object.keys(s.laps).filter((d) => d !== today && s.laps[d] > 0).length);
  const day = $derived(Math.min(7, walked + 1));
  const need = $derived(day === 7 ? 7 : 1);
  const done = $derived(s.laps[today] ?? 0);
  const enough = $derived(done >= need);
  const missed = $derived(s.began ? Math.max(0, daysTo(s.began, today) - walked) : 0);

  let going = $state(false);
  let far = $state(0);
  let most = $state(0);
  let lost = $state(false);
  let shout = $state(false);
  let start: { lat: number; lon: number } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let horn: HTMLAudioElement | null = null;
  const metres = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => Math.hypot((b.lat - a.lat) * 111_320, (b.lon - a.lon) * 111_320 * Math.cos((a.lat * Math.PI) / 180));
  async function walk() {
    going = true; far = most = 0; lost = false; start = null;
    host.awake(true);
    void spoken(`lap-${day}`, live.laps[day - 1].x);
    if (day === 7) horn = await sound('shofar', { loud: 0.7 });
    void look();
  }
  async function look() {
    const at = await host.here().catch(() => null);
    if (!going) return;
    if (!at) lost = true;
    else {
      lost = false;
      start ??= at;
      far = metres(start, at);
      most = Math.max(most, far);
      // Away from the door, and back to it.
      if (most > 45 && far < 22) return lap();
    }
    timer = setTimeout(look, 4000);
  }
  function lap() {
    clearTimeout(timer);
    s.laps[today] = (s.laps[today] ?? 0) + 1;
    shake([200, 100, 200]);
    going = false;
    start = null;
    if ((s.laps[today] ?? 0) >= need) { host.awake(false); if (day === 7) void fall(); }
    else void walk();
  }
  async function fall() {
    shout = true;
    void spoken('lap-shout', 'Now. Shout!');
    endSound(horn);
    horn = await sound('trumpet');
    shake([600, 100, 600, 100, 1200]);
    setTimeout(async () => { if (shout) { endSound(horn); horn = await sound('rumble'); } }, 3200);
  }
  function stop() { going = false; clearTimeout(timer); stopSpoken(); endSound(horn); horn = null; host.awake(false); }
  function begin(e: Event) { e.preventDefault(); s.wall = naming.trim(); s.ref = pick || 'JOS 6:2'; s.began = today; s.laps = {}; }
  function end(fell: boolean) { if (fell) s.fell = [{ wall: s.wall, day: today }, ...s.fell]; s.wall = ''; s.began = ''; s.laps = {}; shout = false; stop(); }
  const remind = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0); void host.remind('jericho', d.getTime(), t('Walk around it'), t('Day {n} of 7. {wall}', { n: Math.min(7, day + 1), wall: s.wall })).then((ok) => (told = ok)); };
  let told = $state(false);
  onDestroy(stop);
</script>

{#if !s.wall}
  <div class="hero"><img src={host.art(20, true)} alt="" /><h2>{t('What do you want to see fall?')}</h2><p>{t('Walk around your house or your block. Once a day for six days, seven times on the seventh. Then shout.')}</p></div>
  <form onsubmit={begin}>
    <label>{t('Name the wall')}<input type="text" bind:value={naming} maxlength="80" placeholder={t('In your own words')} required /></label>
    <div class="seg">{#each live.walls as w (w.t)}<button type="button" aria-pressed={naming === w.t} lang={tongue()} onclick={() => { naming = w.t; pick = w.ref; }}>{w.t}</button>{/each}</div>
    <button class="btn wide" disabled={!naming.trim()}>{t('Start walking')}</button>
  </form>
  <p class="note">{t('This is prayer with your feet, not a spell. God brought the wall down that day, and He may answer yours in a way you did not picture.')}</p>
  <Ref at="JOS 6:5" />
  {#if s.fell.length}<h2>{t('Walls that fell')}</h2><ul>{#each s.fell as f (f.day + f.wall)}<li><b>{f.wall}</b> <span>{new Date(`${f.day}T12:00`).toLocaleDateString()}</span></li>{/each}</ul>{/if}
{:else}
  <div class="city" class:down={shout} style="--gone:{shout ? 1 : 0}" aria-hidden="true">{#each [52, 66, 58, 74, 60, 70, 55, 72, 57] as h, n}<i style="--n:{n};height:{h}%"></i>{/each}<b></b></div>
  <h2 class="wall">{s.wall}</h2>
  <div class="days" role="img" aria-label={t('Day {n} of 7', { n: day })}>{#each Array(7) as _, n}<span class:past={n < walked || (n === walked && enough)} class:on={n === day - 1 && !enough}>{n + 1}</span>{/each}</div>
  {#if shout}
    <p class="lead big">{t('Shout! For the LORD has given it to you.')}</p>
    <Ref at="JOS 6:20" />
    <p class="lead">{t('Some walls come down that day. Some come down later, and you only see it when you look back.')}</p>
    <div class="line even"><button class="btn" onclick={() => end(true)}>{t('It fell')}</button><button class="btn soft" onclick={() => { shout = false; s.laps = {}; s.began = today; stop(); }}>{t('Walk seven more days')}</button></div>
  {:else if enough}
    <p class="lead big">{t('That is all for today.')}</p>
    <p class="lead">{t('Nothing looks different yet. It did not for them either. Come back tomorrow.')}</p>
    <button class="btn wide" disabled={told} onclick={remind}>{told ? t('You will be told at 8 in the morning') : t('Remind me tomorrow')}</button>
  {:else if going}
    <p class="lead" lang={tongue()}>{live.laps[day - 1].x}</p>
    <div class="lap"><strong>{day === 7 ? t('Lap {n} of 7', { n: done + 1 }) : t('Walk around it once')}</strong><span>{lost ? t('No place found. Count the lap yourself.') : most > 45 ? t('Now come back to where you began. {n} m to go.', { n: Math.round(far) }) : t('Go. The lap counts when you are back where you began.')}</span></div>
    <button class="btn wide" onclick={lap}>{t('I went around')}</button>
    <button class="btn soft wide gap" onclick={stop}>{t('Stop for now')}</button>
  {:else}
    <p class="lead" lang={tongue()}>{live.laps[day - 1].x}</p>
    <Ref at={live.laps[day - 1].ref} />
    <button class="btn wide" onclick={walk}>{day === 7 ? t('Start lap {n} of 7', { n: done + 1 }) : t('Start today’s walk')}</button>
    {#if missed > 0}<p class="note">{t('Missed a day? The walk waited for you.')}</p>{/if}
    <p class="note">{t('Watch the traffic, not the phone. It feels your lap end and shakes. Where you walk is never kept.')}</p>
  {/if}
  {#if !shout}<button class="btn soft wide gap" onclick={() => end(false)}>{t('Put this wall away')}</button>{/if}
{/if}

<style>
  .city { position: relative; height: min(46vw, 230px); margin: 8px 0 18px; display: grid; grid-template-columns: repeat(9, 1fr); align-items: end; overflow: hidden; border-radius: 22px; background: linear-gradient(#1b2233, #7a4a2e 70%, #d08a45); }
  .city i { background: repeating-linear-gradient(#5b4630 0 13px, #4a3826 13px 15px), #5b4630; border-top: 9px dashed #6d5539; transform-origin: 50% 100%; transition: transform 1500ms cubic-bezier(0.6, 0, 0.9, 0.5) calc(var(--n) * 90ms), opacity 400ms 1700ms; }
  .city.down i { transform: translateY(96%) rotate(calc((var(--n) - 4) * 5deg)); }
  .city b { position: absolute; inset: auto 0 0; height: 14px; background: #2a1d12; }
  .wall { font: 600 clamp(1.9rem, 8vw, 2.8rem)/1.1 var(--reading-font); text-align: center; border: 0; }
  .days { display: flex; justify-content: center; gap: 8px; margin: 12px 0 20px; } .days span { display: grid; place-items: center; width: 38px; height: 38px; border-radius: 50%; border: 1px solid var(--line); color: var(--muted); font-weight: 600; } .days .past { background: var(--accent); color: var(--base); border-color: var(--accent); } .days .on { border-color: var(--accent); color: var(--accent); }
  .big { font-size: 1.5rem; font-weight: 600; text-align: center; }
  .lap { display: grid; gap: 4px; padding: 20px; margin: 0 0 14px; border-radius: 18px; background: var(--surface); text-align: center; } .lap strong { font: 600 1.5rem var(--reading-font); } .lap span { color: var(--muted); }
  .gap { margin-top: 10px; } ul { list-style: none; padding: 0; } li { display: flex; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid var(--line); } li span { color: var(--muted); }
  @media (prefers-reduced-motion: reduce) { .city i { transition: none; } }
</style>
