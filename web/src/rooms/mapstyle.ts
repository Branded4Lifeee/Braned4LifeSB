// How the map looks: the night and day of this app over open map data
// (OpenMapTiles' layers, served by OpenFreeMap). Written by hand, so that only
// what a driver or someone looking for a church needs is drawn.
import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';

const NIGHT = { land: '#14110c', wood: '#1a1b11', town: '#1c1711', water: '#16262e', river: '#1e3540', line: '#4a4130', big: '#9a7740', main: '#6d5a38', road: '#4b4231', small: '#332d22', edge: '#0d0b08', text: '#f3e8d2', soft: '#b3a68c', halo: '#0d0b08', house: '#221d15' };
const DAY: typeof NIGHT = { land: '#f4eee1', wood: '#e2e5cb', town: '#ebe3d2', water: '#b9d3dc', river: '#a3c4d0', line: '#b9a98a', big: '#e0a84e', main: '#f2cd86', road: '#ffffff', small: '#fdfaf2', edge: '#cdbf9f', text: '#2a2118', soft: '#6b5d48', halo: '#f8f3e8', house: '#e2d8c3' };

export function mapStyle(night: boolean): StyleSpecification {
  const c = night ? NIGHT : DAY;
  const src = { source: 'land' } as const;
  const width = (a: number, b: number, d: number) => ['interpolate', ['exponential', 1.5], ['zoom'], 6, a, 12, b, 18, d] as never;
  const of = (...k: string[]) => ['in', ['get', 'class'], ['literal', k]] as never;
  const font = { 'text-font': ['Noto Sans Regular'] }, bold = { 'text-font': ['Noto Sans Bold'] };
  const name = ['coalesce', ['get', 'name:latin'], ['get', 'name']] as never;
  const road = (id: string, filter: never, minzoom: number, color: string, w: [number, number, number]): LayerSpecification[] => [
    { id: `${id}-edge`, type: 'line', ...src, 'source-layer': 'transportation', filter, minzoom: Math.max(minzoom, 9), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': c.edge, 'line-width': width(w[0] + 0.6, w[1] + 1.6, w[2] + 4) } },
    { id, type: 'line', ...src, 'source-layer': 'transportation', filter, minzoom, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': width(...w) } },
  ];
  const place = (id: string, kinds: string[], minzoom: number, maxzoom: number, size: number, color: string, strong = false): LayerSpecification => ({ id, type: 'symbol', ...src, 'source-layer': 'place', filter: of(...kinds), minzoom, maxzoom, layout: { ...(strong ? bold : font), 'text-field': name, 'text-size': ['interpolate', ['linear'], ['zoom'], 5, size - 2, 13, size + 4] as never, 'text-max-width': 8, 'symbol-sort-key': ['get', 'rank'] as never }, paint: { 'text-color': color, 'text-halo-color': c.halo, 'text-halo-width': 1.6 } });
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: { land: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
    layers: [
      { id: 'ground', type: 'background', paint: { 'background-color': c.land } },
      { id: 'town', type: 'fill', ...src, 'source-layer': 'landuse', filter: of('residential', 'suburb', 'neighbourhood'), paint: { 'fill-color': c.town } },
      { id: 'wood', type: 'fill', ...src, 'source-layer': 'landcover', filter: of('wood', 'grass'), paint: { 'fill-color': c.wood, 'fill-opacity': 0.8 } },
      { id: 'park', type: 'fill', ...src, 'source-layer': 'park', paint: { 'fill-color': c.wood, 'fill-opacity': 0.7 } },
      { id: 'river', type: 'line', ...src, 'source-layer': 'waterway', minzoom: 8, paint: { 'line-color': c.river, 'line-width': width(0.4, 1.2, 5) } },
      { id: 'water', type: 'fill', ...src, 'source-layer': 'water', paint: { 'fill-color': c.water } },
      { id: 'house', type: 'fill', ...src, 'source-layer': 'building', minzoom: 14, paint: { 'fill-color': c.house } },
      ...road('small', of('minor', 'service', 'track'), 12, c.small, [0, 0.8, 14]),
      ...road('road', of('secondary', 'tertiary'), 9, c.road, [0.3, 1.8, 20]),
      ...road('main', of('primary', 'trunk'), 6, c.main, [0.6, 2.6, 24]),
      ...road('big', of('motorway'), 4, c.big, [0.9, 3.4, 28]),
      { id: 'state', type: 'line', ...src, 'source-layer': 'boundary', filter: ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]] as never, paint: { 'line-color': c.line, 'line-width': 1, 'line-dasharray': [3, 2] } },
      { id: 'country', type: 'line', ...src, 'source-layer': 'boundary', filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]] as never, paint: { 'line-color': c.line, 'line-width': 1.8 } },
      { id: 'street', type: 'symbol', ...src, 'source-layer': 'transportation_name', minzoom: 13, layout: { ...font, 'symbol-placement': 'line', 'text-field': name, 'text-size': 13 }, paint: { 'text-color': c.soft, 'text-halo-color': c.halo, 'text-halo-width': 1.6 } },
      { id: 'number', type: 'symbol', ...src, 'source-layer': 'transportation_name', minzoom: 8, filter: ['has', 'ref'] as never, layout: { ...bold, 'symbol-placement': 'line', 'symbol-spacing': 360, 'text-rotation-alignment': 'viewport', 'text-field': ['get', 'ref'] as never, 'text-size': 11 }, paint: { 'text-color': c.text, 'text-halo-color': c.halo, 'text-halo-width': 2.4 } },
      place('hamlet', ['village', 'suburb', 'hamlet'], 11, 16, 12, c.soft),
      place('towns', ['town'], 8, 15, 12, c.text),
      place('cities', ['city'], 4, 14, 13, c.text, true),
      place('states', ['state'], 3, 6, 11, c.soft),
    ],
  };
}
