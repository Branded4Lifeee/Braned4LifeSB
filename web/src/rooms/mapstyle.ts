// How the map looks: a full street map by day, by night, and over pictures
// taken from above. The data is OpenMapTiles' (served by OpenFreeMap), the
// hills are the open Terrain Tiles on AWS, the pictures the National Map's of
// the United States. Drawn by hand, so that the places are ours to tap.
import type { LayerSpecification, Map as Chart, StyleSpecification } from 'maplibre-gl';
import { SIGNS, type Group } from './mapicons';

export type Look = 'day' | 'night' | 'above';
const DAY = {
  land: '#f4f1e9', town: '#eeebe2', shops: '#f8eed6', works: '#e9e7ea', school: '#e5ecf8', care: '#fbe2e1', wood: '#bddfb0', grass: '#d5ebc8', park: '#c6e6b8', sand: '#f4ebc6', rock: '#e5e1d8', ice: '#f3f9fb', farm: '#f0eed9', grave: '#cfe0c4', water: '#9ed2ec', river: '#8fc8e6',
  house: '#e2ddd2', houseLine: '#cdc6b8', runway: '#d9d9e2', rail: '#b3aea4', border: '#8f86a0',
  big: '#f8b751', bigEdge: '#d98f1f', main: '#fde293', mainEdge: '#dfbd57', road: '#ffffff', roadEdge: '#cbc4b6', small: '#ffffff', smallEdge: '#d6d0c3', path: '#a99f8c',
  text: '#2b2a28', soft: '#5f5b53', street: '#4c4943', wet: '#2e6f92', green: '#2f7040', halo: '#ffffff',
};
const NIGHT: typeof DAY = {
  land: '#1d2027', town: '#22252d', shops: '#2a2823', works: '#25262d', school: '#222a38', care: '#33242a', wood: '#1a3226', grass: '#1f3429', park: '#1d3a2a', sand: '#33301f', rock: '#292a2e', ice: '#35414a', farm: '#23261f', grave: '#21322a', water: '#12324a', river: '#1b4460',
  house: '#2d313b', houseLine: '#3a3f4b', runway: '#353945', rail: '#5a5e69', border: '#857c9c',
  big: '#b9823a', bigEdge: '#14161b', main: '#776640', mainEdge: '#14161b', road: '#4a4f5d', roadEdge: '#14161b', small: '#3c414d', smallEdge: '#14161b', path: '#6d6a62',
  text: '#f1ece0', soft: '#b5b0a4', street: '#d3cec2', wet: '#86bfdf', green: '#8fc79d', halo: '#14161b',
};
const ABOVE: typeof DAY = { ...NIGHT, big: '#ffc566', main: '#ffe7a3', road: '#ffffff', small: '#ffffff', path: '#e8dfc8', river: '#7cc4ec', text: '#ffffff', soft: '#f0ead9', street: '#ffffff', wet: '#c4e7fb', green: '#c9f0d0', border: '#ffffff', halo: '#101216' };
const GROUP: Record<Group, [string, string]> = { food: ['#e8742c', '#ffb27d'], shop: ['#3b7de0', '#9cc3ff'], car: ['#4a5fc4', '#b3bfff'], care: ['#d93a3a', '#ff9f9a'], bed: ['#c2408c', '#ffa6d8'], green: ['#2f8a4b', '#95d9a8'], sight: ['#0f8a95', '#86dbe3'], civic: ['#66707f', '#c3cad6'] };
/** What one can look for on the map at a tap. */
export const WANTS: Record<string, string[]> = { gas: ['fuel', 'charging_station'], food: ['restaurant', 'fast_food', 'food_court', 'ice_cream', 'bakery'], coffee: ['cafe'], groceries: ['grocery', 'shop'], bed: ['lodging', 'campsite'], repair: ['car'], care: ['hospital', 'pharmacy', 'doctors', 'clinic'], parking: ['parking', 'motorcycle_parking'], toilets: ['toilets'] };

type Any = any; // The little language of the map's styles is not worth typing out.
const DEM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';

export function mapStyle(look: Look, deep: boolean): StyleSpecification {
  const c = look === 'day' ? DAY : look === 'night' ? NIGHT : ABOVE, above = look === 'above', tint = look === 'day' ? 0 : 1;
  const src = { source: 'land' } as const;
  const is = (k: string, ...v: string[]): Any => ['in', ['get', k], ['literal', v]];
  const all = (...f: Any[]): Any => ['all', ...f], not = (f: Any): Any => ['!', f];
  const grow = (...s: number[]): Any => ['interpolate', ['exponential', 1.5], ['zoom'], ...s];
  const font = { 'text-font': ['Noto Sans Regular'] }, bold = { 'text-font': ['Noto Sans Bold'] }, slant = { 'text-font': ['Noto Sans Italic'] };
  const name: Any = ['coalesce', ['get', `name:${typeof document === 'undefined' ? 'en' : document.documentElement.lang.slice(0, 2) || 'en'}`], ['get', 'name:latin'], ['get', 'name']];
  const letters = (color: string, halo = 1.5): Any => ({ 'text-color': color, 'text-halo-color': c.halo, 'text-halo-width': halo });
  const ground = (id: string, layer: string, filter: Any, color: string, more: Any = {}): LayerSpecification => ({ id, type: 'fill', ...src, 'source-layer': layer, filter, paint: { 'fill-color': color, 'fill-antialias': false }, ...more });

  // The roads, from the smallest up: first every edge, then every road, so that they run into each other.
  const kinds: [string, Any, number, number[], string, string][] = [
    ['service', all(is('class', 'service', 'track'), ['!=', ['get', 'ramp'], 1]), 14, [14, 0.6, 16, 3, 20, 14], c.small, c.smallEdge],
    ['minor', is('class', 'minor', 'busway', 'raceway'), 12, [12, 0.5, 14, 2.4, 17, 11, 20, 36], c.small, c.smallEdge],
    ['ramp', all(['==', ['get', 'ramp'], 1], not(is('class', 'motorway', 'trunk'))), 13, [13, 1, 16, 5, 20, 22], c.main, c.mainEdge],
    ['tertiary', all(is('class', 'tertiary'), ['!=', ['get', 'ramp'], 1]), 10, [10, 0.5, 13, 2.4, 17, 13, 20, 40], c.road, c.roadEdge],
    ['secondary', all(is('class', 'secondary'), ['!=', ['get', 'ramp'], 1]), 8, [8, 0.5, 13, 3, 17, 15, 20, 44], c.road, c.roadEdge],
    ['primary', all(is('class', 'primary'), ['!=', ['get', 'ramp'], 1]), 7, [7, 0.6, 13, 3.6, 17, 17, 20, 48], c.main, c.mainEdge],
    ['bigramp', all(['==', ['get', 'ramp'], 1], is('class', 'motorway', 'trunk')), 11, [11, 0.8, 14, 3, 17, 10, 20, 26], c.big, c.bigEdge],
    ['trunk', all(is('class', 'trunk'), ['!=', ['get', 'ramp'], 1]), 5, [5, 0.6, 13, 4, 17, 18, 20, 50], c.big, c.bigEdge],
    ['motorway', all(is('class', 'motorway'), ['!=', ['get', 'ramp'], 1]), 4, [4, 0.7, 9, 2.2, 13, 4.8, 17, 20, 20, 54], c.big, c.bigEdge],
  ];
  const wider = (w: number[]) => w.map((x, i) => (i % 2 ? x + (x > 8 ? 3 : 1.6) : x));
  const roads = (stage: 'under' | 'on' | 'over'): LayerSpecification[] => {
    const where: Any = stage === 'on' ? not(is('brunnel', 'tunnel', 'bridge')) : ['==', ['get', 'brunnel'], stage === 'under' ? 'tunnel' : 'bridge'];
    const line = (edge: boolean): LayerSpecification[] => kinds.map(([id, f, min, w, fill, rim]) => ({
      id: `${stage}-${id}${edge ? '-edge' : ''}`, type: 'line', ...src, 'source-layer': 'transportation', filter: all(['!=', ['geometry-type'], 'Polygon'], where, f), minzoom: stage === 'on' && !edge ? min : Math.max(min, edge ? 8 : 12),
      layout: { 'line-cap': stage === 'on' ? 'round' : 'butt', 'line-join': 'round' },
      paint: { 'line-color': edge ? rim : fill, 'line-width': grow(...(edge ? wider(w) : w)), ...(stage === 'under' ? { 'line-opacity': edge ? 0.5 : 0.45 } : above ? { 'line-opacity': edge ? 0.35 : 0.6 } : {}), ...(stage === 'under' && edge ? { 'line-dasharray': [3, 2] } : {}) },
    }));
    return [...line(true), ...line(false)];
  };
  const shield = (id: string, net: Any, minzoom: number, pic: string, color: string): LayerSpecification => ({ id, type: 'symbol', ...src, 'source-layer': 'transportation_name', minzoom, filter: all(['has', 'ref'], ['<=', ['get', 'ref_length'], 6], ['!=', ['geometry-type'], 'Point'], net), layout: { ...bold, 'symbol-placement': 'line', 'symbol-spacing': 320, 'icon-image': ['concat', pic, ['get', 'ref_length']] as Any, 'icon-rotation-alignment': 'viewport', 'text-rotation-alignment': 'viewport', 'text-field': ['get', 'ref'] as Any, 'text-size': 10.5, 'text-offset': [0, 0.05] }, paint: { 'text-color': color } });
  const place = (id: string, filter: Any, minzoom: number, maxzoom: number, sizes: number[], color: string, face: Any = font, more: Any = {}): LayerSpecification => ({ id, type: 'symbol', ...src, 'source-layer': 'place', filter, minzoom, maxzoom, layout: { ...face, 'text-field': name, 'text-size': ['interpolate', ['linear'], ['zoom'], ...sizes] as Any, 'text-max-width': 8, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 99] as Any, ...more }, paint: letters(color, 1.8) });
  const groupColor: Any = ['match', ['get', 'class'], ...(Object.keys(GROUP) as Group[]).flatMap((g) => [Object.keys(SIGNS).filter((k) => SIGNS[k][0] === g), GROUP[g][tint]]), c.soft];
  // Churches come from our own list; the rest of these only crowd the map.
  const shown = not(is('class', 'place_of_worship', 'entrance', 'gate', 'bollard', 'lift_gate', 'cycle_barrier', 'stile', 'sally_port', 'toll_booth', 'waste_basket', 'recycling', 'bicycle_parking', 'bicycle_rental', 'bench', 'swimming', 'office', 'atm', 'aerialway', 'picnic_site', 'shelter', 'hackerspace'));
  const places = (id: string, filter: Any, minzoom: number): LayerSpecification => ({ id, type: 'symbol', ...src, 'source-layer': 'poi', minzoom, filter: all(shown, ['has', 'name'], filter), layout: { ...font, 'icon-image': ['coalesce', ['image', ['concat', 'p-', ['get', 'class']]], ['image', 'p-']] as Any, 'icon-size': 0.9, 'text-field': name, 'text-size': 12, 'text-anchor': 'top', 'text-offset': [0, 1], 'text-max-width': 8, 'text-optional': true, 'symbol-sort-key': ['get', 'rank'] as Any }, paint: letters(groupColor) });
  const fine = is('class', 'parking', 'motorcycle_parking', 'toilets', 'bus', 'playground', 'pitch', 'information', 'drinking_water', 'charging_station');
  const level = (n: number): Any => ['==', ['to-number', ['get', 'admin_level']], n];

  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      land: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
      ...(above ? { above: { type: 'raster', tiles: ['https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 16 } } : { hills: { type: 'raster-dem', tiles: [DEM], encoding: 'terrarium', tileSize: 256, maxzoom: 12 } }),
      ...(deep ? { rise: { type: 'raster-dem', tiles: [DEM], encoding: 'terrarium', tileSize: 256, maxzoom: 12 } } : {}),
    } as StyleSpecification['sources'],
    ...(deep ? { terrain: { source: 'rise', exaggeration: 1.2 }, sky: { 'sky-color': look === 'day' ? '#8cc6ee' : '#0f1a2b', 'horizon-color': look === 'day' ? '#e9f2f6' : '#2b3446', 'fog-color': look === 'day' ? '#eef1ee' : '#1d2027', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.85 } } : {}),
    light: { anchor: 'viewport', intensity: 0.25 },
    layers: [
      { id: 'ground', type: 'background', paint: { 'background-color': above ? '#101a22' : c.land } },
      ...(above ? [{ id: 'above', type: 'raster', source: 'above', paint: { 'raster-fade-duration': 120 } } as LayerSpecification] : [
        ground('farm', 'landcover', is('class', 'farmland'), c.farm),
        ground('town', 'landuse', is('class', 'residential', 'suburb', 'neighbourhood', 'quarter'), c.town),
        ground('shops', 'landuse', is('class', 'commercial', 'retail'), c.shops),
        ground('works', 'landuse', is('class', 'industrial', 'railway', 'garages', 'quarry', 'military', 'dam'), c.works),
        ground('school', 'landuse', is('class', 'school', 'university', 'college', 'kindergarten', 'library'), c.school),
        ground('care', 'landuse', is('class', 'hospital'), c.care),
        ground('grass', 'landcover', is('class', 'grass', 'wetland'), c.grass),
        ground('wood', 'landcover', is('class', 'wood'), c.wood, { paint: { 'fill-color': c.wood, 'fill-opacity': 0.75, 'fill-antialias': false } }),
        ground('sand', 'landcover', is('class', 'sand'), c.sand),
        ground('rock', 'landcover', is('class', 'rock'), c.rock),
        ground('ice', 'landcover', is('class', 'ice'), c.ice),
        ground('park', 'park', ['!=', ['geometry-type'], 'Point'], c.park, { paint: { 'fill-color': c.park, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0.5, 12, 0.85] } }),
        ground('grave', 'landuse', is('class', 'cemetery'), c.grave),
        ground('play', 'landuse', is('class', 'pitch', 'track', 'playground', 'stadium', 'zoo', 'theme_park'), c.grass, { minzoom: 12, paint: { 'fill-color': c.grass, 'fill-outline-color': c.green } }),
        { id: 'hills', type: 'hillshade', source: 'hills', maxzoom: 16, paint: { 'hillshade-exaggeration': ['interpolate', ['linear'], ['zoom'], 5, 0.25, 10, 0.4, 15, 0.2] as Any, 'hillshade-shadow-color': look === 'day' ? '#6c6550' : '#05070a', 'hillshade-highlight-color': look === 'day' ? '#ffffff' : '#3a4150', 'hillshade-accent-color': look === 'day' ? '#8c8670' : '#0b0e13' } } as LayerSpecification,
        ground('water', 'water', ['!=', ['get', 'brunnel'], 'tunnel'], c.water, { paint: { 'fill-color': c.water } }),
        ground('runways', 'aeroway', ['==', ['geometry-type'], 'Polygon'], c.runway, { minzoom: 11 }),
        { id: 'runway', type: 'line', ...src, 'source-layer': 'aeroway', minzoom: 11, filter: ['==', ['geometry-type'], 'LineString'] as Any, paint: { 'line-color': c.runway, 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 11, ['match', ['get', 'class'], 'runway', 3, 0.6], 17, ['match', ['get', 'class'], 'runway', 50, 14]] as Any } } as LayerSpecification,
      ]),
      { id: 'river', type: 'line', ...src, 'source-layer': 'waterway', minzoom: 8, filter: ['!=', ['get', 'brunnel'], 'tunnel'] as Any, paint: { 'line-color': c.river, 'line-width': ['interpolate', ['exponential', 1.4], ['zoom'], 8, ['match', ['get', 'class'], 'river', 0.9, 0.2], 14, ['match', ['get', 'class'], 'river', 3, 1.2], 20, ['match', ['get', 'class'], 'river', 14, 6]] as Any, ...(above ? { 'line-opacity': 0.5 } : {}) } },
      { id: 'squares', type: 'fill', ...src, 'source-layer': 'transportation', filter: ['==', ['geometry-type'], 'Polygon'] as Any, minzoom: 14, paint: { 'fill-color': c.small, 'fill-opacity': above ? 0.15 : 0.6 } },
      ...roads('under'),
      { id: 'path', type: 'line', ...src, 'source-layer': 'transportation', minzoom: 14, filter: is('class', 'path', 'pedestrian'), layout: { 'line-join': 'round' }, paint: { 'line-color': c.path, 'line-width': grow(14, 0.8, 18, 3), 'line-dasharray': [2, 1.5] } },
      ...(above ? [] : [{ id: 'house', type: 'fill', ...src, 'source-layer': 'building', minzoom: 13, maxzoom: deep ? 15 : 24, paint: { 'fill-color': c.house, 'fill-outline-color': c.houseLine, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0, 14.5, 1] as Any } } as LayerSpecification]),
      ...roads('on'),
      { id: 'rail', type: 'line', ...src, 'source-layer': 'transportation', minzoom: 10, filter: all(is('class', 'rail', 'transit'), ['!=', ['get', 'brunnel'], 'tunnel']), paint: { 'line-color': c.rail, 'line-width': grow(10, 0.5, 14, 1.2, 20, 4) } },
      { id: 'ties', type: 'line', ...src, 'source-layer': 'transportation', minzoom: 14, filter: all(is('class', 'rail', 'transit'), ['!=', ['get', 'brunnel'], 'tunnel']), paint: { 'line-color': c.rail, 'line-dasharray': [0.25, 2.2], 'line-width': grow(14, 4, 20, 14) } },
      { id: 'ferry', type: 'line', ...src, 'source-layer': 'transportation', minzoom: 8, filter: is('class', 'ferry'), paint: { 'line-color': c.wet, 'line-dasharray': [4, 3], 'line-width': 1.2 } },
      ...roads('over'),
      { id: 'oneway', type: 'symbol', ...src, 'source-layer': 'transportation', minzoom: 15.5, filter: ['any', ['==', ['get', 'oneway'], 1], ['==', ['get', 'oneway'], -1]] as Any, layout: { 'symbol-placement': 'line', 'symbol-spacing': 130, 'icon-image': 'oneway', 'icon-rotate': ['case', ['==', ['get', 'oneway'], -1], 180, 0] as Any, 'icon-rotation-alignment': 'map', 'icon-size': 0.8 }, paint: { 'icon-opacity': 0.55 } },
      { id: 'county', type: 'line', ...src, 'source-layer': 'boundary', minzoom: 9, filter: all(level(6), ['!=', ['get', 'maritime'], 1]), paint: { 'line-color': c.border, 'line-width': 0.8, 'line-dasharray': [4, 3], 'line-opacity': 0.5 } },
      { id: 'state', type: 'line', ...src, 'source-layer': 'boundary', filter: all(level(4), ['!=', ['get', 'maritime'], 1]), paint: { 'line-color': c.border, 'line-width': grow(3, 0.7, 12, 2), 'line-dasharray': [5, 2, 1, 2] } },
      { id: 'country', type: 'line', ...src, 'source-layer': 'boundary', filter: all(level(2), ['!=', ['get', 'maritime'], 1]), paint: { 'line-color': c.border, 'line-width': grow(3, 1.2, 12, 3.4) } },
      ...(deep && !above ? [{ id: 'houses', type: 'fill-extrusion', ...src, 'source-layer': 'building', minzoom: 15, filter: ['!', ['to-boolean', ['get', 'hide_3d']]], paint: { 'fill-extrusion-color': c.house, 'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 15, 0, 15.6, ['coalesce', ['get', 'render_height'], 4]], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': 0.9 } } as Any as LayerSpecification] : []),

      // The words, the least of them first: what comes later is set down before it.
      { id: 'numbers', type: 'symbol', ...src, 'source-layer': 'housenumber', minzoom: 17, layout: { ...font, 'text-field': ['get', 'housenumber'] as Any, 'text-size': 10.5 }, paint: letters(c.soft, 1) },
      places('place-3', all(['>', ['get', 'rank'], 60], not(fine)), 16.3),
      places('place-fine', all(fine), 16),
      places('place-2', all(['>', ['get', 'rank'], 15], ['<=', ['get', 'rank'], 60], not(fine)), 15.3),
      places('place-1', all(['<=', ['get', 'rank'], 15], not(fine)), 14),
      { id: 'street', type: 'symbol', ...src, 'source-layer': 'transportation_name', minzoom: 14.5, filter: all(is('class', 'minor', 'service', 'track', 'path', 'pedestrian'), ['!=', ['geometry-type'], 'Point']), layout: { ...font, 'symbol-placement': 'line', 'symbol-spacing': 260, 'text-field': name, 'text-size': ['interpolate', ['linear'], ['zoom'], 14, 11, 18, 14] as Any }, paint: letters(c.street) },
      { id: 'avenue', type: 'symbol', ...src, 'source-layer': 'transportation_name', minzoom: 12, filter: all(is('class', 'motorway', 'trunk', 'primary', 'secondary', 'tertiary'), ['!=', ['geometry-type'], 'Point']), layout: { ...font, 'symbol-placement': 'line', 'symbol-spacing': 300, 'text-field': name, 'text-size': ['interpolate', ['linear'], ['zoom'], 12, 11, 18, 16] as Any }, paint: letters(c.text) },
      { id: 'creek', type: 'symbol', ...src, 'source-layer': 'waterway', minzoom: 12, layout: { ...slant, 'symbol-placement': 'line', 'symbol-spacing': 400, 'text-field': name, 'text-size': 12 }, paint: letters(c.wet) },
      { id: 'green', type: 'symbol', ...src, 'source-layer': 'park', minzoom: 9, filter: all(['==', ['geometry-type'], 'Point'], ['<=', ['coalesce', ['get', 'rank'], 9], 12]), layout: { ...slant, 'text-field': name, 'text-size': 12, 'text-max-width': 8 }, paint: letters(c.green) },
      { id: 'peak', type: 'symbol', ...src, 'source-layer': 'mountain_peak', minzoom: 11, layout: { ...font, 'text-field': ['concat', '▲\n', name, '\n', ['case', ['has', 'customary_ft'], ['concat', ['to-string', ['get', 'ele_ft']], ' ft'], ['concat', ['to-string', ['get', 'ele']], ' m']]] as Any, 'text-size': 11, 'symbol-sort-key': ['get', 'rank'] as Any }, paint: letters(c.soft) },
      { id: 'exit', type: 'symbol', ...src, 'source-layer': 'transportation_name', minzoom: 13, filter: all(['==', ['geometry-type'], 'Point'], ['has', 'ref'], is('subclass', 'junction')), layout: { ...bold, 'text-field': ['concat', 'EXIT ', ['get', 'ref']] as Any, 'text-size': 10 }, paint: { 'text-color': '#ffffff', 'text-halo-color': '#1d7a46', 'text-halo-width': 2.5 } },
      shield('way-state', is('network', 'us-state'), 10, 's-state-', '#1b1b1b'),
      shield('way-other', not(is('network', 'us-state', 'us-highway', 'us-interstate')), 11, 's-road-', '#1b1b1b'),
      shield('way-us', is('network', 'us-highway'), 8, 's-us-', '#1b1b1b'),
      shield('way-inter', is('network', 'us-interstate'), 6, 's-inter-', '#ffffff'),
      { id: 'airport', type: 'symbol', ...src, 'source-layer': 'aerodrome_label', minzoom: 9, filter: ['has', 'iata'] as Any, layout: { ...bold, 'icon-image': 'p-airport', 'text-field': name, 'text-size': 12, 'text-anchor': 'top', 'text-offset': [0, 1], 'text-max-width': 9, 'text-optional': true }, paint: letters(GROUP.civic[tint]) },
      { id: 'sea', type: 'symbol', ...src, 'source-layer': 'water_name', filter: ['==', ['geometry-type'], 'Point'] as Any, layout: { ...slant, 'text-field': name, 'text-size': ['interpolate', ['linear'], ['zoom'], 2, 11, 12, 15] as Any, 'text-max-width': 6, 'text-letter-spacing': 0.08 }, paint: letters(c.wet, 1) },
      { id: 'lake', type: 'symbol', ...src, 'source-layer': 'water_name', filter: ['==', ['geometry-type'], 'LineString'] as Any, layout: { ...slant, 'symbol-placement': 'line', 'text-field': name, 'text-size': 13 }, paint: letters(c.wet, 1) },
      place('quarter', is('class', 'suburb', 'quarter', 'neighbourhood'), 12, 16.5, [12, 11, 16, 14], c.soft, font, { 'text-transform': 'uppercase', 'text-letter-spacing': 0.08 }),
      place('village', is('class', 'village', 'hamlet', 'isolated_dwelling'), 10, 16, [10, 11, 15, 16], c.text),
      place('towns', is('class', 'town'), 7.5, 15, [8, 11, 14, 19], c.text, bold),
      place('states', is('class', 'state', 'province'), 3, 7.5, [3, 10, 7, 15], c.soft, font, { 'text-transform': 'uppercase', 'text-letter-spacing': 0.12 }),
      place('cities', is('class', 'city'), 4, 14, [4, 11, 8, 16, 13, 24], c.text, bold),
      place('countries', is('class', 'country'), 1, 6, [2, 11, 5, 17], c.text, bold),
    ],
  };
}

/** The layers a tap can hit, and what one wants to be shown. */
export const PLACES = ['wanted', 'place-1', 'place-2', 'place-fine', 'place-3', 'airport'];
export function wanted(look: Look): LayerSpecification {
  const color: Any = ['match', ['get', 'class'], ...(Object.keys(GROUP) as Group[]).flatMap((g) => [Object.keys(SIGNS).filter((k) => SIGNS[k][0] === g), GROUP[g][look === 'day' ? 0 : 1]]), '#888888'];
  return { id: 'wanted', type: 'symbol', source: 'land', 'source-layer': 'poi', minzoom: 11, filter: ['==', ['get', 'class'], '-'] as Any, layout: { 'icon-image': ['coalesce', ['image', ['concat', 'p-', ['get', 'class']]], ['image', 'p-']] as Any, 'icon-size': 1.35, 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'text-font': ['Noto Sans Bold'], 'text-field': ['coalesce', ['get', 'name:latin'], ['get', 'name'], ''] as Any, 'text-size': 12.5, 'text-anchor': 'top', 'text-offset': [0, 1.4], 'text-max-width': 8, 'text-optional': true }, paint: { 'text-color': color, 'text-halo-color': look === 'day' ? '#ffffff' : '#14161b', 'text-halo-width': 1.8 } };
}

/** Draws the signs, the road numbers' shields and the arrows into the map. */
export function signs(m: Chart) {
  const put = (id: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
    if (m.hasImage(id)) return;
    const s = 3, k = document.createElement('canvas'); k.width = w * s; k.height = h * s;
    const g = k.getContext('2d')!; g.scale(s, s); draw(g);
    m.addImage(id, g.getImageData(0, 0, k.width, k.height), { pixelRatio: s });
  };
  const badge = (g: CanvasRenderingContext2D, color: string, d?: string) => {
    g.beginPath(); g.arc(13, 13, 11.5, 0, 7); g.fillStyle = '#ffffff'; g.fill();
    g.beginPath(); g.arc(13, 13, 10.2, 0, 7); g.fillStyle = color; g.fill();
    g.fillStyle = '#ffffff';
    if (d) { g.translate(6.25, 6.25); g.scale(0.9, 0.9); g.fill(new Path2D(d)); } else { g.beginPath(); g.arc(13, 13, 3.4, 0, 7); g.fill(); }
  };
  for (const [k, [group, d]] of Object.entries(SIGNS)) put(`p-${k}`, 26, 26, (g) => badge(g, GROUP[group][0], d));
  put('p-', 26, 26, (g) => badge(g, '#7c8694'));
  put('church', 30, 30, (g) => { g.beginPath(); g.arc(15, 15, 14, 0, 7); g.fillStyle = '#171009'; g.fill(); g.beginPath(); g.arc(15, 15, 12.2, 0, 7); g.fillStyle = '#e8b04a'; g.fill(); g.fillStyle = '#171009'; g.fillRect(13.5, 7, 3, 16); g.fillRect(9.2, 11, 11.6, 3); });
  put('oneway', 20, 10, (g) => { g.strokeStyle = '#7d7a72'; g.lineWidth = 1.8; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(2, 5); g.lineTo(17, 5); g.moveTo(13, 1.8); g.lineTo(17, 5); g.lineTo(13, 8.2); g.stroke(); });
  for (let n = 1; n <= 6; n++) {
    const w = Math.max(20, 9 + n * 6.6);
    const crest = (g: CanvasRenderingContext2D, i: number) => { g.beginPath(); g.moveTo(3 + i, 2 + i); g.quadraticCurveTo(w / 4, 4 + i, w / 2, 1.2 + i); g.quadraticCurveTo((w * 3) / 4, 4 + i, w - 3 - i, 2 + i); g.quadraticCurveTo(w + 1 - i * 1.6, 15, w / 2, 20.6 - i); g.quadraticCurveTo(-1 + i * 1.6, 15, 3 + i, 2 + i); g.closePath(); };
    put(`s-inter-${n}`, w, 22, (g) => { crest(g, 0); g.fillStyle = '#ffffff'; g.fill(); g.save(); crest(g, 1.1); g.clip(); g.fillStyle = '#2b58a8'; g.fillRect(0, 0, w, 22); g.fillStyle = '#c23b36'; g.fillRect(0, 0, w, 5.6); g.restore(); });
    put(`s-us-${n}`, w, 22, (g) => { crest(g, 0); g.fillStyle = '#1b1b1b'; g.fill(); crest(g, 1.1); g.fillStyle = '#ffffff'; g.fill(); });
    const box = (r: number, edge: string, fill: string) => (g: CanvasRenderingContext2D) => { g.beginPath(); g.roundRect(0.5, 0.5, w - 1, 17, r); g.fillStyle = edge; g.fill(); g.beginPath(); g.roundRect(1.6, 1.6, w - 3.2, 14.8, Math.max(1, r - 1)); g.fillStyle = fill; g.fill(); };
    put(`s-state-${n}`, w, 18, box(8.5, '#1b1b1b', '#ffffff'));
    put(`s-road-${n}`, w, 18, box(4, '#8d8778', '#fff7dd'));
  }
}
