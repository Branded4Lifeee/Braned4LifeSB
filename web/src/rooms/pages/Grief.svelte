<script lang="ts">
  import { daysTo, host, isoDay, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import weeks from '../content/grief.json';
  import Ref from '../parts/Ref.svelte';
  import HelpFirst from '../../lib/moments/HelpFirst.svelte';
  const s = keep<{ who: string; since: string; dates: { what: string; day: string }[]; words: Record<number, string> }>('grief', { who: '', since: '', dates: [], words: {} });
  let who = $state('');
  let since = $state(isoDay());
  let what = $state('');
  let day = $state('');
  let picked = $state<number | null>(null);
  const today = isoDay();
  const week = $derived(s.since ? Math.max(0, Math.min(51, Math.floor(daysTo(s.since, today) / 7))) : 0);
  const i = $derived(picked ?? week);
  /** Days until a date comes round again. */
  const until = (d: string) => { const y = Number(today.slice(0, 4)); const a = daysTo(today, `${y}${d.slice(4)}`); return a >= 0 ? a : daysTo(today, `${y + 1}${d.slice(4)}`); };
  const hard = $derived([...(s.since ? [{ what: t('The day it happened'), day: s.since }] : []), ...s.dates].filter((d) => d.day < today || d.day.slice(4) !== today.slice(4)).map((d) => ({ ...d, left: until(d.day) })).sort((a, b) => a.left - b.left));
  const near = $derived(hard.find((d) => d.left <= 7 && !(d.day === s.since && daysTo(s.since, today) < 300)));
  async function addDate() {
    if (!what.trim() || !day) return;
    s.dates = [...s.dates, { what: what.trim(), day }];
    const at = new Date(`${today}T09:00`);
    at.setDate(at.getDate() + until(day));
    if (+at > Date.now()) void host.remind(`grief-${day}`, +at, t('Today may be heavy'), t('A few gentle words are waiting for you.'));
    what = day = '';
  }
  const ART = [84, 64, 78, 92, 57, 91];
</script>

<HelpFirst country={host.country} />
{#if !s.since}
  <div class="hero"><img src={host.art(84, true)} alt="" /><h2>{t('I am sorry. We can go slowly.')}</h2><p>{t('One short reading a week, for a year. It never asks you to feel better.')}</p></div>
  <label>{t('Who are you missing? (you can leave this empty)')}<input type="text" bind:value={who} maxlength="60" /></label>
  <label>{t('When did it happen? About is fine.')}<input type="date" bind:value={since} max={today} /></label>
  <button class="btn wide" disabled={!since} onclick={() => { s.who = who.trim(); s.since = since; }}>{t('Walk with me')}</button>
{:else}
  {#if near}<div class="card near"><span class="eyebrow">{near.left === 0 ? t('Today') : near.left === 1 ? t('Tomorrow') : t('In {n} days', { n: near.left })}</span><h3>{near.what}</h3><p>{t('This one may be heavy. Plan something small, tell a friend, and let yourself off everything else.')}</p><Ref at="PSA 56:8" /></div>{/if}
  {#key i}<div class="hero"><img src={host.art(ART[i % ART.length], true)} alt="" /><span class="eyebrow">{t('Week {n}', { n: i + 1 })}{s.who ? ` · ${s.who}` : ''}</span><h2 class="w" lang={tongue()}>{weeks[i][1]}</h2></div>
    <div class="card" lang={tongue()}><Ref at={weeks[i][0]} big /></div>
    <label>{s.who ? t('Something you remember about {name}', { name: s.who }) : t('Something you want to remember')}<textarea value={s.words[i] ?? ''} oninput={(e) => (s.words[i] = e.currentTarget.value)}></textarea></label>{/key}
  <div class="line even"><button class="btn soft" disabled={!i} onclick={() => (picked = i - 1)}>{t('Back')}</button><button class="btn soft" disabled={i >= week} onclick={() => (picked = i + 1)}>{t('Next')}</button></div>
  <h2>{t('The hard dates')}</h2>
  <p class="note">{t('Birthdays, anniversaries, the first Christmas. This page will know, and speak more softly that week.')}</p>
  {#each hard as d}<div class="row date"><strong>{d.what}</strong><span>{t('in {n} days', { n: d.left })}</span>{#if d.day !== s.since}<button class="link" onclick={() => (s.dates = s.dates.filter((x) => x.day !== d.day || x.what !== d.what))}>{t('Remove')}</button>{/if}</div>{/each}
  <label>{t('What is it?')}<input type="text" bind:value={what} maxlength="60" /></label>
  <label>{t('Which day?')}<input type="date" bind:value={day} /></label>
  <button class="btn soft wide" disabled={!what.trim() || !day} onclick={addDate}>{t('Remember this date for me')}</button>
{/if}

<style>
  .near { margin: 14px 0; border-color: var(--accent); }
  .w { font-size: clamp(1.4rem, 5.6vw, 2rem) !important; font-weight: 400 !important; line-height: 1.3 !important; }
  .date { padding-inline-end: 0 !important; }
</style>
