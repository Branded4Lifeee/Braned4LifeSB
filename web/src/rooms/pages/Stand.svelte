<script lang="ts">
  // Choose a place, then scroll through everything that happened there.
  import { host, t, tongue } from '../host';
  import data from '../content/events.json';
  import { inTongue } from '../words';
  import { around, project, year } from '../map';
  import Map from '../parts/Map.svelte';
  import Ref from '../parts/Ref.svelte';
  type Ev = (typeof data.events)[number];
  // A place's name is what finds it here, and in Spanish the events have it in Spanish.
  const PLACES = Object.fromEntries(Object.entries(data.places as unknown as Record<string, [number, number, number]>).map(([name, at]) => [inTongue(name), at]));
  const by: Record<string, Ev[]> = {};
  for (const e of data.events) (by[e.at] ??= []).push(e);
  const names = Object.keys(by).sort((a, b) => by[b].length - by[a].length || a.localeCompare(b));
  let place = $state<string | null>(null);
  let person = $state<string | null>(null);
  let typed = $state('');
  let far = $state(false);
  const shown = $derived(names.filter((n) => n.toLowerCase().includes(typed.trim().toLowerCase())));
  const list = $derived(place ? by[place] : person ? data.events.filter((e) => e.who.includes(person!)) : []);
  const pt = (n: string) => project(PLACES[n][0], PLACES[n][1]);
  const view = $derived(place ? { x: pt(place)[0], y: pt(place)[1], span: 3 } : person ? around(list.map((e) => pt(e.at)), 2.4, 1.5) : far ? { x: 19, y: 11, span: 36 } : { x: 21.4, y: 13.9, span: 4.6 });
  /** The places with room for their names, the busiest first. */
  const labelled = $derived.by(() => {
    const out: string[] = [], at: [number, number][] = [];
    for (const n of names) {
      const [x, y] = pt(n);
      if (at.some(([a, b]) => Math.abs(a - x) < view.span / 6 && Math.abs(b - y) < view.span / 20)) continue;
      out.push(n);
      at.push([x, y]);
      if (out.length > 13) break;
    }
    return out;
  });
  const top = () => scrollTo({ top: 0, behavior: host.calm ? 'auto' : 'smooth' });
  function stand(n: string) { place = n; person = null; top(); }
  function follow(n: string) { person = n; place = null; top(); }
</script>

<Map {view} label={t('Map of the places')}>
  {#snippet children(span)}
    {#each names as n (n)}
      {@const [x, y] = pt(n)}
      {@const on = place === n || (person && list.some((e) => e.at === n))}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <g onclick={() => stand(n)} style="cursor:pointer">
        <circle cx={x} cy={y} r={span / 28} fill="transparent" />
        <circle cx={x} cy={y} r={(span / 130) * Math.min(3.2, 1 + by[n].length / 6)} fill={on ? '#ffe3a3' : '#d59a45'} opacity={on || (!place && !person) ? 0.95 : 0.35} />
        {#if on || (!place && !person && labelled.includes(n))}<text {x} y={y - span / 34} text-anchor="middle" font-size={span / 27} font-weight="600" stroke-width={span / 120}>{n}</text>{/if}
      </g>
    {/each}
  {/snippet}
</Map>

{#if place || person}
  <button class="btn soft wide up" onclick={() => { place = null; person = null; }}>{t('Choose another place')}</button>
  <h2 class="name">{place ?? person}</h2>
  <p class="note">{list.length === 1 ? t('One thing happened here') : place ? t('{n} things happened here, oldest first', { n: list.length }) : t('{n} moments, oldest first', { n: list.length })}{#if place && PLACES[place][2]}. {t('The exact spot is not certain.')}{/if}</p>
  <ol lang={tongue()}>
    {#each list as e (e.ref + e.t)}
      <li>
        <span class="when">{e.y == null ? t('Long ago') : year(e.y)}</span>
        {#if person}<button class="link" onclick={() => stand(e.at)}>{e.at}</button>{/if}
        <h3>{e.t}</h3>
        <p>{e.x}</p>
        {#if e.ref}<Ref at={e.ref} />{/if}
        <div class="who">{#each e.who as w}<button onclick={() => follow(w)} aria-pressed={w === person}>{w}</button>{/each}</div>
      </li>
    {/each}
  </ol>
{:else}
  <div class="line even"><button class="btn soft" onclick={() => (far = !far)}>{far ? t('Closer: the promised land') : t('Further: the whole Bible world')}</button></div>
  <input type="search" bind:value={typed} placeholder={t('Find a place')} aria-label={t('Find a place')} />
  <div class="cards two">
    {#each shown as n (n)}<button class="card" onclick={() => stand(n)}><strong>{n}</strong><span>{by[n].length === 1 ? t('1 moment') : t('{n} moments', { n: by[n].length })}</span></button>{/each}
  </div>
  <p class="note">{t('Dates before David are the traditional ones. Scholars differ on many of them.')}</p>
{/if}

<style>
  .name { font-size: clamp(2.4rem, 11vw, 4rem) !important; border: 0 !important; margin: var(--space-3) 0 0 !important; line-height: 1; }
  .up { margin-top: 12px; }
  ol { list-style: none; margin: var(--space-5) 0 0; padding: 0 0 0 22px; border-left: 2px solid color-mix(in srgb, var(--accent) 45%, transparent); }
  li { position: relative; padding: 0 0 var(--space-6); }
  li::before { content: ''; position: absolute; left: -29px; top: 7px; width: 12px; height: 12px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 16px var(--glow); }
  .when { font-family: var(--reading-font); font-size: 1.05rem; color: var(--accent); margin-inline-end: 10px; }
  li p { margin: 0; line-height: 1.6; }
  .who { display: flex; flex-wrap: wrap; gap: 6px; }
  .who button { min-height: 38px; padding: 0 14px; border-radius: 99px; border: 1px solid var(--line); background: none; color: var(--muted); font: inherit; font-size: 0.9rem; cursor: pointer; }
  .who [aria-pressed='true'] { color: var(--accent); border-color: var(--accent); }
  @supports (animation-timeline: view()) { li { animation: near linear both; animation-timeline: view(); animation-range: entry 0% entry 60%; } }
  @keyframes near { from { opacity: 0.1; transform: translateY(30px); } }
</style>
