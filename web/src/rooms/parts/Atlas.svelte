<script lang="ts">
  // The map: streets, houses, shops, parks and hills, every church, the road
  // planned on it, and where I am; by day, by night or from above, flat or
  // standing up. From far away it shows how many churches lie where; closer,
  // each one. The drawing is MapLibre's, loaded when this is opened; the map
  // itself is asked for square by square as it is looked at (mapstyle.ts).
  import { onDestroy, onMount, untrack } from 'svelte';
  import type { GeoJSONSource, Map as Chart } from 'maplibre-gl';
  import { host, put as store, recall, t } from '../host';
  import { everywhere, square, type Church } from '../churches';
  import { mapStyle, PLACES, signs, WANTS, wanted, type Look } from '../mapstyle';
  import type { Part } from '../nav';
  import { inMiles, type Spot, type Stop } from '../road';
  interface Me { spot: Spot; to: number | null }
  /** Something on the map that is no church: a shop, a park, or only a pin. */
  interface Seen extends Spot { name: string; what: string }
  let { at, kind = '*', picked = null, parts = null, stops = [], me = null, driving = false, aim = false, want = '', tall = false, seen, whereAmI, grow, pick, moved }: { /** Where it opens, and how close. */ at: Spot & { zoom: number }; /** One denomination, or '*'. */ kind?: string; picked?: Spot | null; parts?: Part[] | null; stops?: Stop[]; me?: Me | null; /** The map turns with me. */ driving?: boolean; /** A cross in the middle, to point at a place. */ aim?: boolean; /** What to show all of: a key of WANTS. */ want?: string; /** It fills the screen. */ tall?: boolean; /** A place was tapped, or a finger held down somewhere. */ seen?: (p: Seen) => void; whereAmI?: () => void; grow?: () => void; pick?: (c: Church | null) => void; moved?: (p: Spot, zoom: number) => void } = $props();
  const NEAR = 8;
  let box: HTMLDivElement, map: Chart | null = null, gone = false;
  let phase = $state<'wait' | 'on' | 'bad'>('wait'), far = $state(true), missing = $state(false), loose = $state(false);
  const hour = new Date().getHours();
  let look = $state<Look>(recall<Look | null>('map.look', null) ?? (hour >= 7 && hour < 19 ? 'day' : 'night')), deep = $state(recall('map.deep', false)), picking = $state(false), turned = $state(0), round = $state(0), bar = $state({ px: 0, says: '' });
  const have = new Map<string, Church[]>();
  const by = new Map<string, Church>();
  const empty = { type: 'FeatureCollection' as const, features: [] as never[] };
  const points = (all: { lat: number; lon: number; p: Record<string, unknown> }[]) => ({ type: 'FeatureCollection' as const, features: all.map((x) => ({ type: 'Feature' as const, properties: x.p, geometry: { type: 'Point' as const, coordinates: [x.lon, x.lat] } })) });
  const put = (id: string, data: unknown) => (map?.getSource(id) as GeoJSONSource | undefined)?.setData(data as never);
  const ready = () => phase === 'on' && map?.getLayer('me');

  function churches() {
    if (!ready()) return;
    const all: Parameters<typeof points>[0] = [];
    by.clear();
    for (const list of have.values()) for (const c of list) if (kind === '*' || c.kind === kind) { by.set(c.id, c); all.push({ lat: c.lat, lon: c.lon, p: { id: c.id, name: c.name } }); }
    put('churches', points(all));
  }
  let asked = '';
  async function gaze() {
    if (!map) return;
    const zoom = map.getZoom(), mid = map.getCenter();
    far = zoom < NEAR;
    moved?.({ lat: mid.lat, lon: mid.lng }, zoom);
    if (far || aim) return;
    const b = map.getBounds();
    const want: string[] = [];
    for (let a = Math.floor(b.getSouth()); a <= Math.floor(b.getNorth()); a++) for (let o = Math.floor(b.getWest()); o <= Math.floor(b.getEast()); o++) want.push(`${a}_${o}`);
    const now = (asked = want.join());
    const need = want.slice(0, 20).filter((x) => !have.has(x));
    if (!need.length) return;
    missing = false;
    await Promise.all(need.map(async (x) => { try { have.set(x, await square(x)); } catch { missing = true; } }));
    if (gone) return;
    // A long look around does not pile up for ever.
    if (have.size > 40) for (const k of [...have.keys()].slice(0, have.size - 40)) if (!want.includes(k)) have.delete(k);
    if (asked === now) churches();
  }
  let whole: [number, number, number][] = [];
  /** Lays our own things over the map: churches, the road, the stops and me. Again after each change of its looks. */
  function dress() {
    const m = map!;
    const gold = '#e8b04a', dark = '#171009', cream = '#f6ecd8';
    const font = ['Noto Sans Bold'];
    signs(m);
    m.addSource('road', { type: 'geojson', data: empty });
    const under = m.getLayer('numbers') ? 'numbers' : undefined;
    m.addLayer({ id: 'way-edge', type: 'line', source: 'road', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#0f3f96', 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 7, 17, 18] } }, under);
    m.addLayer({ id: 'way-line', type: 'line', source: 'road', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#3f8cff', 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 4.5, 17, 13] } }, under);
    m.addLayer(wanted(look));
    m.addSource('all', { type: 'geojson', data: empty, cluster: true, clusterRadius: 46, clusterMaxZoom: 7, clusterProperties: { sum: ['+', ['get', 'n']] } });
    const many = ['coalesce', ['get', 'sum'], ['get', 'n']];
    const short = ['case', ['>=', many, 1000], ['concat', ['to-string', ['round', ['/', many, 1000]]], 'k'], ['to-string', many]];
    const ring = (from: unknown) => ({ 'circle-color': gold, 'circle-opacity': 0.9, 'circle-stroke-color': dark, 'circle-stroke-width': 2, 'circle-radius': ['interpolate', ['linear'], ['sqrt', from], 1, 10, 30, 20, 150, 32] }) as never;
    if (!aim) {
      m.addLayer({ id: 'all', type: 'circle', source: 'all', maxzoom: NEAR, paint: ring(many) });
      m.addLayer({ id: 'all-n', type: 'symbol', source: 'all', maxzoom: NEAR, layout: { 'text-field': short as never, 'text-font': font, 'text-size': 12, 'text-allow-overlap': true }, paint: { 'text-color': dark } });
      m.addSource('churches', { type: 'geojson', data: empty, cluster: true, clusterRadius: 42, clusterMaxZoom: 13 });
      m.addLayer({ id: 'some', type: 'circle', source: 'churches', minzoom: NEAR, filter: ['has', 'point_count'], paint: ring(['get', 'point_count']) });
      m.addLayer({ id: 'some-n', type: 'symbol', source: 'churches', minzoom: NEAR, filter: ['has', 'point_count'], layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': font, 'text-size': 12, 'text-allow-overlap': true }, paint: { 'text-color': dark } });
      m.addLayer({ id: 'one', type: 'symbol', source: 'churches', minzoom: NEAR, filter: ['!', ['has', 'point_count']], layout: { 'icon-image': 'church', 'icon-size': ['interpolate', ['linear'], ['zoom'], 8, 0.55, 15, 1], 'icon-allow-overlap': true, 'text-field': ['step', ['zoom'], '', 13, ['get', 'name']], 'text-font': font, 'text-size': 12.5, 'text-offset': [0, 1.25], 'text-anchor': 'top', 'text-max-width': 9, 'text-optional': true }, paint: { 'text-color': look === 'day' ? '#7a4a00' : '#f7d48c', 'text-halo-color': look === 'day' ? '#ffffff' : '#0d0b08', 'text-halo-width': 1.8 } });
    }
    m.addSource('picked', { type: 'geojson', data: empty });
    m.addLayer({ id: 'picked', type: 'circle', source: 'picked', paint: { 'circle-color': '#e5322d', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 3, 'circle-radius': 11 } });
    m.addSource('stops', { type: 'geojson', data: empty });
    m.addLayer({ id: 'stops', type: 'circle', source: 'stops', paint: { 'circle-color': cream, 'circle-stroke-color': '#e5322d', 'circle-stroke-width': 3, 'circle-radius': 12 } });
    m.addLayer({ id: 'stops-n', type: 'symbol', source: 'stops', layout: { 'text-field': ['get', 'n'], 'text-font': font, 'text-size': 13, 'text-allow-overlap': true }, paint: { 'text-color': dark } });
    m.addSource('me', { type: 'geojson', data: empty });
    const c = document.createElement('canvas'); c.width = c.height = 72;
    const g = c.getContext('2d')!;
    g.beginPath(); g.moveTo(36, 8); g.lineTo(60, 62); g.lineTo(36, 50); g.lineTo(12, 62); g.closePath();
    g.fillStyle = '#1a73e8'; g.fill(); g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = '#ffffff'; g.stroke();
    if (!m.hasImage('arrow')) m.addImage('arrow', g.getImageData(0, 0, 72, 72), { pixelRatio: 2 });
    m.addLayer({ id: 'me-glow', type: 'circle', source: 'me', filter: ['!', ['has', 'to']], paint: { 'circle-color': '#1a73e8', 'circle-opacity': 0.2, 'circle-radius': 22 } });
    m.addLayer({ id: 'me', type: 'circle', source: 'me', filter: ['!', ['has', 'to']], paint: { 'circle-color': '#1a73e8', 'circle-stroke-color': '#fff', 'circle-stroke-width': 3, 'circle-radius': 8 } });
    // Set down at once at each step, unlike the arrow, which the map places when it has time.
    m.addLayer({ id: 'me-disc', type: 'circle', source: 'me', filter: ['has', 'to'], paint: { 'circle-color': '#ffffff', 'circle-stroke-color': '#1a73e8', 'circle-stroke-width': 3, 'circle-radius': 22, 'circle-pitch-alignment': 'map' } });
    m.addLayer({ id: 'me-to', type: 'symbol', source: 'me', filter: ['has', 'to'], layout: { 'icon-image': 'arrow', 'icon-rotate': ['get', 'to'], 'icon-rotation-alignment': 'map', 'icon-pitch-alignment': 'map', 'icon-allow-overlap': true, 'icon-size': 1.15 } });
    put('all', points(whole.map(([lat, lon, n]) => ({ lat, lon, p: { n } }))));
    phase = 'on'; round++;
  }
  /** How long a stretch of the map is, in round numbers. */
  function measure() {
    if (!map) return;
    turned = Math.round(map.getBearing());
    const mid = map.getCenter(), feet = inMiles();
    const per = (40075.017 * Math.cos((mid.lat * Math.PI) / 180)) / (512 * 2 ** map.getZoom());
    const unit = feet ? (per * 90 < 0.3 ? 0.0003048 : 1.609344) : per * 90 < 1 ? 0.001 : 1;
    const most = (per * 90) / unit, ten = 10 ** Math.floor(Math.log10(most)), n = [5, 2, 1].map((x) => x * ten).find((x) => x <= most) ?? ten;
    bar = { px: Math.round((n * unit) / per), says: `${n.toLocaleString()} ${unit === 1.609344 ? t('mi') : unit === 1 ? 'km' : feet ? t('ft') : 'm'}` };
  }
  onMount(async () => {
    try {
      const [lib, { default: worker }] = await Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl-worker.mjs?raw')]);
      if (gone) return;
      lib.setWorkerUrl(URL.createObjectURL(new Blob([worker], { type: 'text/javascript' })));
      map = new lib.Map({ container: box, style: mapStyle(look, deep), center: [at.lon, at.lat], zoom: at.zoom, pitch: deep ? 55 : 0, minZoom: 2, maxZoom: 19.5, maxPitch: 70, attributionControl: false, fadeDuration: host.calm ? 0 : 200 });
    } catch { phase = 'bad'; return; }
    const m = map;
    m.on('style.load', dress);
    m.once('style.load', () => { void gaze(); measure(); });
    m.on('moveend', () => { void gaze(); measure(); });
    m.on('rotate', () => (turned = Math.round(m.getBearing())));
    m.on('dragstart', () => { if (driving) loose = true; });
    m.on('click', (e) => {
      picking = false;
      if (aim) { m.easeTo({ center: e.lngLat }); return; }
      if (driving || !m.getLayer('one')) return;
      const r = 12, at2: [[number, number], [number, number]] = [[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]];
      const hit = m.queryRenderedFeatures(at2, { layers: ['one', 'some', 'all'] })[0];
      if (hit) {
        const c = (hit.geometry as unknown as { coordinates: [number, number] }).coordinates;
        if (hit.layer.id === 'one') pick?.(by.get(String(hit.properties.id)) ?? null);
        else m.easeTo({ center: c, zoom: Math.min(18, m.getZoom() + (hit.layer.id === 'all' ? 2.2 : 2)) });
        return;
      }
      const shop = m.queryRenderedFeatures(at2, { layers: PLACES.filter((x) => m.getLayer(x)) })[0];
      if (!shop) { pick?.(null); return; }
      const c = (shop.geometry as unknown as { coordinates: [number, number] }).coordinates, p = shop.properties;
      seen?.({ lat: c[1], lon: c[0], name: String(p['name:latin'] ?? p.name ?? ''), what: shop.layer.id === 'airport' ? 'airport' : String(p.class ?? '') });
    });
    // A finger held down, or the other mouse button, sets a pin there.
    let held: ReturnType<typeof setTimeout> | undefined, last = 0;
    const pin = (p: { lat: number; lng: number }) => { if (aim || driving || Date.now() - last < 900) return; last = Date.now(); seen?.({ lat: p.lat, lon: p.lng, name: '', what: '' }); };
    m.on('touchstart', (e) => { clearTimeout(held); if (e.points.length === 1) held = setTimeout(() => pin(e.lngLat), 600); });
    for (const x of ['touchend', 'touchcancel', 'move'] as const) m.on(x, () => clearTimeout(held));
    m.on('contextmenu', (e) => pin(e.lngLat));
    if (!aim) try { whole = await everywhere(); if (!gone) put('all', points(whole.map(([lat, lon, n]) => ({ lat, lon, p: { n } })))); } catch { missing = true; }
  });
  function change(to: Look, up: boolean) {
    if (!map || (to === look && up === deep)) return;
    look = to; store('map.look', to);
    if (up !== deep) { deep = up; store('map.deep', up); if (!driving) map.easeTo({ pitch: up ? 55 : 0, bearing: up ? map.getBearing() : 0, duration: host.calm ? 0 : 700 }); }
    map.setStyle(mapStyle(look, deep), { diff: false });
  }
  onDestroy(() => { gone = true; map?.remove(); map = null; });

  $effect(() => { void [kind, round]; churches(); });
  $effect(() => { void round; put('picked', picked ? points([{ ...picked, p: {} }]) : empty); });
  $effect(() => { void round; put('stops', points(stops.map((s, i) => ({ lat: s.lat, lon: s.lon, p: { n: String(i + 1) } })))); });
  $effect(() => { void round; put('road', parts ? { type: 'FeatureCollection', features: parts.map((p) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: p.road.map(([a, b]) => [b, a]) } })) } : empty); });
  $effect(() => { void round; put('me', me ? points([{ ...me.spot, p: me.to === null ? {} : { to: me.to } }]) : empty); });
  // All of one thing: shown large, from close enough for the map to know them.
  $effect(() => {
    void round;
    if (!map?.getLayer('wanted')) return;
    map.setFilter('wanted', (want ? ['in', ['get', 'class'], ['literal', WANTS[want] ?? []]] : ['==', ['get', 'class'], '-']) as never);
    if (want && untrack(() => map!.getZoom()) < 14) map.easeTo({ zoom: 14, duration: host.calm ? 0 : 900 });
  });
  // While driving the map turns with me, and I am low on it, so that more of the road ahead shows.
  $effect(() => {
    if (phase !== 'on' || !map || !driving || !me || loose) return;
    map.easeTo({ center: [me.spot.lon, me.spot.lat], bearing: me.to ?? 0, pitch: 50, zoom: 16, padding: { top: Math.round(box.clientHeight * 0.45), bottom: 0, left: 0, right: 0 }, duration: host.calm ? 0 : 950, easing: (x) => x });
  });
  let was = false;
  $effect(() => {
    if (phase !== 'on' || !map) return;
    if (driving !== was) { was = driving; loose = false; map.resize(); if (!driving) { map.easeTo({ bearing: 0, pitch: deep ? 55 : 0, padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: 0 }); } }
  });
  $effect(() => { void tall; map?.resize(); });
  /** Shops and places by their name among those the map has at hand: no one is asked. */
  export function known(q: string): Seen[] {
    if (!map?.getSource('land')) return [];
    const flat = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[’']/g, ''), want = flat(q).split(/\s+/).filter(Boolean), seen2 = new Set<string>(), out: (Seen & { off: number })[] = [], c = map.getCenter();
    for (const f of map.querySourceFeatures('land', { sourceLayer: 'poi', filter: ['all', ['has', 'name'], ['!=', ['get', 'class'], 'place_of_worship']] as never })) {
      const name = String(f.properties['name:latin'] ?? f.properties.name), is = flat(name);
      if (!want.every((w) => is.includes(w)) || f.geometry.type !== 'Point') continue;
      const [lon, lat] = f.geometry.coordinates, key = `${name}${lat.toFixed(3)}${lon.toFixed(3)}`;
      if (!seen2.has(key)) { seen2.add(key); out.push({ name, what: String(f.properties.class ?? ''), lat, lon, off: Math.hypot(lat - c.lat, lon - c.lng) }); }
    }
    return out.sort((a, b) => a.off - b.off).slice(0, 5).map(({ off: _, ...x }) => x);
  }
  export const zoom = () => map?.getZoom() ?? 0;
  export const middle = (): Spot | null => { const c = map?.getCenter(); return c ? { lat: c.lat, lon: c.lng } : null; };
  export function go(p: Spot, zoom = 14) { map?.easeTo({ center: [p.lon, p.lat], zoom, duration: host.calm ? 0 : 900 }); }
  /** Shows all of these at once. */
  export function fit(all: Spot[]) {
    if (!map || !all.length) return;
    const a = all.map((p) => p.lat), o = all.map((p) => p.lon);
    map.fitBounds([[Math.min(...o), Math.min(...a)], [Math.max(...o), Math.max(...a)]], { padding: 46, maxZoom: 15, duration: host.calm ? 0 : 900 });
  }
</script>

<div class="atlas" class:driving class:roomy={!!seen}>
  <div class="box" bind:this={box} role="application" aria-label={t('Map')}></div>
  {#if phase === 'wait'}<p class="say">{t('One moment…')}</p>{:else if phase === 'bad'}<p class="say" role="alert">{t('The map could not be drawn here. The list works without it.')}</p>{/if}
  {#if missing}<p class="say low" role="alert">{t('Some of the map did not load. Check the connection.')}</p>{/if}
  {#if phase === 'on' && far && kind !== '*' && !driving}<p class="say low">{t('Come closer to see only these.')}</p>{/if}
  {#if aim}<svg class="aim" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4v14 M24 30v14 M4 24h14 M30 24h14" /><circle cx="24" cy="24" r="3" /></svg>{/if}
  {#if phase === 'on' && !driving}
    <div class="near">
      <button aria-label={t('How the map looks')} aria-expanded={picking} onclick={() => (picking = !picking)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 3 8l9 5 9-5z M3 12.5l9 5 9-5 M3 17l9 5 9-5" /></svg></button>
      {#if grow}<button aria-label={tall ? t('Make the map smaller') : t('Fill the screen')} onclick={grow}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={tall ? 'M9 4v5H4 M15 4v5h5 M9 20v-5H4 M15 20v-5h5' : 'M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5'} /></svg></button>{/if}
      {#if Math.abs(turned) > 2}<button aria-label={t('North up')} onclick={() => map?.easeTo({ bearing: 0, duration: host.calm ? 0 : 400 })}><svg viewBox="0 0 24 24" style:transform="rotate({-turned}deg)" aria-hidden="true"><path class="red" d="M12 2l4 10H8z" /><path class="pale" d="M12 22l4-10H8z" /></svg></button>{/if}
    </div>
    <div class="near low">
      <button aria-label={t('Closer')} onclick={() => map?.zoomIn()}>+</button><button aria-label={t('Farther')} onclick={() => map?.zoomOut()}>−</button>
      {#if whereAmI}<button class="me" aria-label={t('Where I am')} onclick={whereAmI}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v4 M12 18v4 M2 12h4 M18 12h4" /><circle cx="12" cy="12" r="6" /><circle class="dot" cx="12" cy="12" r="2.4" /></svg></button>{/if}
    </div>
    {#if picking}<div class="looks" role="group" aria-label={t('How the map looks')}>
      {#each [['day', t('Day')], ['night', t('Night')], ['above', t('Satellite')]] as [k, n] (k)}<button aria-pressed={look === k} onclick={() => change(k as Look, deep)}><i class={k}></i>{n}</button>{/each}
      <button class="up" aria-pressed={deep} onclick={() => change(look, !deep)}>{t('3D: hills and buildings')}</button>
      {#if look === 'above'}<p>{t('The satellite pictures cover the United States.')}</p>{/if}
      <p>Terrain Tiles: Mapzen, USGS 3DEP, SRTM, GMTED2010, ETOPO1. Satellite: USGS. Signs: Maki. Search: © OpenStreetMap, Nominatim, US Census Bureau.</p>
    </div>{/if}
    {#if bar.px}<p class="bar" style:width="{bar.px}px">{bar.says}</p>{/if}
  {/if}
  {#if driving && loose}<button class="btn back" onclick={() => (loose = false)}>{t('Back to where I am')}</button>{/if}
  <p class="from"><a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>{#if look === 'above'}<span>{' '}USGS</span>{/if}</p>
</div>

<style>
  .atlas { position: relative; height: 100%; min-height: 200px; overflow: hidden; background: #14110c; } .box { position: absolute; inset: 0; touch-action: none; }
  /* What MapLibre asks of its own pieces; the rest of its looks are not used. */
  .box :global(.maplibregl-canvas-container), .box :global(.maplibregl-canvas) { position: absolute; inset: 0; outline-offset: -3px; } .box :global(.maplibregl-canvas-container) { touch-action: none; cursor: grab; } .box :global(.maplibregl-control-container) { display: none; }
  .say { position: absolute; top: 45%; inset-inline: 20px; margin: 0; text-align: center; color: #f6ecd8; pointer-events: none; } .say.low { top: 12px; inset-inline: 64px; padding: 8px 14px; border-radius: 14px; background: rgb(13 11 8 / 0.82); font-size: 0.92rem; }
  .near { position: absolute; z-index: 1; inset-inline-end: 10px; top: 10px; display: grid; gap: 8px; } .roomy .near:not(.low) { top: 122px; } .near.low { top: auto; bottom: 30px; } .near button { display: grid; place-items: center; width: 46px; height: 46px; padding: 0; border: 0; border-radius: 50%; background: #fff; color: #3c4043; box-shadow: 0 1px 5px rgb(0 0 0 / 0.35); font: 500 1.5rem/1 var(--ui-font); cursor: pointer; } .near svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; } .near .me { color: #1a73e8; } .near .dot { fill: currentColor; } .near .red { fill: #e5322d; stroke: none; } .near .pale { fill: #b9bdc3; stroke: none; }
  .looks { position: absolute; z-index: 2; inset-inline-end: 66px; top: 10px; display: grid; grid-template-columns: repeat(3, 76px); gap: 8px; padding: 12px; border-radius: 18px; background: #fff; color: #202124; box-shadow: 0 4px 18px rgb(0 0 0 / 0.4); } .roomy .looks { top: 122px; } .looks button { display: grid; gap: 5px; justify-items: center; align-content: start; min-height: 84px; padding: 4px; border: 2px solid transparent; border-radius: 14px; background: none; color: inherit; font: 500 0.82rem/1.15 var(--ui-font); cursor: pointer; } .looks button[aria-pressed='true'] { border-color: #1a73e8; color: #1558b0; } .looks i { width: 60px; height: 50px; border-radius: 10px; background: linear-gradient(115deg, #9ed2ec 30%, #ffffff 31% 36%, #c6e6b8 37% 66%, #f8b751 67% 73%, #f4f1e9 74%); } .looks i.night { background: linear-gradient(115deg, #12324a 30%, #4a4f5d 31% 36%, #1d3a2a 37% 66%, #b9823a 67% 73%, #1d2027 74%); } .looks i.above { background: linear-gradient(115deg, #2f4a3a 30%, #8d8a7c 31% 36%, #5d6b47 37% 66%, #b3ab98 67% 73%, #6e5f49 74%); } .looks .up { grid-column: 1 / -1; min-height: 46px; align-content: center; border-color: #dadce0; font-size: 0.95rem; } .looks p { grid-column: 1 / -1; margin: 0; color: #5f6368; font-size: 0.8rem; }
  .bar { position: absolute; height: 18px; box-sizing: border-box; bottom: 8px; inset-inline-start: 12px; margin: 0; border: 2px solid #202124; border-top: 0; min-width: 46px; color: #202124; font: 600 0.7rem/1.2 var(--ui-font); text-align: center; white-space: nowrap; text-shadow: 0 0 3px #fff, 0 0 3px #fff, 0 0 3px #fff; pointer-events: none; }
  .aim { position: absolute; left: 50%; top: 50%; width: 56px; height: 56px; margin: -28px 0 0 -28px; fill: #ff6a33; stroke: #ff6a33; stroke-width: 3.5; stroke-linecap: round; pointer-events: none; }
  .back { position: absolute; left: 50%; bottom: 190px; transform: translateX(-50%); white-space: nowrap; }
  .from { position: absolute; bottom: 0; inset-inline-end: 0; margin: 0; padding: 2px 8px; border-start-start-radius: 8px; background: rgb(13 11 8 / 0.66); font-size: 0.68rem; }   .from span { color: #ddcfb6; } .from a { color: #ddcfb6; text-decoration: none; }
  .driving .from { bottom: 152px; }
</style>
