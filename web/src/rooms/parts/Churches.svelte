<script lang="ts">
  // Churches nearby, from OpenStreetMap. Nobody here asked to be listed, and
  // the page says so. The phone asks for whole squares of the map and measures
  // by itself (../churches.ts).
  import { onMount } from 'svelte';
  import { host, t } from '../host';
  import { far, inMiles, long, mapAt, spotOf, type Stop } from '../road';
  import { ANY, around, counted, fitting, forget, KINDS, LANGS, townOf, type Church, type Wish } from '../churches';
  import Town from './Town.svelte';
  interface Joined { id: string; title: string; what: string; area?: string; spot?: string; when?: string; words?: string; denom?: string; site?: string }
  let { place = $bindable(), mine, joined, see: visit }: { place: Stop | null; mine: (c: Church) => void; /** Those on the map by their own wish. */ joined: Joined[]; see: (id: string) => void } = $props();
  const miles = inMiles();
  const REACH = miles ? [5, 10, 25, 50] : [10, 20, 40, 80];
  let reach = $state(REACH[1]), wish = $state<Wish>({ ...ANY });
  let all = $state.raw<Church[] | null>(null), bad = $state(false), busy = $state(false);
  let most = $state(20), open = $state(''), off = $state(''), said = $state(''), wrong = $state(''), sending = $state(false), admin = $state(false);
  onMount(async () => { admin = (await host.api('GET', '/way/churches/may').catch(() => null))?.data?.admin === true; });
  let turn = 0;
  async function load(p: Stop, km: number) {
    const now = ++turn;
    busy = true; bad = false;
    try { const got = await around(p, km); if (now === turn) all = got; } catch { if (now === turn) { bad = true; all = null; } }
    if (now === turn) busy = false;
  }
  const km = $derived(miles ? reach * 1.609344 : reach);
  $effect(() => { if (place) void load(place, km); else { turn++; all = null; busy = false; } });
  $effect(() => { void [wish.text, wish.kind, wish.town, wish.lang, wish.reach, wish.times, wish.step, place, reach]; most = 20; });
  const shown = $derived(all ? fitting(all, wish) : []);
  const kinds = $derived(all ? counted(fitting(all, wish, 'kind'), (c) => c.kind) : []);
  const towns = $derived(all ? counted(fitting(all, wish, 'town'), townOf).filter(([n]) => n) : []);
  // A church that joined gave its place only to about ten kilometers, so it may lie a little over the line.
  const ours = $derived(joined.filter((o) => o.what === 'church').map((o) => { const s = spotOf(o.spot); return { ...o, km: place && s ? far(place, s) : 0, placed: !!s }; })
    .filter((o) => (!place || (o.placed && o.km <= km + 10)) && (wish.kind === '*' || (o.denom ?? '') === wish.kind) && (!wish.town || o.area === wish.town) && (!wish.text.trim() || `${o.title} ${o.area} ${o.words}`.toLowerCase().includes(wish.text.trim().toLowerCase())) && !wish.lang && !wish.reach && !wish.step && (!wish.times || o.when)).sort((a, b) => a.km - b.km));
  const plain = $derived(JSON.stringify(wish) === JSON.stringify(ANY));
  const address = (c: Church) => [c.street, [townOf(c), c.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const dial = (s: string) => s.replace(/[^+\d]/g, '');
  function see(c: Church) { open = open === c.id ? '' : c.id; off = ''; wrong = ''; }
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
  const dots = $derived(place ? shown.slice(0, 600).map((c) => ({ id: c.id, x: ((c.lon - place!.lon) * 111.3 * Math.cos((place!.lat * Math.PI) / 180)) / km, y: (-(c.lat - place!.lat) * 110.6) / km })) : []);
</script>

{#snippet own()}{#if ours.length}<h3>{t('Churches that joined')}</h3><div class="cards">{#each ours.slice(0, 40) as o (o.id)}<button class="card on" onclick={() => visit(o.id)}><strong>{o.title}</strong><span>{[o.denom ? t(KINDS[o.denom] ?? '') : '', o.area, o.when].filter(Boolean).join(' · ')}</span>{#if o.words}<p>{o.words}</p>{/if}</button>{/each}</div>{#if place && shown.length}<h3>{t('From the public map')}</h3>{/if}{/if}{/snippet}
<section aria-labelledby="nearby">
  <h2 id="nearby" class="name small">{t('Churches nearby')}</h2>
  <p class="note">{t('From a public map of the United States. These churches have not joined Branded 4 Life, and nobody here has checked them. Call before you go.')}</p>
  <Town label={t('City or place')} town={place} chosen={(s) => { place = s; wish.town = ''; }} />
  {#if place}
    <div class="lab" id="reach">{t('How far')}</div>
    <div class="seg" role="group" aria-labelledby="reach">{#each REACH as n (n)}<button aria-pressed={reach === n} onclick={() => (reach = n)}>{miles ? t('{n} miles', { n }) : t('{n} km', { n })}</button>{/each}</div>
    <div class="two">
      <label>{t('Denomination')}<select bind:value={wish.kind}><option value="*">{t('Any')}</option>{#if wish.kind !== '*' && !kinds.some(([k]) => k === wish.kind)}<option value={wish.kind}>{t(KINDS[wish.kind])} (0)</option>{/if}{#each kinds as [k, n] (k)}<option value={k}>{t(KINDS[k])} ({n})</option>{/each}</select></label>
      <label>{t('Town')}<select bind:value={wish.town}><option value="">{t('All within reach')}</option>{#if wish.town && !towns.some(([k]) => k === wish.town)}<option value={wish.town}>{wish.town} (0)</option>{/if}{#each towns as [k, n] (k)}<option value={k}>{k} ({n})</option>{/each}</select></label>
      <label>{t('Language')}<select bind:value={wish.lang}><option value="">{t('Any')}</option>{#each Object.entries(LANGS) as [k, n] (k)}<option value={k}>{t(n)}</option>{/each}</select></label>
      <label>{t('Name or street')}<input type="search" bind:value={wish.text} /></label>
    </div>
    <label class="tick"><input type="checkbox" bind:checked={wish.reach} />{t('Has a phone number or a website')}</label>
    <label class="tick"><input type="checkbox" bind:checked={wish.times} />{t('Service times are known')}</label>
    <label class="tick"><input type="checkbox" bind:checked={wish.step} />{t('A wheelchair can get in')}</label>
    {#if !plain}<button class="btn soft" onclick={() => (wish = { ...ANY })}>{t('Clear the filters')}</button>{/if}
    <p class="count" role="status">{busy ? t('One moment…') : all ? (shown.length === 1 ? t('1 church') : t('{n} churches', { n: shown.length.toLocaleString() })) : ''}</p>
    {#if said}<p class="done" role="status">{said}</p>{/if}
    {#if bad}<p class="warn" role="alert">{t('That did not work. Check the connection and try again.')}</p><button class="btn soft wide" onclick={() => load(place!, km)}>{t('Try again')}</button>{/if}
    {#if all && !shown.length && !busy}<p class="gone">{plain ? t('No church is known here. Try a longer way, or another town. Only the United States is in the list so far.') : t('Nothing fits all of that. Take a filter away, or look further.')}</p>{/if}
    {@render own()}
    {#if shown.length}
      <svg class="field" viewBox="-1.06 -1.06 2.12 2.12" role="img" aria-label={t('Where they lie around you, north at the top')}><circle class="ring" r="1" /><circle class="ring" r="0.5" />{#each dots as d (d.id)}<circle class="dot" class:on={open === d.id} cx={d.x} cy={d.y} r={open === d.id ? 0.04 : 0.014} />{/each}<circle class="me" r="0.03" /></svg>
      <ul>{#each shown.slice(0, most) as c (c.id)}<li class="card">
        <button class="row" aria-expanded={open === c.id} onclick={() => see(c)}><strong>{c.name}</strong><span>{[c.kind ? t(KINDS[c.kind]) : '', townOf(c), long(c.km)].filter(Boolean).join(' · ')}</span></button>
        {#if open === c.id}
          <p>{address(c)}</p>
          {#if c.times}<p>{t('Times, as the map has them: {times}', { times: c.times })}</p>{/if}
          <div class="line even">{#if c.phone}<a class="btn" href="tel:{dial(c.phone)}">{t('Call')}</a>{/if}<a class="btn" class:soft={!!c.phone} href={host.app || /Android|iPhone|iPad/.test(navigator.userAgent) ? mapAt(c, c.name) : `https://www.openstreetmap.org/?mlat=${c.lat}&mlon=${c.lon}#map=17/${c.lat}/${c.lon}`} target="_blank" rel="noopener">{t('Directions')}</a>{#if c.site}<a class="btn soft" href={c.site} target="_blank" rel="noopener nofollow">{t('Website')}</a>{/if}</div>
          {#if off === c.id}
            {#if wrong}<p class="warn" role="alert">{wrong}</p>{/if}
            <div class="line even"><button class="btn" disabled={sending} onclick={() => remove(c)}>{t('Yes, take it off')}</button><button class="btn soft" onclick={() => (off = '')}>{t('Keep it')}</button></div>
          {:else}<div class="line even"><button class="btn soft" onclick={() => mine(c)}>{t('This is my church')}</button>{#if admin}<button class="btn soft" onclick={() => { off = c.id; wrong = ''; }}>{t('Remove it')}</button>{/if}</div>{/if}
        {/if}
      </li>{/each}</ul>
      {#if shown.length > most}<button class="btn soft wide" onclick={() => (most += 40)}>{t('Show more')}</button>{/if}
    {/if}
  {:else}{@render own()}{/if}
  <details><summary>{t('Help with this list')}</summary><p>{t('Is something wrong with a church here, or should yours come off the list? Write to us, with the name and town of the church.')}</p><p><a href="mailto:help@branded4life.net">help@branded4life.net</a></p></details>
  <p class="note">{t('The map tells the kind of church for some; for others it is read from the name, and can be wrong.')} {t('We learn which part of the country you look at, about seventy miles across, and not where you are.')}</p>
  <p class="note"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>. {t('Open data under the Open Database License.')}</p>
</section>

<style>
  details { margin: var(--space-4) 0; } summary { min-height: 44px; display: flex; align-items: center; color: var(--accent); font-weight: 600; cursor: pointer; }
  .small { font-size: clamp(1.6rem, 6.5vw, 2.2rem); margin-top: var(--space-5); } .lab { font-size: 0.92rem; color: var(--muted); } .two { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 0 12px; } .two select, .two input { min-width: 0; }
  .count { font: 600 1.3rem var(--reading-font); margin: var(--space-4) 0 var(--space-2); min-height: 1.4em; } .done { color: var(--accent); font-weight: 600; }
  .field { display: block; width: 100%; max-width: 420px; margin: 0 auto 14px; border-radius: 50%; background: radial-gradient(#1d1912, #0b0a08); } .ring { fill: none; stroke: #5b4f3c; stroke-width: 0.006; } .dot { fill: var(--accent); opacity: 0.8; } .dot.on { opacity: 1; stroke: #f6ecd8; stroke-width: 0.012; } .me { fill: #f6ecd8; }
  ul { list-style: none; margin: 0 0 14px; padding: 0; display: grid; gap: 12px; } .row { display: grid; gap: 4px; width: 100%; min-height: 48px; padding: 0; border: 0; background: none; color: var(--text); font: inherit; text-align: start; cursor: pointer; } .row strong { font: 600 1.16rem/1.25 var(--reading-font); overflow-wrap: anywhere; } .row span { color: var(--muted); font-size: 0.93rem; }
</style>
