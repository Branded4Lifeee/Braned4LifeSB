<script lang="ts">
  // The Bible over my city: the same walks, starting from where you are. The
  // place stays on this device; a map opens only when asked.
  import { t, msg, lang } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { MOMENTS, between, land, nearestCity, direction } from './moments';
  import { sized } from './say';
  import Words from './Words.svelte';

  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
  const KEY = 'b4l.city';
  let city = $state(localStorage.getItem(KEY) ?? 'New York');
  let here: [number, number] | null = $state(null);
  let trouble = $state(false);
  $effect(() => localStorage.setItem(KEY, city));
  const from = $derived.by((): [number, number] => {
    if (here) return here;
    const c = MOMENTS.cities.find(([n]) => n === city) ?? MOMENTS.cities[0];
    return [c[1], c[2]];
  });
  const WAYS: Record<string, string> = { N: msg('north'), NE: msg('northeast'), E: msg('east'), SE: msg('southeast'), S: msg('south'), SW: msg('southwest'), W: msg('west'), NW: msg('northwest') };
  const miles = $derived(lang.code === 'en');
  const far = (km: number) => (miles ? sized({ unit: 'mile', value: km / 1.60934 }) : sized({ unit: 'kilometer', value: km }));
  const walks = $derived(
    MOMENTS.walks.map((w) => {
      const { km, bearing } = between(MOMENTS.places[w.from], MOMENTS.places[w.to]);
      const end = land(from, km, bearing);
      return { ...w, km, bearing, end, near: nearestCity(end, Math.max(12, km * 0.25)) };
    }),
  );
  const map = (end: [number, number], km: number) => `https://www.openstreetmap.org/?mlat=${end[0].toFixed(4)}&mlon=${end[1].toFixed(4)}#map=${km < 10 ? 13 : km < 60 ? 11 : km < 400 ? 8 : 6}/${end[0].toFixed(4)}/${end[1].toFixed(4)}`;
  function locate() {
    trouble = false;
    navigator.geolocation.getCurrentPosition((p) => (here = [p.coords.latitude, p.coords.longitude]), () => (trouble = true), { maximumAge: 600_000, timeout: 15_000 });
  }
</script>

<label>
  <span>{t('Start from')}</span>
  <select class="search" value={here ? '' : city} onchange={(e) => { const v = e.currentTarget.value; if (v) { here = null; city = v; } }}>
    {#if here}<option value="">{t('Where I am')}</option>{/if}
    {#each [...MOMENTS.cities].sort((a, b) => a[0].localeCompare(b[0])) as c (c[0])}<option value={c[0]}>{c[0]}</option>{/each}
  </select>
</label>
{#if 'geolocation' in navigator}
  <div class="chips"><button aria-pressed={!!here} onclick={locate}>{t('Use where I am')}</button></div>
  <p class="quiet">{trouble ? t('Your place could not be found. Pick a city instead.') : t('Your place stays on this device.')}</p>
{/if}

{#each walks as w (w.title)}
  <article>
    <h2 lang="en">{w.title}</h2>
    <svg viewBox="-60 -60 120 120" aria-hidden="true">
      <circle r="50" /><circle r="25" />
      <g transform="rotate({w.bearing})"><path class="way" d="M0 0V-46" /><circle class="end" cy="-46" r="4.5" /></g>
      <circle class="home" r="4" />
      <text y="-52">N</text>
    </svg>
    <p class="far">{w.from} → {w.to}</p>
    <p class="big">{t('{distance} {way}', { distance: far(w.km), way: t(WAYS[direction(w.bearing)]) })}</p>
    <p>{w.km > 30 ? t('About {n} days on foot, in a straight line.', { n: Math.max(2, Math.round(w.km / 32)) }) : t('Within a day on foot.')}</p>
    {#if w.near && w.near.name !== city}<p>{t('From here it would end near {city}.', { city: w.near.name })}</p>{/if}
    <p class="text" lang="en">{w.about}</p>
    <Words ref={w.ref} {books} {go} />
    <a href={map(w.end, w.km)} target="_blank" rel="noopener noreferrer">{t('See on a map where it would end')}</a>
  </article>
{/each}

<style>
  label span { color: var(--muted); }
  article { position: relative; margin-top: var(--space-4); padding: var(--space-4); border-radius: 18px; border: 1px solid color-mix(in srgb, var(--accent) 14%, var(--line)); background: var(--surface); box-shadow: var(--elev-1); }
  article h2 { margin: 0 !important; border: 0 !important; padding-right: 112px !important; }
  article p { margin: 4px 0; }
  .far { color: var(--accent); padding-right: 112px; }
  .big { font: 500 1.5rem / 1.25 var(--reading-font); padding-right: 112px; }
  svg { position: absolute; top: 14px; right: 14px; width: 104px; }
  circle { fill: none; stroke: color-mix(in srgb, var(--accent) 34%, transparent); }
  .way { stroke: var(--accent); stroke-width: 2.5; stroke-dasharray: 5 4; fill: none; }
  .end { fill: #ffb454; stroke: none; }
  .home { fill: var(--text); stroke: none; }
  text { fill: var(--muted); font-size: 9px; text-anchor: middle; }
  a { display: inline-flex; align-items: center; min-height: 44px; color: var(--accent); }
</style>
