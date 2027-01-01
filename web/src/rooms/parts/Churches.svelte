<script lang="ts">
  // The churches of two public lists: by name, around a place, or a whole
  // state from A to Z or by denomination. Nobody here asked to be listed, and
  // the page says so. The phone asks for whole squares of the map and measures
  // by itself (../churches.ts).
  import { onMount } from 'svelte';
  import { host, t } from '../host';
  import { far, inMiles, long, mapAt, spotOf, type Stop } from '../road';
  import { ANY, around, byName, counted, fitting, forget, inState, KINDS, LANGS, letter, named, STATES, townOf, whole, type Church, type Wish } from '../churches';
  import Town from './Town.svelte';
  interface Joined { id: string; title: string; what: string; area?: string; spot?: string; when?: string; words?: string; denom?: string; site?: string }
  let { place = $bindable(), mine, joined, see: visit, go, add, show, missing }: { place: Stop | null; mine: (c: Church) => void; /** Those on the map by their own wish. */ joined: Joined[]; see: (id: string) => void; /** What the directory can do with one, and the page for groups cannot. */ go?: (c: Church) => void; add?: (c: Church) => void; show?: (c: Church) => void; missing: () => void } = $props();
  const miles = inMiles();
  const REACH = miles ? [5, 10, 25, 50] : [10, 20, 40, 80];
  let reach = $state(REACH[1]), wish = $state<Wish>({ ...ANY });
  let all = $state.raw<Church[] | null>(null), bad = $state(false), busy = $state(false);
  let most = $state(20), open = $state(''), off = $state(''), said = $state(''), wrong = $state(''), sending = $state(false), admin = $state(false);
  onMount(async () => { admin = (await host.api('GET', '/way/churches/may').catch(() => null))?.data?.admin === true; });
  // By name, anywhere.
  let text = $state(''), only = $state(''), hits = $state.raw<{ list: Church[]; all: number; many: boolean } | null>(null), seeking = $state(false), lost = $state(false);
  let wait: ReturnType<typeof setTimeout> | undefined, asked = 0;
  function seek() {
    clearTimeout(wait);
    const now = ++asked, q = text.trim();
    lost = false;
    if (q.length < 2) { hits = null; seeking = false; return; }
    seeking = true;
    wait = setTimeout(async () => {
      try { const got = await named(q, only, place); if (now === asked) hits = got; } catch { if (now === asked) { lost = true; hits = null; } }
      if (now === asked) seeking = false;
    }, 350);
  }
  // Around a place, or a whole state.
  let by = $state<'place' | 'state'>('place'), area = $state(''), order = $state<'near' | 'name' | 'kind'>('near'), at = $state('');
  let turn = 0;
  async function load(p: Stop | null, km: number, st: string) {
    const now = ++turn;
    busy = true; bad = false;
    try { const got = p ? await around(p, km) : await inState(st); if (now === turn) all = got; } catch { if (now === turn) { bad = true; all = null; } }
    if (now === turn) busy = false;
  }
  const again = () => { if (by === 'place' && place) void load(place, km, ''); else if (by === 'state' && area) void load(null, 0, area); else { turn++; all = null; busy = false; } };
  const km = $derived(miles ? reach * 1.609344 : reach);
  $effect(() => { void [by, place, km, area]; again(); });
  $effect(() => { void [wish.text, wish.kind, wish.town, wish.lang, wish.reach, wish.times, wish.step, place, reach, by, area, order, at]; most = 20; });
  $effect(() => { void [by, area, place, wish.kind, order]; at = ''; });
  const fit = $derived(all ? fitting(all, wish) : []);
  const sorted = $derived(by === 'state' || order === 'near' ? fit : byName(fit));
  const spelled = $derived(by === 'state' || order !== 'near');
  /** Denominations to choose from, before any list. */
  const sheaf = $derived(order === 'kind' && wish.kind === '*');
  const letters = $derived(spelled && !sheaf && sorted.length > 40 ? [...new Set(sorted.map(letter))].sort() : []);
  const shown = $derived(at ? sorted.filter((c) => letter(c) === at) : sorted);
  const kinds = $derived(all ? counted(fitting(all, wish, 'kind'), (c) => c.kind) : []);
  const towns = $derived(all ? counted(fitting(all, wish, 'town'), townOf).filter(([n]) => n) : []);
  // A church that joined gave its place only to about ten kilometers, so it may lie a little over the line.
  const ours = $derived(joined.filter((o) => o.what === 'church' && (by === 'place' || (!!area && !!o.area?.endsWith(area)))).map((o) => { const s = spotOf(o.spot); return { ...o, km: place && s ? far(place, s) : 0, placed: !!s }; })
    .filter((o) => (!place || (o.placed && o.km <= km + 10)) && (wish.kind === '*' || (o.denom ?? '') === wish.kind) && (!wish.town || o.area === wish.town) && (!wish.text.trim() || `${o.title} ${o.area} ${o.words}`.toLowerCase().includes(wish.text.trim().toLowerCase())) && !wish.lang && !wish.reach && !wish.step && (!wish.times || o.when)).sort((a, b) => a.km - b.km));
  const here = $derived(by === 'place' ? !!place : !!area);
  const plain = $derived(JSON.stringify(wish) === JSON.stringify(ANY));
  const address = (c: Church) => [c.street, [townOf(c), c.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const dial = (s: string) => s.replace(/[^+\d]/g, '');
  let full = $state.raw<Church | null>(null);
  async function see(c: Church) {
    open = open === c.id ? '' : c.id; off = ''; wrong = ''; full = null;
    // What is found by name comes without its street and phone.
    if (open && hits) { const got = await whole(c).catch(() => c); if (open === got.id) full = got; }
  }
  async function remove(c: Church) {
    sending = true; wrong = '';
    const r = await host.api('POST', '/way/churches/off', { id: c.id, tile: c.tile }).catch(() => null);
    sending = false;
    if (r?.status !== 200) { wrong = r?.data?.error ? t(r.data.error) : t('That did not work. Check the connection and try again.'); return; }
    said = t('{name} is off the list.', { name: c.name });
    all = all?.filter((x) => x.id !== c.id) ?? null; forget(c.tile);
    open = ''; off = '';
  }
  // A plain picture of what lies where: north is up, the ring is how far was asked for.
  const dots = $derived(!show && by === 'place' && place && !spelled ? shown.slice(0, 600).map((c) => ({ id: c.id, x: ((c.lon - place!.lon) * 111.3 * Math.cos((place!.lat * Math.PI) / 180)) / km, y: (-(c.lat - place!.lat) * 110.6) / km })) : []);
</script>

{#snippet own()}{#if ours.length}<h3>{t('Churches that joined')}</h3><div class="cards">{#each ours.slice(0, 40) as o (o.id)}<button class="card on" onclick={() => visit(o.id)}><strong>{o.title}</strong><span>{[o.denom ? t(KINDS[o.denom] ?? '') : '', o.area, o.when].filter(Boolean).join(' · ')}</span>{#if o.words}<p>{o.words}</p>{/if}</button>{/each}</div>{#if fit.length}<h3>{t('From the public lists')}</h3>{/if}{/if}{/snippet}
{#snippet card(c: Church)}{@const d = full?.id === c.id ? full : c}<li class="card">
  <button class="row" aria-expanded={open === c.id} onclick={() => see(c)}><strong>{c.name}</strong><span>{[c.kind ? t(KINDS[c.kind]) : '', townOf(c), c.km < 1e5 ? long(c.km) : ''].filter(Boolean).join(' · ')}</span></button>
  {#if open === c.id}
    <p>{address(d)}</p>
    {#if d.times}<p>{t('Times, as the map has them: {times}', { times: d.times })}</p>{/if}
    {#if go}<button class="btn wide" onclick={() => go(d)}>{t('Take me there')}</button>{/if}
    <div class="line even">{#if !go}<a class="btn" href={host.app || /Android|iPhone|iPad/.test(navigator.userAgent) ? mapAt(d, d.name) : `https://www.openstreetmap.org/?mlat=${d.lat}&mlon=${d.lon}#map=17/${d.lat}/${d.lon}`} target="_blank" rel="noopener">{t('Directions')}</a>{/if}{#if d.phone}<a class="btn soft" href="tel:{dial(d.phone)}">{t('Call')}</a>{/if}{#if d.site}<a class="btn soft" href={d.site} target="_blank" rel="noopener nofollow">{t('Website')}</a>{/if}</div>
    {#if show || add}<div class="line even">{#if show}<button class="btn soft" onclick={() => show(d)}>{t('Show it on the map')}</button>{/if}{#if add}<button class="btn soft" onclick={() => { add(d); said = t('{name} is on your road.', { name: d.name }); }}>{t('Put it on my road')}</button>{/if}</div>{#if said}<p class="done" role="status">{said}</p>{/if}{/if}
    {#if off === c.id}
      {#if wrong}<p class="warn" role="alert">{wrong}</p>{/if}
      <div class="line even"><button class="btn" disabled={sending} onclick={() => remove(d)}>{t('Yes, take it off')}</button><button class="btn soft" onclick={() => (off = '')}>{t('Keep it')}</button></div>
    {:else}<div class="line even"><button class="btn soft" onclick={() => mine(d)}>{t('This is my church')}</button>{#if admin}<button class="btn soft" onclick={() => { off = c.id; wrong = ''; }}>{t('Remove it')}</button>{/if}</div>{/if}
  {/if}
</li>{/snippet}
<section aria-label={t('Churches')}>
  <div class="find"><label>{t('Search by name')}<input type="search" bind:value={text} oninput={seek} placeholder={t('Name of the church, and its town')} autocomplete="off" /></label>
    {#if text.trim()}<label>{t('State')}<select bind:value={only} onchange={seek}><option value="">{t('All states')}</option>{#each Object.entries(STATES) as [k, n] (k)}<option value={k}>{n}</option>{/each}</select></label>{/if}</div>
  {#if text.trim().length > 1}
    <p class="count" role="status">{seeking ? t('One moment…') : hits?.many ? t('Very many churches are called that. Pick a state, or add the town.') : hits ? (hits.all === 1 ? t('1 church') : t('{n} churches', { n: hits.all.toLocaleString() })) : ''}</p>
    {#if lost}<p class="warn" role="alert">{t('That did not work. Check the connection and try again.')}</p>{/if}
    {#if hits?.list.length}<ul>{#each hits.list as c (c.id)}{@render card(c)}{/each}</ul>{#if hits.all > hits.list.length}<p class="note">{t('These are the first. Add the town or pick a state to see others.')}</p>{/if}
    {:else if hits && !hits.many && !seeking}<p class="gone">{t('No church of that name is in the list. Try fewer words, or send it in below.')}</p>{/if}
    <button class="btn soft wide" onclick={() => { text = ''; hits = null; open = ''; }}>{t('Back to the whole list')}</button>
  {:else}
  <div class="seg" role="group" aria-label={t('Which churches?')}><button aria-pressed={by === 'place'} onclick={() => (by = 'place')}>{t('Near a place')}</button><button aria-pressed={by === 'state'} onclick={() => { by = 'state'; if (order === 'near') order = 'name'; wish.town = ''; }}>{t('A whole state')}</button></div>
  {#if by === 'place'}<Town label={t('City or place')} town={place} chosen={(s) => { place = s; wish.town = ''; }} />
  {:else}<label>{t('State')}<select bind:value={area}><option value="">{t('Pick a state')}</option>{#each Object.entries(STATES) as [k, n] (k)}<option value={k}>{n}</option>{/each}</select></label>{/if}
  {#if here}
    {#if by === 'place'}<div class="lab" id="reach">{t('How far')}</div>
    <div class="seg" role="group" aria-labelledby="reach">{#each REACH as n (n)}<button aria-pressed={reach === n} onclick={() => (reach = n)}>{miles ? t('{n} miles', { n }) : t('{n} km', { n })}</button>{/each}</div>{/if}
    <div class="lab" id="order">{t('In what order')}</div>
    <div class="seg" role="group" aria-labelledby="order">{#if by === 'place'}<button aria-pressed={order === 'near'} onclick={() => (order = 'near')}>{t('Nearest first')}</button>{/if}<button aria-pressed={order === 'name'} onclick={() => (order = 'name')}>{t('A to Z')}</button><button aria-pressed={order === 'kind'} onclick={() => { order = 'kind'; wish.kind = '*'; }}>{t('By denomination')}</button></div>
    <details class="more"><summary>{t('More filters')}{plain ? '' : ` (${t('on')})`}</summary><div class="two">
      <label>{t('Denomination')}<select bind:value={wish.kind}><option value="*">{t('Any')}</option>{#if wish.kind !== '*' && !kinds.some(([k]) => k === wish.kind)}<option value={wish.kind}>{t(KINDS[wish.kind])} (0)</option>{/if}{#each kinds as [k, n] (k)}<option value={k}>{t(KINDS[k])} ({n})</option>{/each}</select></label>
      <label>{t('Town')}<select bind:value={wish.town}><option value="">{t('All within reach')}</option>{#if wish.town && !towns.some(([k]) => k === wish.town)}<option value={wish.town}>{wish.town} (0)</option>{/if}{#each towns as [k, n] (k)}<option value={k}>{k} ({n})</option>{/each}</select></label>
      <label>{t('Language')}<select bind:value={wish.lang}><option value="">{t('Any')}</option>{#each Object.entries(LANGS) as [k, n] (k)}<option value={k}>{t(n)}</option>{/each}</select></label>
    </div>
    <label class="tick"><input type="checkbox" bind:checked={wish.reach} />{t('Has a phone number or a website')}</label>
    <label class="tick"><input type="checkbox" bind:checked={wish.times} />{t('Service times are known')}</label>
    <label class="tick"><input type="checkbox" bind:checked={wish.step} />{t('A wheelchair can get in')}</label></details>
    {#if !plain}<button class="btn soft" onclick={() => (wish = { ...ANY })}>{t('Clear the filters')}</button>{/if}
    <p class="count" role="status">{busy ? t('One moment…') : all ? (fit.length === 1 ? t('1 church') : t('{n} churches', { n: fit.length.toLocaleString() })) : ''}</p>
    {#if bad}<p class="warn" role="alert">{t('That did not work. Check the connection and try again.')}</p><button class="btn soft wide" onclick={again}>{t('Try again')}</button>{/if}
    {#if all && !fit.length && !busy}<p class="gone">{plain ? t('No church is known here. Try a longer way, or another town. Only the United States is in the list so far.') : t('Nothing fits all of that. Take a filter away, or look further.')}</p>{/if}
    {@render own()}
    {#if fit.length && sheaf}
      <div class="cards kinds">{#each [...kinds].sort((a, b) => t(KINDS[a[0]]).localeCompare(t(KINDS[b[0]]))) as [k, n] (k)}<button class="card" onclick={() => (wish.kind = k)}><strong>{t(KINDS[k])}</strong><span>{n.toLocaleString()}</span></button>{/each}</div>
    {:else if fit.length}
      {#if order === 'kind'}<h3 class="head">{t(KINDS[wish.kind])}</h3><button class="btn soft" onclick={() => (wish.kind = '*')}>{t('All denominations')}</button>{/if}
      {#if dots.length}<svg class="field" viewBox="-1.06 -1.06 2.12 2.12" role="img" aria-label={t('Where they lie around you, north at the top')}><circle class="ring" r="1" /><circle class="ring" r="0.5" />{#each dots as d (d.id)}<circle class="dot" class:on={open === d.id} cx={d.x} cy={d.y} r={open === d.id ? 0.04 : 0.014} />{/each}<circle class="me" r="0.03" /></svg>{/if}
      {#if letters.length}<div class="abc" role="group" aria-label={t('First letter')}><button aria-pressed={!at} onclick={() => (at = '')}>{t('All')}</button>{#each letters as l (l)}<button aria-pressed={at === l} onclick={() => (at = l)}>{l}</button>{/each}</div>{/if}
      <ul>{#each shown.slice(0, most) as c, i (c.id)}{#if spelled && !at && letter(c) !== (i ? letter(shown[i - 1]) : '')}<li class="letter" aria-hidden="true">{letter(c)}</li>{/if}{@render card(c)}{/each}</ul>
      {#if shown.length > most}<button class="btn soft wide" onclick={() => (most += 40)}>{t('Show more')}</button>{/if}
    {/if}
  {:else}{@render own()}{/if}
  {/if}
  <button class="btn soft wide top" onclick={missing}>{t('Add a missing church')}</button>
  <details><summary>{t('Help with this list')}</summary><p>{t('Is something wrong with a church here, or should yours come off the list? Write to us, with the name and town of the church.')}</p><p><a href="mailto:help@branded4life.net">help@branded4life.net</a></p></details>
  <p class="note">{t('From public lists of the United States. These churches have not joined Branded 4 Life, and nobody here has checked them. Call before you go.')} {t('For many the kind of church is read from the name, and can be wrong.')} {t('We learn which part of the country you look at, about seventy miles across, and not where you are.')}</p>
  <p class="note"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>, <a href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noopener">Overture Maps Foundation</a>. {t('Open data under the Open Database License.')}</p>
</section>

<style>
  details { margin: var(--space-4) 0; } summary { min-height: 44px; display: flex; align-items: center; color: var(--accent); font-weight: 600; cursor: pointer; }
  .top { margin-top: var(--space-4); } .kinds { grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); } .head { font-size: 1.6rem; }
  .abc { display: flex; flex-wrap: wrap; gap: 6px; margin: var(--space-3) 0; } .abc button { min-width: 44px; height: 44px; padding: 0 10px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); color: var(--text); font: 600 1rem var(--ui-font); cursor: pointer; } .abc button[aria-pressed='true'] { background: var(--accent); border-color: var(--accent); color: var(--base); } .letter { font: 600 1.9rem/1 var(--reading-font); color: var(--accent); margin-top: 10px; }
  .lab { font-size: 0.92rem; color: var(--muted); } .two { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 0 12px; } .two select, .two input { min-width: 0; }
  .count { font: 600 1.3rem var(--reading-font); margin: var(--space-4) 0 var(--space-2); min-height: 1.4em; } .done { color: var(--accent); font-weight: 600; }
  .field { display: block; width: 100%; max-width: 420px; margin: 0 auto 14px; border-radius: 50%; background: radial-gradient(#1d1912, #0b0a08); } .ring { fill: none; stroke: #5b4f3c; stroke-width: 0.006; } .dot { fill: var(--accent); opacity: 0.8; } .dot.on { opacity: 1; stroke: #f6ecd8; stroke-width: 0.012; } .me { fill: #f6ecd8; }
  ul { list-style: none; margin: 0 0 14px; padding: 0; display: grid; gap: 12px; } .row { display: grid; gap: 4px; width: 100%; min-height: 48px; padding: 0; border: 0; background: none; color: var(--text); font: inherit; text-align: start; cursor: pointer; } .row strong { font: 600 1.16rem/1.25 var(--reading-font); overflow-wrap: anywhere; } .row span { color: var(--muted); font-size: 0.93rem; }
</style>
