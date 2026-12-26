<script lang="ts">
  import { onMount } from 'svelte';
  import { host, isoDay, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import verses from '../content/swap.json';
  import Ref from '../parts/Ref.svelte';
  const s = keep<{ app: { id: string; name: string } | null; minutes: number; swaps: Record<string, number>; opened: Record<string, number>; until: number }>('swap', { app: null, minutes: 10, swaps: {}, opened: {}, until: 0 });
  let apps = $state<{ id: string; name: string }[] | null>(null);
  let typed = $state('');
  let wait = $state(0);
  let asking = $state(false);
  let no = $state(false);
  let i = $state(Math.floor(Math.random() * verses.length));
  const today = isoDay();
  onMount(() => { if (host.app) host.apps().then((x) => (apps = x)).catch(() => (apps = [])); else apps = []; const x = setInterval(() => { if (wait > 0) wait--; }, 1000); return () => clearInterval(x); });
  const shown = $derived((apps ?? []).filter((a) => a.name.toLowerCase().includes(typed.trim().toLowerCase())));
  function reach() { i = (i + 1) % verses.length; wait = 20; asking = true; scrollTo(0, 0); }
  function stay() { s.swaps[today] = (s.swaps[today] ?? 0) + 1; asking = false; }
  async function openIt() {
    if (!s.app) return;
    s.opened[today] = (s.opened[today] ?? 0) + 1;
    s.until = Date.now() + s.minutes * 60_000;
    no = !(await host.remind('swap', s.until, t('{n} minutes', { n: s.minutes }), t('That was the time you gave it. Come back up for air?')));
    asking = false;
    if (s.app.id) host.launch(s.app.id);
  }
  const all = $derived(Object.values(s.swaps).reduce((a, b) => a + b, 0));
</script>

{#if !s.app}
  <div class="hero"><img src={host.art(64, true)} alt="" /><h2>{t('Which app takes more of you than you meant to give?')}</h2></div>
  {#if host.app && apps?.length}
    <input type="search" bind:value={typed} placeholder={t('Find an app')} aria-label={t('Find an app')} />
    <div class="cards two">{#each shown as a (a.id)}<button class="card" onclick={() => (s.app = a)}><strong>{a.name}</strong></button>{/each}</div>
  {:else if apps}
    <form class="line" onsubmit={(e) => { e.preventDefault(); if (typed.trim()) s.app = { id: '', name: typed.trim() }; }}><input type="text" bind:value={typed} placeholder={t('Its name')} aria-label={t('Its name')} maxlength="40" style="flex:1;width:auto" /><button class="btn">{t('This one')}</button></form>
  {/if}
{:else if asking}
  <p class="eyebrow">{t('Before {app}', { app: s.app.name })}</p>
  {#key i}<div class="card big" lang={tongue()}><Ref at={verses[i][0]} big /><p>{verses[i][1]}</p></div>{/key}
  <div class="bar"><i style="width:{(1 - wait / 20) * 100}%"></i></div>
  <button class="btn wide gap" onclick={stay}>{t('I will stay out')}</button>
  <button class="btn soft wide gap" disabled={wait > 0} onclick={openIt}>{t('Open it for {n} minutes', { n: s.minutes })}</button>
{:else}
  <div class="score"><strong>{s.swaps[today] ?? 0}</strong><span>{t('times today you chose a verse instead')}</span></div>
  {#if s.until > Date.now()}<p class="note">{t('A note will come at {time}.', { time: new Date(s.until).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) })}</p>{/if}
  {#if no}<p class="warn">{t('Notes are not allowed on this device, so no reminder will come. You can allow them in its settings.')}</p>{/if}
  <button class="btn wide" onclick={reach}>{t('I want to open {app}', { app: s.app.name })}</button>
  <label>{t('When I do open it, call me back after')}<select bind:value={s.minutes}>{#each [5, 10, 15, 30] as n}<option value={n}>{t('{n} minutes', { n })}</option>{/each}</select></label>
  <p class="note">{t('{n} swaps so far. Put this page where that app used to be on your home screen.', { n: all })}</p>
  <button class="btn soft wide" onclick={() => (s.app = null)}>{t('Choose another app')}</button>
  <p class="note">{t('This does not block or watch your other apps. It only helps when you come here first.')}</p>
{/if}

<style>
  .big { margin: 10px 0 18px; padding: 26px 20px; }
  .gap { margin-top: 12px; }
  .score { text-align: center; margin: 24px 0; } .score strong { display: block; font: 600 clamp(5rem, 28vw, 8rem)/0.9 var(--reading-font); color: var(--accent); } .score span { color: var(--muted); }
</style>
