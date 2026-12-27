<script lang="ts">
  // Sundown to sunrise in twelve parts, as long as the night is where you are.
  import { onDestroy } from 'svelte';
  import { host, isoDay, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import live from '../content/livestory.json';
  import { passage } from '../passage';
  import { sun } from '../sun';
  import Ref from '../parts/Ref.svelte';
  const s = keep<{ from: number; to: number; done: number[]; kept: { day: string; n: number }[] }>('daybreak', { from: 0, to: 0, done: [], kept: [] });
  let now = $state(Date.now()), busy = $state(false), dim = $state(false), rough = $state(false), sure = $state(false);
  const tick = setInterval(() => (now = Date.now()), 1000);
  onDestroy(() => { clearInterval(tick); host.awake(false); });
  const time = (ms: number) => new Date(ms).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const part = $derived((s.to - s.from) / 12);
  const at = $derived(s.from ? Math.floor((now - s.from) / part) : -1);
  const on = $derived(s.from > 0 && now < s.to + 36e5);
  const h = $derived(live.night[Math.min(11, Math.max(0, at))]);
  const left = $derived(Math.max(0, s.from + part * (at + 1) - now));
  /** The night that is on now, or the next one. */
  async function begin() {
    busy = true;
    const p = await host.here().catch(() => null);
    rough = !p;
    // Without a place: the middle of the clock's own time zone.
    const spot = p ?? { lat: 38, lon: -new Date().getTimezoneOffset() / 4 };
    const yesterday = sun(new Date(Date.now() - 864e5), spot), today = sun(new Date(), spot), tomorrow = sun(new Date(Date.now() + 864e5), spot);
    [s.from, s.to] = Date.now() < today.up ? [yesterday.down, today.up] : [today.down, tomorrow.up];
    s.done = []; busy = false;
    const one = (s.to - s.from) / 12;
    for (let i = 0; i < 12; i++) if (s.from + one * i > Date.now()) await host.remind(`daybreak.${i}`, s.from + one * i, live.night[i].t, t('Part {n} of 12', { n: i + 1 })).catch(() => false);
  }
  function did() { if (!s.done.includes(at)) s.done = [...s.done, at]; navigator.vibrate?.(40); }
  function stop() { if (!sure) { sure = true; return; } for (let i = 0; i < 12; i++) void host.remind(`daybreak.${i}`, 0, '', '').catch(() => {}); if (s.done.length) s.kept = [{ day: isoDay(new Date(s.from)), n: s.done.length }, ...s.kept].slice(0, 30); s.from = s.to = 0; s.done = []; sure = false; host.awake(false); }
  const X = (i: number) => 160 - Math.cos((i / 12) * Math.PI) * 140, Y = (i: number) => 150 - Math.sin((i / 12) * Math.PI) * 120;
  const go = $derived(Math.min(12, Math.max(0, (now - s.from) / (part || 1))));
</script>

{#if !on}
  <div class="hero"><img src={host.art(84, true)} alt="" /><h2>{t('I will not let you go')}</h2><p>{t('Jacob held on until daybreak. So can you. The night comes in twelve parts, each with one thing to do.')}</p></div>
  <button class="btn wide" disabled={busy} onclick={begin}>{busy ? t('Finding when the sun sets…') : t('Take tonight')}</button>
  <p class="note">{t('Come in at any hour if it is dark already. Do not do this if you have to drive in the morning, or if a doctor told you to sleep.')}</p>
{:else}
  <svg viewBox="0 0 320 168" role="img" aria-label={t('From {a} to {b}', { a: time(s.from), b: time(s.to) })}><path class="arc" d="M20 150A140 120 0 0 1 300 150" />{#each { length: 13 } as _, i (i)}<circle class:past={i <= go} cx={X(i)} cy={Y(i)} r="3" />{/each}<circle class="moon" cx={X(go)} cy={Y(go)} r="11" /><text x="20" y="166">{time(s.from)}</text><text x="300" y="166" text-anchor="end">{time(s.to)}</text></svg>
  {#if rough}<p class="note">{t('Your place is off, so the times are only about right.')}</p>{/if}
  {#if at < 0}<p class="lead">{t('It begins at sundown, {time}. Eat now, and get a candle.', { time: time(s.from) })}</p>
  {:else}
    <span class="eyebrow top">{t('Part {n} of 12', { n: Math.min(12, at + 1) })}</span><h2 class="name" lang={tongue()}>{h.t}</h2><p class="lead" lang={tongue()}>{h.x}</p>
    <blockquote lang={tongue()}>{#await passage(h.ref, 8) then w}{w}{/await}</blockquote><Ref at={h.ref} bare />
    {#if at < 12}{#if s.done.includes(at)}<p class="lead good" role="status">{t('Done. The next part comes at {time}.', { time: time(s.from + part * (at + 1)) })}</p>{:else}<button class="btn wide" onclick={did}>{t('I did it')}</button><p class="note">{t('{n} minutes left in this part.', { n: Math.ceil(left / 6e4) })}</p>{/if}
      <button class="btn soft wide" onclick={() => { dim = true; host.awake(true); }}>{t('Dark screen that stays on')}</button>
    {:else}<p class="lead good">{t('You held on until daybreak.')}</p>{/if}
  {/if}
  <button class="btn soft wide gap" onclick={stop}>{at >= 12 ? (sure ? t('Tap again to close the night') : t('Close the night')) : sure ? t('Tap again. Going to bed is no failure.') : t('Go to bed')}</button>
{/if}
{#if s.kept.length}<h2>{t('Nights you kept')}</h2><ul>{#each s.kept as k (k.day + k.n)}<li>{new Date(`${k.day}T12:00`).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}: {t('{n} of 12 parts', { n: k.n })}</li>{/each}</ul>{/if}

{#if dim}<div class="full dim" role="dialog" aria-modal="true" aria-label={h.t}><button class="shut" aria-label={t('Close')} onclick={() => { dim = false; host.awake(false); }}>✕</button><div><span>{time(now)}</span><p lang={tongue()}>{h.t}</p>{#if at < 12}<small>{t('{n} minutes left in this part.', { n: Math.ceil(left / 6e4) })}</small>{/if}</div></div>{/if}

<style>
  .top { display: block; margin-top: 18px; } svg { display: block; width: 100%; padding: 12px 0 6px; border-radius: 24px; background: linear-gradient(#070a18, #1a1326 70%, #40240f); } .arc { fill: none; stroke: #3a3550; stroke-width: 1.5; } svg circle { fill: #4a4566; } svg .past { fill: #e2b35c; } svg .moon { fill: #fff2d0; } text { fill: #cbb890; font: 600 9px var(--ui-font); } .name { border: 0; padding: 0; margin: 4px 0 8px; font-size: clamp(2rem, 9vw, 3rem); } blockquote { margin: 16px 0 8px; font: 500 clamp(1.25rem, 5vw, 1.7rem)/1.45 var(--reading-font); } .good { color: var(--accent); } .gap { margin-top: 10px; }
  .dim { place-items: center; background: #000; text-align: center; padding: 30px; } .dim span { font: 500 clamp(4rem, 22vw, 8rem)/1 var(--reading-font); color: #6b4a26; font-variant-numeric: tabular-nums; } .dim p { margin: 18px 0 6px; font: 500 1.6rem var(--reading-font); color: #7d5c36; } .dim small { color: #5d4630; font-size: 1rem; }
</style>
