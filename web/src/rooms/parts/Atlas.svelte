<script lang="ts">
  // The map: every church, the road planned on it, and where I am. From far
  // away it shows how many churches lie where; closer, each one. The drawing
  // is MapLibre's, loaded when this is opened; the map itself comes from open
  // map data, asked for square by square as it is looked at.
  import { onDestroy, onMount } from 'svelte';
  import type { GeoJSONSource, Map as Chart } from 'maplibre-gl';
  import { host, t } from '../host';
  import { everywhere, square, type Church } from '../churches';
  import { mapStyle } from '../mapstyle';
  import type { Part } from '../nav';
  import type { Spot, Stop } from '../road';
  interface Me { spot: Spot; to: number | null }
  let { at, kind = '*', picked = null, parts = null, stops = [], me = null, driving = false, aim = false, pick, moved }: { /** Where it opens, and how close. */ at: Spot & { zoom: number }; /** One denomination, or '*'. */ kind?: string; picked?: Church | null; parts?: Part[] | null; stops?: Stop[]; me?: Me | null; /** The map turns with me. */ driving?: boolean; /** A cross in the middle, to point at a place. */ aim?: boolean; pick?: (c: Church | null) => void; moved?: (p: Spot, zoom: number) => void } = $props();
  const NEAR = 8;
  let box: HTMLDivElement, map: Chart | null = null, gone = false;
  let phase = $state<'wait' | 'on' | 'bad'>('wait'), far = $state(true), missing = $state(false), loose = $state(false);
  const have = new Map<string, Church[]>();
  const by = new Map<string, Church>();
  const empty = { type: 'FeatureCollection' as const, features: [] as never[] };
  const points = (all: { lat: number; lon: number; p: Record<string, unknown> }[]) => ({ type: 'FeatureCollection' as const, features: all.map((x) => ({ type: 'Feature' as const, properties: x.p, geometry: { type: 'Point' as const, coordinates: [x.lon, x.lat] } })) });
  const put = (id: string, data: unknown) => (map?.getSource(id) as GeoJSONSource | undefined)?.setData(data as never);
  const ready = () => phase === 'on' && map;

  function churches() {
    if (!ready()) return;
    const all: Parameters<typeof points>[0] = [];
    by.clear();
    for (const list of have.values()) for (const c of list) if (kind === '*' || c.kind === kind) { by.set(c.id, c); all.push({ lat: c.lat, lon: c.lon, p: { id: c.id, name: c.name } }); }
    put('churches', points(all));
  }
  let asked = '';
  async function look() {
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
  onMount(async () => {
    const light = document.documentElement.dataset.theme === 'light' || getComputedStyle(document.documentElement).colorScheme === 'light';
    try {
      const [lib, { default: worker }] = await Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl-worker.mjs?raw')]);
      if (gone) return;
      lib.setWorkerUrl(URL.createObjectURL(new Blob([worker], { type: 'text/javascript' })));
      map = new lib.Map({ container: box, style: mapStyle(!light), center: [at.lon, at.lat], zoom: at.zoom, minZoom: 2, maxZoom: 18, attributionControl: false, dragRotate: false, pitchWithRotate: false, fadeDuration: host.calm ? 0 : 200 });
    } catch { phase = 'bad'; return; }
    const m = map;
    m.touchZoomRotate.disableRotation();
    m.on('load', async () => {
      const gold = '#e8b04a', dark = '#171009', cream = '#f6ecd8';
      const font = ['Noto Sans Bold'];
      m.addSource('road', { type: 'geojson', data: empty });
      m.addLayer({ id: 'way-edge', type: 'line', source: 'road', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#3b1206', 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 7, 17, 18] } });
      m.addLayer({ id: 'way-line', type: 'line', source: 'road', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ff6a33', 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 4, 17, 12] } });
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
        m.addLayer({ id: 'one', type: 'circle', source: 'churches', minzoom: NEAR, filter: ['!', ['has', 'point_count']], paint: { 'circle-color': gold, 'circle-stroke-color': dark, 'circle-stroke-width': 2, 'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 5, 15, 9] } });
        m.addLayer({ id: 'one-n', type: 'symbol', source: 'churches', minzoom: 13, filter: ['!', ['has', 'point_count']], layout: { 'text-field': ['get', 'name'], 'text-font': font, 'text-size': 12, 'text-offset': [0, 1.1], 'text-anchor': 'top', 'text-max-width': 9 }, paint: { 'text-color': light ? '#5a3a06' : '#f2cf86', 'text-halo-color': light ? '#fffaf0' : '#0d0b08', 'text-halo-width': 1.8 } });
      }
      m.addSource('picked', { type: 'geojson', data: empty });
      m.addLayer({ id: 'picked', type: 'circle', source: 'picked', paint: { 'circle-color': '#ff6a33', 'circle-stroke-color': cream, 'circle-stroke-width': 3, 'circle-radius': 12 } });
      m.addSource('stops', { type: 'geojson', data: empty });
      m.addLayer({ id: 'stops', type: 'circle', source: 'stops', paint: { 'circle-color': cream, 'circle-stroke-color': '#ff6a33', 'circle-stroke-width': 3, 'circle-radius': 12 } });
      m.addLayer({ id: 'stops-n', type: 'symbol', source: 'stops', layout: { 'text-field': ['get', 'n'], 'text-font': font, 'text-size': 13, 'text-allow-overlap': true }, paint: { 'text-color': dark } });
      m.addSource('me', { type: 'geojson', data: empty });
      const c = document.createElement('canvas'); c.width = c.height = 72;
      const g = c.getContext('2d')!;
      g.beginPath(); g.moveTo(36, 8); g.lineTo(60, 62); g.lineTo(36, 50); g.lineTo(12, 62); g.closePath();
      g.fillStyle = '#4fb3ff'; g.fill(); g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = '#ffffff'; g.stroke();
      m.addImage('arrow', g.getImageData(0, 0, 72, 72), { pixelRatio: 2 });
      m.addLayer({ id: 'me', type: 'circle', source: 'me', filter: ['!', ['has', 'to']], paint: { 'circle-color': '#4fb3ff', 'circle-stroke-color': '#fff', 'circle-stroke-width': 3, 'circle-radius': 8 } });
      m.addLayer({ id: 'me-to', type: 'symbol', source: 'me', filter: ['has', 'to'], layout: { 'icon-image': 'arrow', 'icon-rotate': ['get', 'to'], 'icon-rotation-alignment': 'map', 'icon-pitch-alignment': 'map', 'icon-allow-overlap': true, 'icon-size': 1.15 } });
      phase = 'on';
      m.on('moveend', () => void look());
      m.on('dragstart', () => { if (driving) loose = true; });
      m.on('click', (e) => {
        if (aim) { m.easeTo({ center: e.lngLat }); return; }
        const r = 12, at2: [[number, number], [number, number]] = [[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]];
        const hit = m.queryRenderedFeatures(at2, { layers: ['one', 'some', 'all'] })[0];
        if (!hit) { pick?.(null); return; }
        const c = (hit.geometry as unknown as { coordinates: [number, number] }).coordinates;
        if (hit.layer.id === 'one') pick?.(by.get(String(hit.properties.id)) ?? null);
        else m.easeTo({ center: c, zoom: Math.min(18, m.getZoom() + (hit.layer.id === 'all' ? 2.2 : 2)) });
      });
      void look();
      if (!aim) try { const all = await everywhere(); if (!gone) put('all', points(all.map(([lat, lon, n]) => ({ lat, lon, p: { n } })))); } catch { missing = true; }
    });
  });
  onDestroy(() => { gone = true; map?.remove(); map = null; });

  $effect(() => { void [kind, phase]; churches(); });
  $effect(() => { void phase; put('picked', picked ? points([{ ...picked, p: {} }]) : empty); });
  $effect(() => { void phase; put('stops', points(stops.map((s, i) => ({ lat: s.lat, lon: s.lon, p: { n: String(i + 1) } })))); });
  $effect(() => { void phase; put('road', parts ? { type: 'FeatureCollection', features: parts.map((p) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: p.road.map(([a, b]) => [b, a]) } })) } : empty); });
  $effect(() => { void phase; put('me', me ? points([{ ...me.spot, p: me.to === null ? {} : { to: me.to } }]) : empty); });
  // While driving the map turns with me, and I am low on it, so that more of the road ahead shows.
  $effect(() => {
    if (phase !== 'on' || !map || !driving || !me || loose) return;
    map.easeTo({ center: [me.spot.lon, me.spot.lat], bearing: me.to ?? 0, pitch: 50, zoom: 16, padding: { top: Math.round(box.clientHeight * 0.45), bottom: 0, left: 0, right: 0 }, duration: host.calm ? 0 : 950, easing: (x) => x });
  });
  let was = false;
  $effect(() => {
    if (phase !== 'on' || !map) return;
    if (driving !== was) { was = driving; loose = false; map.resize(); if (!driving) { map.easeTo({ bearing: 0, pitch: 0, padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: 0 }); } }
  });
  export function go(p: Spot, zoom = 14) { map?.easeTo({ center: [p.lon, p.lat], zoom, duration: host.calm ? 0 : 900 }); }
  /** Shows all of these at once. */
  export function fit(all: Spot[]) {
    if (!map || !all.length) return;
    const a = all.map((p) => p.lat), o = all.map((p) => p.lon);
    map.fitBounds([[Math.min(...o), Math.min(...a)], [Math.max(...o), Math.max(...a)]], { padding: 46, maxZoom: 15, duration: host.calm ? 0 : 900 });
  }
</script>

<div class="atlas" class:driving>
  <div class="box" bind:this={box} role="application" aria-label={t('Map')}></div>
  {#if phase === 'wait'}<p class="say">{t('One moment…')}</p>{:else if phase === 'bad'}<p class="say" role="alert">{t('The map could not be drawn here. The list works without it.')}</p>{/if}
  {#if missing}<p class="say low" role="alert">{t('Some of the map did not load. Check the connection.')}</p>{/if}
  {#if phase === 'on' && far && kind !== '*' && !driving}<p class="say low">{t('Come closer to see only these.')}</p>{/if}
  {#if aim}<svg class="aim" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4v14 M24 30v14 M4 24h14 M30 24h14" /><circle cx="24" cy="24" r="3" /></svg>{/if}
  {#if phase === 'on' && !driving}<div class="near"><button aria-label={t('Closer')} onclick={() => map?.zoomIn()}>+</button><button aria-label={t('Farther')} onclick={() => map?.zoomOut()}>−</button></div>{/if}
  {#if driving && loose}<button class="btn back" onclick={() => (loose = false)}>{t('Back to where I am')}</button>{/if}
  <p class="from"><a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></p>
</div>

<style>
  .atlas { position: relative; height: 100%; min-height: 200px; overflow: hidden; background: #14110c; } .box { position: absolute; inset: 0; touch-action: none; }
  /* What MapLibre asks of its own pieces; the rest of its looks are not used. */
  .box :global(.maplibregl-canvas-container), .box :global(.maplibregl-canvas) { position: absolute; inset: 0; outline-offset: -3px; } .box :global(.maplibregl-canvas-container) { touch-action: none; cursor: grab; } .box :global(.maplibregl-control-container) { display: none; }
  .say { position: absolute; top: 45%; inset-inline: 20px; margin: 0; text-align: center; color: #f6ecd8; pointer-events: none; } .say.low { top: 12px; inset-inline: 64px; padding: 8px 14px; border-radius: 14px; background: rgb(13 11 8 / 0.82); font-size: 0.92rem; }
  .near { position: absolute; inset-inline-end: 10px; top: 10px; display: grid; gap: 8px; } .near button { width: 46px; height: 46px; border: 1px solid #4a4130; border-radius: 14px; background: rgb(13 11 8 / 0.86); color: #f6ecd8; font: 500 1.5rem/1 var(--ui-font); cursor: pointer; }
  .aim { position: absolute; left: 50%; top: 50%; width: 56px; height: 56px; margin: -28px 0 0 -28px; fill: #ff6a33; stroke: #ff6a33; stroke-width: 3.5; stroke-linecap: round; pointer-events: none; }
  .back { position: absolute; left: 50%; bottom: 190px; transform: translateX(-50%); white-space: nowrap; }
  .from { position: absolute; bottom: 0; inset-inline-end: 0; margin: 0; padding: 2px 8px; border-start-start-radius: 8px; background: rgb(13 11 8 / 0.66); font-size: 0.68rem; } .from a { color: #ddcfb6; text-decoration: none; }
  .driving .from { bottom: 152px; }
</style>
