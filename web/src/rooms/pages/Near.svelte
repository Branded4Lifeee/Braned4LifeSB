<script lang="ts">
  // Groups and churches near you. The whole list comes to the phone and the
  // phone does the measuring, so nobody learns where the reader is.
  import { onMount } from 'svelte';
  import { host, msg, put, recall, t } from '../host';
  import { sheetPage } from '../sheets.svelte';
  import world from '../content/world.json';
  import type { Church } from '../churches';
  import type { Stop } from '../road';
  import Churches from '../parts/Churches.svelte';
  import Ending from '../parts/Ending.svelte';
  import Mine from '../parts/Mine.svelte';
  interface One { id: string; title: string; what: string; area?: string; spot?: string; when?: string; words?: string; place?: string; site?: string; denom?: string }
  const x = sheetPage('near', 'riders/near');
  let all = $state<One[] | null>(null);
  let kind = $state<'group' | 'church'>('group');
  let find = $state(''), me = $state<{ lat: number; lon: number } | null>(null), lost = $state(false), adding = $state(false), tell = $state(true);
  let reach = $state(''), note = $state('');
  let form = $state({ title: '', area: '', when: '', words: '', place: '', meet: '', spot: '', osm: '', proof: '', site: '', denom: '' });
  let spotted = $state<Stop | null>(null);
  /** Someone speaks for a church that was on the public map. */
  function claim(c: Church) { Object.assign(form, { title: c.name.slice(0, 60), area: [c.town, c.state].filter(Boolean).join(', '), place: [c.street, c.zip].filter(Boolean).join(', '), spot: `${c.lat.toFixed(1)},${c.lon.toFixed(1)}`, osm: c.id, site: c.site, when: c.times.slice(0, 80), denom: c.kind, proof: '' }); yes = false; adding = true; scrollTo(0, 0); }
  function shut() { adding = false; if (form.osm) Object.assign(form, { title: '', area: '', place: '', spot: '', osm: '', site: '', when: '', denom: '', proof: '' }); }
  let boots = $state(false), yes = $state(false);
  /** Opens the church directory with something to do there. */
  function over(key: string, what: unknown) { put(key, what); setTimeout(() => host.visit('riders/findchurch'), 300); }
  onMount(() => {
    // Sent over from the directory: "This is my church", or one that joined.
    const c = recall<Church | null>('near.claim', null), id = recall('near.see', '');
    if (c) { put('near.claim', null); kind = 'church'; claim(c); }
    else if (id) { put('near.see', ''); kind = 'church'; x.p.id = id; }
  });
  onMount(async () => { all = (await host.api('POST', '/sheets/near', {}).catch(() => null))?.data?.all ?? []; });
  const at = (s?: string) => (s ? (s.split(',').map(Number) as [number, number]) : null);
  function far(s?: string) { const p = at(s); if (!p || !me) return Infinity; const r = Math.PI / 180; const h = Math.sin(((p[0] - me.lat) * r) / 2) ** 2 + Math.cos(me.lat * r) * Math.cos(p[0] * r) * Math.sin(((p[1] - me.lon) * r) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); }
  const miles = ['US', 'GB'].includes(host.country ?? 'US');
  const said = (km: number) => (miles ? t('about {n} miles', { n: Math.max(5, Math.round(km / 1.609 / 5) * 5) }) : t('about {n} km', { n: Math.max(10, Math.round(km / 10) * 10) }));
  const flat = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  const list = $derived((all ?? []).filter((o) => o.what !== 'church' && (!find.trim() || flat(`${o.title} ${o.area} ${o.words}`).includes(flat(find.trim())))).map((o) => ({ ...o, km: far(o.spot) })).sort((a, b) => a.km - b.km));
  const X = (lon: number) => lon * 0.78, Y = (lat: number) => -lat;
  const line = (r: number[]) => { let d = ''; for (let i = 0; i < r.length; i += 2) d += `${i ? 'L' : 'M'}${X(r[i]).toFixed(1)} ${Y(r[i + 1])}`; return d + 'Z'; };
  const land = world.land.map(line).join(''), states = world.state.map(line).join('');
  const span = $derived(me ? 14 : 52);
  const mid = $derived(me ? [X(me.lon), Y(me.lat)] : [X(-96), Y(38)]);
  async function here() { const p = await host.here().catch(() => null); lost = !p; me = p ? { lat: Math.round(p.lat * 10) / 10, lon: Math.round(p.lon * 10) / 10 } : null; }
  async function spot() { const p = await host.here().catch(() => null); lost = !p; if (p) form.spot = `${p.lat.toFixed(1)},${p.lon.toFixed(1)}`; }
  const add = (e: Event) => { e.preventDefault(); const { title, ...rest } = form; void x.make(title, { ...rest, what: kind, words: [rest.words, kind === 'church' && boots ? t('Come as you are, boots and all.') : ''].filter(Boolean).join(' ') }, undefined, tell); shut(); };
  const STATE = [msg('Taken off the map. Change it and it is looked at again.'), msg('Waiting to be looked at. A person reads every one before it goes on the map.'), msg('On the map')];
</script>

{#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if x.p.id && x.p.sheet}
  {@const s = x.p.sheet}
  <h2 class="name">{s.title}</h2>
  <p class="lead">{[s.about.area, s.about.when].filter(Boolean).join('. ')}</p>
  {#if s.about.words}<p>{s.about.words}</p>{/if}
  {#if s.about.place}<div class="card"><p class="where">{s.about.place}</p></div>{/if}
  {#if s.about.site}<p><a href={String(s.about.site)} target="_blank" rel="noopener nofollow">{t('Website')}</a></p>{/if}
  {#if s.about.meet && !s.mine}<div class="card"><h3>{t('They said yes. This is where they meet')}</h3><p class="where">{s.about.meet}</p></div>{/if}
  {#if s.mine}
    <p class="state">{t(STATE[s.listed])}</p>
    <h3>{s.lines.length ? t('Who would like to come') : t('Nobody has asked yet')}</h3>
    {#each s.lines as l (l.n)}<article class="card"><strong>{l.name}</strong><p>{l.reach}</p>{#if l.note}<p>{l.note}</p>{/if}
      {#if l.yes}<p class="state">{t('You said yes. They can see where you meet.')}</p>{:else}<div class="line even"><button class="btn" disabled={x.p.busy} onclick={() => x.act(() => x.box.note(x.p.id, l.n, { yes: '1' }))}>{t('Yes, tell them where')}</button><button class="btn soft" disabled={x.p.busy} onclick={() => x.act(() => x.box.wipe(x.p.id, l.n))}>{t('Not now')}</button></div>{/if}</article>{/each}
    {#if s.about.what !== 'church'}<p class="note">{t('Call them before you say yes, and meet a new person the first time somewhere public.')}</p>{/if}
  {:else if x.mine}<p class="state" role="status">{x.mine.yes ? t('See you there.') : t('They have your name. When the leader says yes, this page shows where they meet.')}</p>
  {:else}
    <h3>{s.about.what === 'church' ? t('Tell them you are coming') : t('Ask to come')}</h3>
    <label>{t('Your name')}<input type="text" bind:value={x.who.name} maxlength="40" /></label>
    <label>{t('A number or an email')}<input type="text" bind:value={reach} maxlength="80" /></label>
    <label>{t('A line about you')}<input type="text" bind:value={note} maxlength="200" /></label>
    <label class="tick"><input type="checkbox" bind:checked={tell} />{t('Tell my phone when they answer. This part works when you are signed in and notifications are on.')}</label>
    <button class="btn wide" disabled={!x.who.name.trim() || !reach.trim() || x.p.busy} onclick={() => x.act(() => x.box.sign(x.p.id, s.title, { name: x.who.name, reach, note }, tell))}>{t('Send it to the leader')}</button>
    <p class="note">{t('Only the leader sees this. Go the first time by daylight, and tell someone where you are going.')}</p>
  {/if}
  {#if s.mine}<Ending sheet={s} end={x.end} back={x.back} note={s.about.osm ? t('Once we have said yes to you, erasing this takes your church off the public list too.') : t('Erase it here if you stop meeting.')} />{:else}<button class="btn soft wide top" onclick={x.back}>{t('Back to the map')}</button>{/if}
{:else if adding}
  <form onsubmit={add}>
    <h2>{form.osm ? t('This is my church') : kind === 'church' ? t('Put your church on the map') : t('Put your group on the map')}</h2>
    <label>{t('Name')}<input type="text" bind:value={form.title} maxlength="60" required /></label>
    <label>{kind === 'church' ? t('Town') : t('Which part of town? Not the address')}<input type="text" bind:value={form.area} maxlength="80" required /></label>
    <button type="button" class="btn soft wide" onclick={spot}>{form.spot ? t('On the map, to about ten kilometers') : t('Use where I am now, roughly')}</button>
    {#if lost}<p class="note" role="alert">{t('Your place could not be read. It works without: people find you by the town.')}</p>{/if}
    <label>{t('When do you meet?')}<input type="text" bind:value={form.when} maxlength="80" placeholder={t('Tuesdays at 7')} /></label>
    <label>{t('Who is it for? What is it like?')}<textarea rows="3" bind:value={form.words} maxlength="400"></textarea></label>
    {#if kind === 'church'}<label>{t('Address')}<input type="text" bind:value={form.place} maxlength="160" /></label><label class="tick"><input type="checkbox" bind:checked={boots} />{t('Come as you are, boots and all. Leather, tattoos and work clothes are welcome at our door.')}</label>
      <label>{t('Website')}<input type="url" bind:value={form.site} maxlength="200" placeholder="https://" /></label>
      <label>{t('Your part in this church, and a phone number or email at the church where we can ask')}<input type="text" bind:value={form.proof} maxlength="200" required /></label><p class="note">{t('Only the people who look at it see this line.')}</p>
    {:else}<label>{t('Where you meet. Only people you say yes to see this')}<input type="text" bind:value={form.meet} maxlength="160" /></label>{/if}
    <label class="tick"><input type="checkbox" bind:checked={tell} />{t('Tell my phone when someone asks. This part works when you are signed in and notifications are on.')}</label>
    <label class="tick"><input type="checkbox" bind:checked={yes} />{kind === 'church' ? t('I speak for this church.') : t('I lead this group, and I am an adult.')}</label>
    <button class="btn wide" disabled={!yes || !form.title.trim() || !form.area.trim() || (kind === 'church' && !form.proof.trim()) || x.p.busy}>{t('Send it in')}</button>
    <p class="note">{t('A person looks at every one before it goes on the map.')}</p>
    <button type="button" class="btn soft wide" onclick={shut}>{t('Back to the map')}</button>
  </form>
{:else if !x.p.id}
  <div class="seg" role="group" aria-label={t('What are you looking for?')}><button aria-pressed={kind === 'group'} onclick={() => (kind = 'group')}>{t('Groups')}</button><button aria-pressed={kind === 'church'} onclick={() => (kind = 'church')}>{t('Churches on the way')}</button></div>
  {#if kind === 'church'}
  <button class="btn wide" onclick={() => host.visit('riders/findchurch')}>{t('Open the map and the whole church directory')}</button>
  <Churches bind:place={spotted} mine={claim} joined={all ?? []} see={(id) => { x.p.id = id; scrollTo(0, 0); }} go={(c) => over('road.go', c)} missing={() => over('church.add', true)} />
  {:else}
  <svg class="world" viewBox="{mid[0] - span / 2} {mid[1] - span / 2.6} {span} {span / 1.3}" role="img" aria-label={t('Map')}><path class="land" d={land} stroke-width={span / 420} /><path class="states" d={states} stroke-width={span / 700} />
    {#each list as o (o.id)}{@const p = at(o.spot)}{#if p}<circle cx={X(p[1])} cy={Y(p[0])} r={span / 70} />{/if}{/each}{#if me}<circle class="me" cx={X(me.lon)} cy={Y(me.lat)} r={span / 46} stroke-width={span / 260} />{/if}</svg>
  <button class="btn wide" onclick={here}>{me ? t('Nearest first') : t('Show what is near me')}</button>
  {#if lost}<p class="note" role="alert">{t('Your place could not be read. Search by town instead.')}</p>{/if}
  <label>{t('Search by town or name')}<input type="search" bind:value={find} /></label>
  {#if all && !list.length}<p class="gone">{all.length ? t('Nothing found. Try another town.') : t('No group is on the map yet. Yours could be the first.')}</p>{/if}
  <div class="cards">{#each list.slice(0, 40) as o (o.id)}<button class="card" onclick={() => { x.p.id = o.id; scrollTo(0, 0); }}><strong>{o.title}</strong><span>{[o.area, o.when, o.km < 1e5 ? said(o.km) : ''].filter(Boolean).join(' · ')}</span>{#if o.words}<p>{o.words}</p>{/if}</button>{/each}</div>
  {/if}
  <button class="btn soft wide" onclick={() => (adding = true)}>{kind === 'church' ? t('Put your church on the map') : t('Put your group on the map')}</button>
  {#if kind === 'group'}<button class="btn soft wide top" onclick={() => host.visit('giveout/startgroup')}>{t('Start a group')}</button>{/if}
  <Mine list={x.box.mine} pick={(k) => (x.p.id = k)} />
  {#if kind === 'group'}<p class="note">{t('Your place stays on this phone. The list comes to you, and your phone does the measuring.')}</p>{/if}
{/if}

<style>
  .name { font-size: clamp(1.9rem, 8vw, 2.8rem); } .where { font: 600 1.25rem/1.4 var(--reading-font); } .state { color: var(--accent); font-weight: 600; } .top { margin-top: 10px; } article { margin: 10px 0; }
  .world { display: block; width: 100%; aspect-ratio: 1.3; margin: 4px 0 14px; border-radius: 22px; background: radial-gradient(90% 80% at 50% 40%, #1d1912, #0b0a08); border: 1px solid color-mix(in srgb, var(--accent) 25%, transparent); } .land { fill: #17130d; stroke: #8c7a5c; } .states { fill: none; stroke: #5b4f3c; } circle { fill: var(--accent); } .me { fill: none; stroke: #f6ecd8; }
</style>
