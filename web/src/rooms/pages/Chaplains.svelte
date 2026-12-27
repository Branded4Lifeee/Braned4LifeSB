<script lang="ts">
  // Riders who go to a crash, a hospital or a jail. Each is looked at before
  // anyone can find them, and the nearest come first.
  import { onMount } from 'svelte';
  import { host, t } from '../host';
  import { far, long, spotOf, type Spot, type Stop } from '../road';
  import { sheetPage } from '../sheets.svelte';
  import { dial } from '../sober';
  import Ending from '../parts/Ending.svelte';
  import Mine from '../parts/Mine.svelte';
  import Town from '../parts/Town.svelte';
  const x = sheetPage('chap', 'parish/chaplains');
  interface One { id: string; title: string; area?: string; spot?: string; goes?: string[]; words?: string; tel?: string }
  const GO: [string, () => string][] = [['crash', () => t('Crash')], ['hospital', () => t('Hospital')], ['jail', () => t('Jail or prison')], ['funeral', () => t('Funeral')], ['home', () => t('Someone’s home')]];
  let all = $state<One[] | null>(null), off = $state(false), what = $state('crash'), town = $state<Stop | null>(null), adding = $state(false), yes = $state(false);
  let form = $state({ title: '', words: '', tel: '', vouch: '', goes: [] as string[] }), home = $state<Stop | null>(null);
  onMount(async () => { const r = await host.api('POST', '/sheets/near', { kind: 'chap' }).catch(() => null); off = !r?.status; all = r?.data?.all ?? []; });
  const list = $derived((all ?? []).filter((o) => o.goes?.includes(what)).map((o) => { const p = spotOf(o.spot); return { ...o, km: town && p ? far(town as Spot, p) : 1e6 }; }).sort((a, b) => a.km - b.km).slice(0, 40));
  const said = (g: unknown) => GO.filter(([k]) => ((g as string[]) ?? []).includes(k)).map(([, n]) => n()).join(', ');
  const send = (e: Event) => { e.preventDefault(); void x.make(form.title, { goes: form.goes, words: form.words, tel: form.tel, vouch: form.vouch, area: [home!.name, home!.area].filter(Boolean).join(', '), spot: `${home!.lat},${home!.lon}` }, undefined, true); adding = false; };
</script>

{#snippet one(o: { title: string; area?: unknown; goes?: unknown; words?: unknown; tel?: unknown; km?: number })}
  <article class="card"><h3>{o.title}</h3><span class="area">{o.area}{#if o.km && o.km < 1e5} · {long(o.km)}{/if}</span><p>{said(o.goes)}</p>{#if o.words}<p>{o.words}</p>{/if}{#if o.tel}<a class="btn wide" href="tel:{dial(String(o.tel))}">{t('Call {name}', { name: o.title })}</a>{/if}</article>
{/snippet}

{#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if x.p.id && x.p.sheet}
  {@const s = x.p.sheet}{@render one({ title: s.title, ...s.about })}
  {#if s.mine}<p class="lead good">{s.listed === 2 ? t('On the list') : s.listed === 1 ? t('Waiting to be looked at. A person calls the ones who can vouch for you first.') : t('Taken off the list. Change it and it is looked at again.')}</p><Ending sheet={s} end={x.end} back={x.back} note={t('Erase it here when you cannot go anymore.')} />{:else}<button class="btn soft wide gap" onclick={x.back}>{t('Back to the list')}</button>{/if}
{:else if adding}
  <form onsubmit={send}><h2>{t('Say you will go')}</h2><p>{t('You pick up at two in the morning. You sit, you listen, you pray if they want it. You do not preach at a crash.')}</p>
    <label>{t('Name people know you by')}<input type="text" bind:value={form.title} maxlength="50" required /></label><Town label={t('Town')} town={home} chosen={(y) => (home = y)} />
    <h3>{t('Where do you go?')}</h3>{#each GO as [k, n] (k)}<label class="tick"><input type="checkbox" checked={form.goes.includes(k)} onchange={() => (form.goes = form.goes.includes(k) ? form.goes.filter((y) => y !== k) : [...form.goes, k])} />{n()}</label>{/each}
    <label>{t('Phone number, shown to everyone')}<input type="tel" bind:value={form.tel} maxlength="24" required /></label><label>{t('Your training, your club or church, when you can be reached')}<textarea rows="3" bind:value={form.words} maxlength="400" required></textarea></label>
    <label>{t('A pastor or chaplain who can vouch for you, with their number. Never shown to anyone else')}<textarea rows="2" bind:value={form.vouch} maxlength="200" required></textarea></label>
    <label class="tick"><input type="checkbox" bind:checked={yes} />{t('I am over eighteen, I have been trained for this, and my pastor knows I am doing it.')}</label>
    <button class="btn wide" disabled={!yes || !home || !form.goes.length || dial(form.tel).length < 7 || !form.vouch.trim() || x.p.busy}>{t('Send it in')}</button><button type="button" class="btn soft wide gap" onclick={() => (adding = false)}>{t('Back to the list')}</button></form>
{:else if !x.p.id}
  <div class="hero"><img src={host.art(74, true)} alt="" /><h2>{t('Someone who rides will come')}</h2><p>{t('For a crash, a hospital bed or a jail visit. Call them. They said you could.')}</p></div>
  <p class="warn">{t('If someone is hurt right now, call 911 or your local emergency number first.')}</p>
  <Town label={t('Where is it?')} {town} chosen={(y) => (town = y)} />
  <div class="seg" role="group" aria-label={t('What happened?')}>{#each GO as [k, n] (k)}<button aria-pressed={what === k} onclick={() => (what = k)}>{n()}</button>{/each}</div>
  {#if off}<p class="note" role="alert">{t('The list needs a connection.')}</p>{:else if all && !list.length}<div class="card"><h3>{t('Nobody is on the list here yet')}</h3><p>{t('Call the hospital and ask for the chaplain on duty: almost every hospital has one, day and night. A jail or prison has one too. For the road, call a church near you.')}</p></div>{/if}
  {#each list as o (o.id)}{@render one(o)}{/each}
  <button class="btn soft wide gap" onclick={() => host.visit('riders/riderdown')}>{t('A rider is down')}</button><button class="btn soft wide gap" onclick={() => (adding = true)}>{t('I would go')}</button>
  <Mine list={x.box.mine} pick={(k) => (x.p.id = k)} />
  <p class="note">{t('A person looked at each of these and called someone who knows them. Even so, meet in the open, and bring somebody with you.')}</p>
{/if}

<style>
  .area { color: var(--accent); font-weight: 600; } .good { color: var(--accent); } .gap { margin-top: 10px; } article.card { display: block; margin: 12px 0; } article h3 { margin: 0; font-size: 1.45rem; } article p { margin: 6px 0; } article .btn { margin-top: 8px; }
</style>
