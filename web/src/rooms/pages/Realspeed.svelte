<script lang="ts">
  // Two stories at the speed they happened: fourteen nights of storm, and
  // fifty-two days of wall while you rebuild something of your own.
  import { onDestroy } from 'svelte';
  import { daysTo, host, isoDay, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import live from '../content/livestory.json';
  import { passage } from '../passage';
  import Ref from '../parts/Ref.svelte';
  const s = keep<{ storm: string; seen: number[]; wall: string; what: string; laid: Record<number, string>; tab: 'storm' | 'wall' }>('realspeed', { storm: '', seen: [], wall: '', what: '', laid: {}, tab: 'storm' });
  let now = $state(new Date()), look = $state<number | null>(null), note = $state(''), sure = $state(false), mute = $state(false);
  const tick = setInterval(() => (now = new Date()), 20_000);
  onDestroy(() => clearInterval(tick));
  const today = $derived(isoDay(now));
  // A night is there from six in the evening, and until morning it is still last night's.
  const night = $derived(s.storm ? daysTo(s.storm, isoDay(new Date(+now - 6 * 36e5))) : -1);
  const dark = $derived(now.getHours() >= 18 || now.getHours() < 6);
  const open = $derived(Math.min(13, dark ? night : night - (now.getHours() < 18 ? 1 : 0)));
  const shown = $derived(look ?? open);
  const day = $derived(s.wall ? daysTo(s.wall, today) : -1);
  const week = $derived(Math.min(7, Math.floor(Math.max(0, day) / 7)));
  const laid = $derived(Object.keys(s.laid).length);
  const over = $derived(day >= 52);
  $effect(() => { if (s.tab === 'storm' && night >= 0 && open >= 0 && !s.seen.includes(shown)) s.seen = [...s.seen, shown]; });
  async function sail() { now = new Date(); s.storm = isoDay(new Date(+new Date() - 6 * 36e5)); s.seen = []; const d = new Date(); d.setHours(20, 0, 0, 0); if (+d < Date.now()) d.setDate(d.getDate() + 1); mute = !(await host.remind('realspeed.storm', +d, t('The storm is not over'), t('Tonight’s part is here.'), 1).catch(() => false)); }
  async function build() { now = new Date(); s.wall = today; s.laid = {}; const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(17, 0, 0, 0); mute = !(await host.remind('realspeed.wall', +d, t('One stone today'), s.what.trim(), 1).catch(() => false)); }
  function lay() { s.laid = { ...s.laid, [day]: note.trim() }; note = ''; navigator.vibrate?.([60, 40, 120]); if (day >= 51) void host.remind('realspeed.wall', 0, '', '').catch(() => {}); }
  function quit() { if (!sure) { sure = true; return; } sure = false; look = null; if (s.tab === 'storm') { s.storm = ''; void host.remind('realspeed.storm', 0, '', '').catch(() => {}); } else { s.wall = ''; void host.remind('realspeed.wall', 0, '', '').catch(() => {}); } }
  $effect(() => { if (night > 13) void host.remind('realspeed.storm', 0, '', '').catch(() => {}); });
</script>

<div class="seg" role="group" aria-label={t('What do you want to see?')}><button aria-pressed={s.tab === 'storm'} onclick={() => { s.tab = 'storm'; sure = false; }}>{t('Paul’s storm, 14 nights')}</button><button aria-pressed={s.tab === 'wall'} onclick={() => { s.tab = 'wall'; sure = false; }}>{t('Nehemiah’s wall, 52 days')}</button></div>

{#if s.tab === 'storm'}
  <div class="hero sea" class:still={host.calm}><img src={host.art(99, true)} alt="" />{#if !s.storm}<h2>{t('You read it in two minutes')}</h2><p>{t('They were in it for fourteen nights. Get a piece each evening, and no way to skip ahead.')}</p>{:else if open < 0}<h2>{t('You have sailed')}</h2><p>{t('The first night comes at six this evening.')}</p>{:else}<span class="eyebrow">{t('Night {n} of 14', { n: shown + 1 })}</span><h2>{shown === 13 ? t('Land') : t('The storm is not over')}</h2>{/if}</div>
  {#if s.storm}
    {#if open >= 0}{@const n = live.storm[shown]}
      <p class="lead" lang={tongue()}>{n.x}</p><blockquote lang={tongue()}>{#await passage(n.ref, 6) then w}{w}{/await}</blockquote><Ref at={n.ref} bare /><p class="hard" lang={tongue()}>{n.ask}</p>
      <div class="nights" role="group" aria-label={t('The nights')}>{#each live.storm as _, i (i)}<button disabled={i > open} aria-pressed={i === shown} aria-label={t('Night {n} of 14', { n: i + 1 })} onclick={() => (look = i)}>{i + 1}</button>{/each}</div>{/if}
    {#if open < 13}<p class="note">{dark ? t('The next part comes tomorrow evening.') : t('The next part comes this evening at six.')}</p>{/if}
    <button class="btn soft wide" onclick={quit}>{sure ? t('Tap again to get off the ship') : t('Start over or stop')}</button>
  {:else}<button class="btn wide" onclick={sail}>{t('Set sail today')}</button>{/if}
{:else}
  <div class="hero"><img src={host.art(38, true)} alt="" /><h2>{!s.wall ? t('Rebuild one thing in 52 days') : over ? t('It stands') : s.what}</h2><p>{!s.wall ? t('A room, a bike, a marriage, a body, a name. One stone a day, for as long as it took them.') : over ? t('{n} of 52 stones. {what}.', { n: laid, what: s.what }) : t('Day {n} of 52', { n: day + 1 })}</p></div>
  {#if s.wall}
    <div class="stones" role="img" aria-label={t('{n} of 52 stones', { n: laid })}>{#each { length: 52 } as _, i (i)}<i class:laid={i in s.laid} class:now={i === day} style="--n:{i}"></i>{/each}</div>
    {#if !over}{@const w = live.wall[week]}
      <h2 lang={tongue()}>{w.t}</h2><p lang={tongue()}>{w.x}</p><blockquote lang={tongue()}>{#await passage(live.stones[day]) then x}{x}{/await}</blockquote><Ref at={live.stones[day]} bare />
      {#if day in s.laid}<p class="lead good" role="status">{t('Today’s stone is laid. Come back tomorrow.')}</p>{:else}<label>{t('What did you do on it today? (optional)')}<input type="text" bind:value={note} maxlength="140" /></label><button class="btn wide" onclick={lay}>{t('Lay today’s stone')}</button>{/if}
      {#if day - Object.keys(s.laid).filter((k) => +k < day).length > 0}<p class="note">{t('There are gaps. Nehemiah had them too, and he kept building.')}</p>{/if}
    {/if}
    {#if Object.values(s.laid).some(Boolean)}<details><summary>{t('What you did')}</summary><ol>{#each Object.entries(s.laid).filter(([, x]) => x) as [k, x] (k)}<li value={+k + 1}>{x}</li>{/each}</ol></details>{/if}
    <button class="btn soft wide" onclick={quit}>{sure ? t('Tap again to clear the wall') : t('Start over or stop')}</button>
  {:else}<form onsubmit={(e) => { e.preventDefault(); void build(); }}><label>{t('What are you rebuilding?')}<input type="text" bind:value={s.what} maxlength="60" required /></label><button class="btn wide" disabled={!s.what.trim()}>{t('Start the 52 days')}</button></form>{/if}
{/if}
{#if mute}<p class="note" role="alert">{t('Reminders are not allowed on this device.')}</p>{/if}

<style>
  .sea img { animation: roll 7s ease-in-out infinite alternate; } .sea.still img { animation: none; } @keyframes roll { from { transform: scale(1.14) rotate(-2.2deg); } to { transform: scale(1.14) rotate(2.2deg) translateY(2%); } } @media (prefers-reduced-motion: reduce) { .sea img { animation: none; } }
  blockquote { margin: 16px 0 8px; font: 500 clamp(1.25rem, 5vw, 1.7rem)/1.45 var(--reading-font); text-wrap: pretty; } .hard { margin: 18px 0; padding: 18px 20px; border-radius: 20px; background: var(--accent); color: #17110a; font: 600 1.3rem/1.35 var(--reading-font); } .good { color: var(--accent); }
  .nights { display: grid; grid-template-columns: repeat(7, 1fr); gap: 8px; margin: 16px 0; } .nights button { min-height: 44px; padding: 0; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); color: var(--text); font: 600 1rem var(--ui-font); cursor: pointer; } .nights button:disabled { opacity: 0.35; } .nights [aria-pressed='true'] { background: var(--accent); color: #17110a; border-color: transparent; }
  .stones { display: grid; grid-template-columns: repeat(13, 1fr); gap: 3px; margin: 16px 0; padding: 14px 10px; border-radius: 18px; background: #14100b; } .stones i { height: 26px; border-radius: 4px; border: 1px dashed #4a3a26; grid-row: calc(4 - round(down, var(--n) / 13)); } .stones .laid { border: 0; background: linear-gradient(160deg, #e6c383, #a3773c); } .stones .now:not(.laid) { border: 2px solid #ffd98a; }
</style>
