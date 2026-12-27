<script lang="ts">
  // Who hires people with a record, and where someone can sleep tonight. Sent
  // in by people, looked at by a person, found by town.
  import { onMount } from 'svelte';
  import { host, t } from '../host';
  import { dial } from '../sober';
  import { sheetPage } from '../sheets.svelte';
  import Ending from '../parts/Ending.svelte';
  import Mine from '../parts/Mine.svelte';
  interface One { id: string; title: string; what: string; area?: string; words?: string; place?: string; tel?: string; who?: string }
  const x = sheetPage('open', 'giveout/opendoors');
  let all = $state<One[] | null>(null), off = $state(false);
  let what = $state<'work' | 'stay'>(host.link === 'stay' ? 'stay' : 'work');
  let find = $state(''), adding = $state(false), yes = $state(false);
  let form = $state({ title: '', area: '', words: '', place: '', tel: '', who: '' });
  onMount(async () => { const r = await host.api('POST', '/sheets/near', { kind: 'open' }).catch(() => null); off = !r?.status; all = r?.data?.all ?? []; });
  const flat = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  const list = $derived((all ?? []).filter((o) => (o.what === 'stay') === (what === 'stay') && (!find.trim() || flat(`${o.title} ${o.area} ${o.words} ${o.who}`).includes(flat(find.trim())))));
  const add = (e: Event) => { e.preventDefault(); const { title, ...rest } = form; void x.make(title, { ...rest, what }, undefined, true); adding = false; };
  const stage = (n: number) => (n === 2 ? t('On the list') : n === 1 ? t('Waiting to be looked at. A person reads every one before it goes on the list.') : t('Taken off the list. Change it and it is looked at again.'));
</script>

{#snippet one(o: { title: string; area?: unknown; words?: unknown; place?: unknown; tel?: unknown; who?: unknown })}
  <article class="card"><h3>{o.title}</h3>{#if o.area}<span class="area">{o.area}</span>{/if}{#if o.words}<p>{o.words}</p>{/if}{#if o.who}<p><b>{t('Who it is for:')}</b> {o.who}</p>{/if}{#if o.place}<p>{o.place}</p>{/if}
    {#if o.tel && dial(String(o.tel)).length > 2}<a class="btn wide" href="tel:{dial(String(o.tel))}">{t('Call {name}', { name: String(o.tel) })}</a>{/if}</article>
{/snippet}

{#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if x.p.id && x.p.sheet}
  {@const s = x.p.sheet}
  {@render one({ title: s.title, ...s.about })}
  {#if s.mine}<p class="state">{stage(s.listed)}</p><Ending sheet={s} end={x.end} back={x.back} note={t('Erase it here when it is no longer true.')} />{:else}<button class="btn soft wide gap" onclick={x.back}>{t('Back to the list')}</button>{/if}
{:else if adding}
  <form onsubmit={add}>
    <h2>{what === 'stay' ? t('A place someone can stay') : t('Someone who hires')}</h2>
    <label>{what === 'stay' ? t('Name of the house or shelter') : t('Name of the business')}<input type="text" bind:value={form.title} maxlength="70" required /></label>
    <label>{t('Town')}<input type="text" bind:value={form.area} maxlength="80" required /></label>
    <label>{t('Phone number')}<input type="tel" bind:value={form.tel} maxlength="24" required /></label>
    <label>{t('Address, if it may be public')}<input type="text" bind:value={form.place} maxlength="160" /></label>
    <label>{t('Who is it for?')}<input type="text" bind:value={form.who} maxlength="160" placeholder={what === 'stay' ? t('Men, women, families, people with a record') : t('Records welcome, no license needed')} /></label>
    <label>{what === 'stay' ? t('What should they know? Rules, cost, how long, whether there is a list') : t('What kind of work is it, and how do they ask?')}<textarea rows="3" bind:value={form.words} maxlength="500"></textarea></label>
    <label class="tick"><input type="checkbox" bind:checked={yes} />{what === 'stay' ? t('I run it or I called them, and they said it may be on this list.') : t('It is my business, or I asked them and they said yes.')}</label>
    <button class="btn wide" disabled={!yes || !form.title.trim() || !form.area.trim() || dial(form.tel).length < 3 || x.p.busy}>{t('Send it in')}</button>
    <button type="button" class="btn soft wide gap" onclick={() => (adding = false)}>{t('Back to the list')}</button>
    <p class="note">{t('A person looks at every one before it goes on the list. Do not put a safe house for people fleeing violence here: its address must stay hidden.')}</p>
  </form>
{:else if !x.p.id}
  <div class="hero"><img src={host.art(what === 'stay' ? 74 : 73, true)} alt="" /><h2>{what === 'stay' ? t('A place to stay') : t('They hire people like us')}</h2><p>{what === 'stay' ? t('Shelters and recovery homes. Call first, every time.') : t('Places where a record is not the end of the talk.')}</p></div>
  <div class="seg" role="group" aria-label={t('What are you looking for?')}><button aria-pressed={what === 'work'} onclick={() => (what = 'work')}>{t('Work')}</button><button aria-pressed={what === 'stay'} onclick={() => (what = 'stay')}>{t('A place to stay')}</button></div>
  <label>{t('Search by town or name')}<input type="search" bind:value={find} /></label>
  {#if off}<p class="note" role="alert">{t('The list needs a connection.')}</p>
  {:else if all && !list.length}<div class="card"><h3>{all.length && find ? t('Nothing found. Try another town.') : t('Nobody is on the list here yet')}</h3><p>{what === 'stay' ? t('Call 211 in the United States and Canada: a person looks for a bed near you, day and night. In other countries, ask the town hall or the nearest church.') : t('Ask at a temp agency, a roofer, a restaurant kitchen, a warehouse and a tire shop. Ask each of them, “Do you hire people with a record?” The ones who say yes belong on this list.')}</p></div>{/if}
  <div class="cards">{#each list.slice(0, 60) as o (o.id)}{@render one(o)}{/each}</div>
  {#if what === 'work'}<button class="btn wide" onclick={() => host.visit('giveout/job')}>{t('Get ready for the interview')}</button>{/if}
  <button class="btn soft wide gap" onclick={() => (adding = true)}>{what === 'stay' ? t('Add a place to stay') : t('Add someone who hires')}</button>
  <Mine list={x.box.mine} pick={(k) => (x.p.id = k)} />
  <p class="note">{t('A person read each of these before it went up, but nobody here has stayed or worked there. If something is wrong, go somewhere else and tell us.')}</p>
{/if}

<style>
  .area { color: var(--accent); font-weight: 600; } .state { color: var(--accent); font-weight: 600; } .gap { margin-top: 10px; } article .btn { margin-top: 8px; }
</style>
