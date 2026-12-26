<script lang="ts">
  // Two small churches far apart: what to pray for, what was answered, sermons to trade.
  import { host, isoDay, t } from '../host';
  import { sheetPage } from '../sheets.svelte';
  import Ending from '../parts/Ending.svelte';
  import Mine from '../parts/Mine.svelte';
  import Ref from '../parts/Ref.svelte';
  import Sent from '../parts/Sent.svelte';
  const x = sheetPage('sister', 'riders/sister');
  let ours = $state(''), theirs = $state(''), what = $state('pray'), text = $state('');
  const WHAT: Record<string, () => string> = { pray: () => t('Pray for us'), thanks: () => t('God answered'), sermon: () => t('Our sermon') };
  const VERSES = ['COL 1:9', 'EPH 6:18', '1TH 5:11', 'ROM 1:12', 'PHP 1:3', '2TH 3:1', 'HEB 10:24', 'JHN 17:21'];
  const week = $derived(VERSES[Math.floor(Date.parse(isoDay()) / 6048e5) % VERSES.length]);
  const make = (e: Event) => { e.preventDefault(); x.who.name ||= ours; void x.make(`${ours} + ${theirs}`, {}); };
  const day = (n: unknown) => new Date(Number(n)).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
</script>

{#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if x.p.id && x.p.sheet}
  {@const s = x.p.sheet}
  <h2 class="name">{s.title}</h2>
  <Sent {x} label={t('Send it to the other church')} />
  <h3 class="top">{t('Read this for them on Sunday')}</h3><Ref at={week} big />
  <form onsubmit={(e) => { e.preventDefault(); void x.act(async () => { await x.box.write(x.p.id, s.title, { name: x.who.name, what, text }); text = ''; }); }}>
    <div class="seg" role="group" aria-label={t('What is it?')}>{#each Object.entries(WHAT) as [k, w] (k)}<button type="button" aria-pressed={what === k} onclick={() => (what = k)}>{w()}</button>{/each}</div>
    <label>{what === 'sermon' ? t('Its title, the passage, and a link to hear or read it') : t('Say it in a few lines')}<textarea rows="3" bind:value={text} maxlength="400"></textarea></label>
    <label>{t('Your church, or your name')}<input type="text" bind:value={x.who.name} maxlength="60" /></label>
    <button class="btn wide" disabled={x.p.busy || !text.trim() || !x.who.name.trim()}>{t('Put it up')}</button>
  </form>
  {#each [...s.lines].reverse() as l (l.n)}<article class="card" class:good={l.what === 'thanks'}><span class="kind">{WHAT[String(l.what)]?.()}</span><p>{l.text}</p><span class="note">{l.name}, {day(l.at)}{#if l.me || s.mine}<button onclick={() => x.act(() => x.box.wipe(x.p.id, l.n))}>{t('Take it out')}</button>{/if}</span></article>{/each}
  <Ending sheet={s} end={x.end} back={x.back} note={t('Everyone with the link can read it, so leave out names and illnesses unless the person said yes.')} />
{:else if !x.p.id}
  <div class="hero"><img src={host.art(91, true)} alt="" /><h2>{t('Two small churches, one list')}</h2><p>{t('Pray for each other by name every Sunday. Trade a sermon when your pastor needs a week off.')}</p></div>
  <Mine list={x.box.mine} pick={(k) => (x.p.id = k)} />
  <form onsubmit={make}>
    <label>{t('Our church')}<input type="text" bind:value={ours} maxlength="34" required /></label>
    <label>{t('Their church')}<input type="text" bind:value={theirs} maxlength="34" required /></label>
    <button class="btn wide" disabled={x.p.busy || !ours.trim() || !theirs.trim()}>{t('Start it')}</button>
  </form>
  <p class="lead top">{t('No sister church yet? Ask a missionary you support, a pastor who moved away, or a church in the town your people came from.')}</p>
{/if}

<style>
  .name { font-size: clamp(1.8rem, 7vw, 2.6rem); } .top { margin-top: 26px; } article { margin: 12px 0; } article p { font: 1.15rem/1.55 var(--reading-font); white-space: pre-line; } .kind { color: var(--muted); font-weight: 600; font-size: 0.92rem; } .good { border-color: var(--accent); } .good .kind { color: var(--accent); } .note button { min-height: 44px; margin-left: 12px; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-decoration: underline; cursor: pointer; }
</style>
