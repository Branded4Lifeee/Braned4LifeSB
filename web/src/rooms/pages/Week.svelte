<script lang="ts">
  // Holy Week as a clock: in the real week it follows the hour; at any other
  // time it can be played through.
  import { onDestroy } from 'svelte';
  import { host, t, tongue } from '../host';
  import week from '../content/week.json';
  import { addDays, easter } from '../easter';
  import Ref from '../parts/Ref.svelte';
  const DAYS = [t('Palm Sunday'), t('Monday'), t('Tuesday'), t('Wednesday'), t('Thursday'), t('Good Friday'), t('Saturday'), t('Easter Sunday')];
  const ART: Record<number, number> = { 0: 69, 1: 66, 2: 70, 3: 85, 4: 84, 5: 88, 6: 90, 7: 91 };
  const mins = (e: (typeof week)[number]) => e.d * 1440 + Number(e.h.slice(0, 2)) * 60 + Number(e.h.slice(3));
  let now = $state(new Date());
  const clock = setInterval(() => (now = new Date()), 30_000);
  const thisYear = $derived(easter(now.getFullYear()));
  const start = $derived(addDays(addDays(thisYear, 1) < now ? easter(now.getFullYear() + 1) : thisYear, -7));
  const live = $derived(now >= start);
  const upto = $derived(live ? Math.floor((+now - +start) / 60_000) : -1);
  const liveAt = $derived(week.filter((e) => mins(e) <= upto).length - 1);
  let picked = $state<number | null>(null);
  let playing = $state<ReturnType<typeof setInterval> | null>(null);
  const i = $derived(picked ?? Math.max(0, liveAt));
  const e = $derived(week[i]);
  const days = $derived(Math.ceil((+start - +now) / 864e5));
  function play() {
    if (playing) return stop();
    if (i >= week.length - 1) picked = 0;
    playing = setInterval(() => { if (i >= week.length - 1) stop(); else picked = i + 1; }, 7000);
  }
  function stop() { if (playing) clearInterval(playing); playing = null; }
  onDestroy(() => { stop(); clearInterval(clock); });
  const soon = $derived(week[liveAt + 1]);
</script>

{#if live}<p class="lead"><b class="dot"></b>{t('It is Holy Week now.')} {#if soon}{t('Next, at {time}: {what}', { time: soon.h, what: soon.t })}{/if}</p>
{:else}<p class="lead">{days === 1 ? t('Holy Week begins tomorrow. Then this page follows the real hours.') : t('Holy Week begins in {n} days. Then this page follows the real hours. Until then, play it through.', { n: days })}</p>{/if}
{#key i}
  <div class="hero scene" lang={tongue()}><img src={host.art(ART[e.d], true)} alt="" />
    <span class="eyebrow">{DAYS[e.d]} · {e.guess ? t('about {time}', { time: e.h }) : e.h}</span><h2>{e.t}</h2><p>{e.x}</p></div>
{/key}
<div class="card" lang={tongue()}><Ref at={e.ref} big /></div>
<div class="line even">
  <button class="btn soft" disabled={!i} onclick={() => { stop(); picked = i - 1; }}>{t('Back')}</button>
  <button class="btn" onclick={play}>{playing ? t('Pause') : t('Play')}</button>
  <button class="btn soft" disabled={i === week.length - 1} onclick={() => { stop(); picked = i + 1; }}>{t('Next')}</button>
</div>
{#if live && picked !== null}<button class="btn soft wide" onclick={() => { stop(); picked = null; }}>{t('Back to now')}</button>{/if}
{#each DAYS as d, n}
  <h2>{d}</h2>
  <div class="hours" lang={tongue()}>
    {#each week as x, k}{#if x.d === n}<button class:past={live && k <= liveAt} class:on={k === i} onclick={() => { stop(); picked = k; scrollTo(0, 0); }}><time>{x.h}</time>{x.t}</button>{/if}{/each}
  </div>
{/each}
<p class="note">{t('The Gospels give some of the hours. The rest are a careful guess, marked “about”.')}</p>

<style>
  .dot { display: inline-block; width: 11px; height: 11px; margin-inline-end: 10px; border-radius: 50%; background: #e2562f; animation: beat 1.6s infinite; }
  @keyframes beat { 50% { opacity: 0.3; } }
  .scene { animation: fade 900ms; }
  @keyframes fade { from { opacity: 0; } }
  .hours { display: grid; gap: 6px; }
  .hours button { display: grid; grid-template-columns: 62px 1fr; align-items: center; min-height: 52px; padding: 6px 14px; border-radius: 14px; border: 1px solid var(--line); background: var(--surface); color: var(--text); font: inherit; text-align: start; cursor: pointer; }
  .hours time { color: var(--accent); font-weight: 600; font-variant-numeric: tabular-nums; }
  .hours .on { border-color: var(--accent); }
  .hours .past { background: color-mix(in srgb, var(--accent) 14%, var(--surface)); }
</style>
