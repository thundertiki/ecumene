// MapLibre globe: a present-day land base, plus swappable "borders" polygons and "labels" points for the date.
import maplibregl, { Map as MLMap, GeoJSONSource, FilterSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { feature, mesh as arcs } from 'topojson-client';
import type { Topology } from 'topojson-specification';
import type { FeatureCollection, Feature } from 'geojson';
import { type Pick, type Tier, onMap } from './borders';
import { type Layers, fetchLayers } from './border-file';
import { covers } from './globe-shapes';
import { dateNumber } from './mesh';
import { labelsOn } from './names';
import type { Arrow, Front } from './tours';
import { type EventRow, showFrom, stepFor } from './events';
import { type CapitalRow, capitalSpans } from './capitals';
import { catmullRom, arrowBearing, routeUntil } from './routes';
import { type LandMesh, SpreadLayer, landMesh } from './spread-layer';
import type { SpreadFile } from './spreads';
import { Meshes, Sweep } from './sweep';

/** Common shape for a border feature, whatever dataset it came from. Raw props kept for date lookups. */
export interface Place {
  tier: Tier;
  props: Record<string, any>;
}

/** What a tap landed on: a country/polity, a dated event, or an early-human site. */
export type Hit =
  | { kind: 'place'; place: Place }
  | { kind: 'event'; props: Record<string, any> }
  | { kind: 'capital'; props: { city: number; span: number } }
  | { kind: 'site'; props: Record<string, any> }
  | { kind: 'spread'; card: SourcedCard };

/** A card whose text names its own source. `source` is HTML. */
export interface SourcedCard { name: string; meta: string[]; text: string; source: string }

const cache = new Map<string, Promise<Layers>>();

function load(url: string, tier: Tier): Promise<Layers> {
  if (!cache.has(url)) {
    const p = fetchLayers(url, tier);
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return cache.get(url)!;
}

const NEUTRAL = '#39414d';
const LAND = '#343b45';

let blank: Promise<ArrayBuffer> | null = null;
function blankTile(): Promise<ArrayBuffer> {
  return (blank ??= new Promise((res) => {
    const c = document.createElement('canvas');
    c.width = c.height = 1;
    c.toBlob((b) => res(b!.arrayBuffer()));
  }));
}

// Glyph ranges ship as base64 JSON (some hosts won't serve .pbf); this protocol decodes them for MapLibre.
let fontsBase = '';
maplibregl.addProtocol('hgfont', async (params) => {
  const [stack, range] = params.url.replace('hgfont://', '').split('/');
  const res = await fetch(`${fontsBase}${stack}/${range}.json`);
  if (!res.ok) throw new Error(`glyphs ${res.status}`);
  const bin = atob(await res.json());
  const data = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i);
  return { data: data.buffer };
});

const OFF: FilterSpecification = ['boolean', false];
/** Shortest time between two sets of names, less than between two changes at the highest speed of Play. */
const NAMES_MS = 120;
/** The layers that draw the borders at rest; while the date moves, sweep.ts does. */
const AT_REST = ['peoples-fill', 'peoples-line', 'states-ground', 'borders-fill', 'borders-line'];
/** Peoples' names are paler than states'. */
const LABEL_OPACITY = ['case', ['has', 'old'], 0.62, ['has', 'snap'], 0.75, 1] as any;
const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] };
const DARK = 'rgba(8, 13, 21, 0.88)';
const BRASS = '#f0c467';
const DOT_OPACITY = 0.95;
/** Capitals show from here: closer than the whole globe, about a continent on a phone. */
export const CAPITALS_FROM = 3;

const point = (coordinates: number[], properties: object) => ({ type: 'Feature', geometry: { type: 'Point', coordinates }, properties }) as Feature;

/** Meridians and parallels every 15 degrees. */
function graticule(): FeatureCollection {
  const line = (coordinates: number[][]) => ({ type: 'Feature', geometry: { type: 'LineString', coordinates }, properties: {} }) as Feature;
  const range = (a: number, b: number, step: number) => Array.from({ length: Math.floor((b - a) / step) + 1 }, (_, i) => a + i * step);
  return {
    type: 'FeatureCollection',
    features: [
      ...range(-180, 165, 15).map((x) => line(range(-75, 75, 5).map((y) => [x, y]))),
      ...range(-75, 75, 15).map((y) => line(range(-180, 180, 5).map((x) => [x, y]))),
    ],
  };
}

/** A treaty line bows away from the straight line between its ends, so lines that share a capital fan apart. */
function arc(from: [number, number], to: [number, number], bow: number): number[][] {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const mid = [(from[0] + to[0]) / 2 - dy * bow, (from[1] + to[1]) / 2 + dx * bow];
  return Array.from({ length: 33 }, (_, i) => {
    const t = i / 32;
    return [0, 1].map((k) => (1 - t) ** 2 * from[k] + 2 * t * (1 - t) * mid[k] + t ** 2 * to[k]);
  });
}

/** Round a hand-drawn line's corners (Chaikin, twice): it is approximate, and sharp angles look like measurements. */
function smooth(line: number[][]): number[][] {
  for (let n = 0; n < 2; n++) {
    const out = [line[0]];
    for (let i = 0; i < line.length - 1; i++) {
      const [a, b] = [line[i], line[i + 1]];
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    line = [...out, line[line.length - 1]];
  }
  return line;
}

/** Small mint arrowhead (pointing north) for early-human route tips. */
function arrowIcon(): ImageData {
  const s = 28;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d')!;
  g.shadowColor = 'rgba(127, 209, 185, 0.7)';
  g.shadowBlur = 4;
  g.fillStyle = '#bff5e5';
  g.beginPath();
  g.moveTo(s / 2, 3);
  g.lineTo(s - 5, s - 5);
  g.lineTo(s / 2, s - 10);
  g.lineTo(5, s - 5);
  g.closePath();
  g.fill();
  return g.getImageData(0, 0, s, s);
}

/** What a tour stop marks on the map: the place it is about, towns for orientation, and front lines. */
export interface Marks { pin?: { name: string; at: [number, number] }; towns: { name: string; at: [number, number] }[]; fronts: Front[] }

export class Globe {
  map: MLMap;
  private ready: Promise<void>;
  private shownFile = '';
  current: FeatureCollection | null = null;
  private filtered: { url?: string; now?: string | number } = {}; // what the layers show
  private named = ''; // the borders the names belong to
  private namedAt = 0;
  private nameTimer: ReturnType<typeof setTimeout> | undefined;
  private isReady = false;
  private meshes = new Meshes();
  private quick: Sweep;
  /** Settles once MapLibre's own layers show the borders again after quick changes of date. */
  private atRest: Promise<void> = Promise.resolve();

  constructor(container: string, private dataRoot: string, fontsUrl: string) {
    fontsBase = fontsUrl;
    this.map = new maplibregl.Map({
      container,
      style: {
        version: 8,
        projection: { type: 'globe' },
        // Glyphs ship with the app (pipeline/fonts.mjs) so it works where other hosts are blocked.
        glyphs: 'hgfont://{fontstack}/{range}',
        sky: {
          'sky-color': '#08101c', 'horizon-color': '#4f9bd0', 'sky-horizon-blend': 0.35,
          'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.72, 4.5, 0.55, 6.5, 0],
        },
        sources: {},
        layers: [{ id: 'ocean', type: 'background', paint: { 'background-color': '#143651' } }],
      },
      center: [20, 30],
      zoom: 1.6,
      attributionControl: { compact: true },
    });
    this.map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
    this.ready = new Promise<void>((res) => this.map.on('load', () => res())).then(() => this.addBase()).then(() => {
      this.addSweep();
      this.isReady = true;
    });
    this.quick = new Sweep(this.map);
    this.spread = new SpreadLayer(this.map);
    this.map.on('webglcontextrestored', () => {
      this.quick.lost();
      this.spread.lost();
      this.meshes.clear();
      this.map.once('styledata', () => this.addSweep());
    });
  }

  private addSweep() {
    if (!this.map.getLayer('sweep-fills')) this.map.addLayer(this.quick.fills, 'borders-bloc');
    if (!this.map.getLayer('sweep-lines')) this.map.addLayer(this.quick.lines, 'borders-hl-glow');
    if (!this.map.getLayer('spread-fill')) this.map.addLayer(this.spread.fill, 'borders-bloc');
    if (!this.map.getLayer('spread-front')) this.map.addLayer(this.spread.front, 'borders-line');
    if (!this.map.getLayer('spread-dots')) this.map.addLayer(this.spread.dots, 'spread-start-ring');
  }

  private async addBase() {
    const empty = EMPTY;
    const land = await load(`${this.dataRoot}/borders/c/ne.json`, 'C');
    this.map.addSource('graticule', { type: 'geojson', data: graticule() });
    this.map.addLayer({ id: 'graticule', type: 'line', source: 'graticule', paint: { 'line-color': '#8aa4c2', 'line-opacity': 0.05, 'line-width': 0.7 } });
    this.map.addSource('land', { type: 'geojson', data: land.borders });
    // A soft pale edge in the water along coasts, then the land over it.
    this.map.addLayer({
      id: 'coast', type: 'line', source: 'land', layout: { 'line-join': 'round' },
      paint: { 'line-color': '#7fb2dc', 'line-opacity': 0.16, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 2.2, 6, 8], 'line-blur': ['interpolate', ['linear'], ['zoom'], 1, 2, 6, 6] },
    });
    this.map.addLayer({ id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': LAND } });
    this.map.addSource('borders', { type: 'geojson', data: empty });
    this.map.addSource('labels', { type: 'geojson', data: empty });
    // Before 1886, under the states: peoples and cultures, fainter, as their areas are rough, and
    // fainter still (`old`) where a map of long before stands in for one that shows nobody. Where a state overlaps one,
    // `states-ground` keeps it from showing through.
    this.map.addLayer({
      id: 'peoples-fill', type: 'fill', source: 'borders', filter: OFF,
      paint: { 'fill-color': ['get', '_c'], 'fill-opacity': ['case', ['boolean', ['feature-state', 'sel'], false], 0.7, ['has', 'old'], 0.27, 0.4] },
    });
    this.map.addLayer({
      id: 'peoples-line', type: 'line', source: 'borders', filter: OFF, layout: { 'line-join': 'round' },
      paint: { 'line-color': '#0d141e', 'line-opacity': 0.35, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.4, 6, 1.2] },
    });
    this.map.addLayer({ id: 'states-ground', type: 'fill', source: 'borders', filter: OFF, paint: { 'fill-color': LAND } });
    this.map.addLayer({
      id: 'borders-fill', type: 'fill', source: 'borders',
      paint: { 'fill-color': ['get', '_c'], 'fill-opacity': ['case', ['boolean', ['feature-state', 'sel'], false], 1, 0.86] },
    });
    // Tours: alliance shading by bloc (feature-state `bloc` holds the colour).
    this.map.addLayer({
      id: 'borders-bloc', type: 'fill', source: 'borders', layout: { visibility: 'none' },
      paint: { 'fill-color': ['coalesce', ['feature-state', 'bloc'], NEUTRAL], 'fill-opacity': 0 },
    });
    // Lakes, rivers and hill shading are added here by addPhysical() once the first map is up.
    this.map.addLayer({
      id: 'borders-line', type: 'line', source: 'borders', layout: { 'line-join': 'round' },
      paint: { 'line-color': '#0d141e', 'line-opacity': 0.85, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.5, 6, 1.5, 8, 2.2] },
    });
    // Tours: lasting brass outline of the polities a stop is about, over a soft glow.
    const hl = (opacity: number) => ['case', ['boolean', ['feature-state', 'hl'], false], opacity, 0] as any;
    this.map.addLayer({
      id: 'borders-hl-glow', type: 'line', source: 'borders', layout: { 'line-join': 'round', visibility: 'none' },
      paint: { 'line-color': BRASS, 'line-width': 7, 'line-blur': 5, 'line-opacity': hl(0.4) },
    });
    this.map.addLayer({
      id: 'borders-hl', type: 'line', source: 'borders', layout: { 'line-join': 'round', visibility: 'none' },
      paint: { 'line-color': BRASS, 'line-width': 1.7, 'line-opacity': hl(0.95) },
    });
    // Brief outline of polities that changed since the previous date (feature-state flash).
    this.map.addLayer({
      id: 'borders-flash', type: 'line', source: 'borders',
      layout: { 'line-join': 'round', visibility: 'none' },
      paint: {
        'line-color': BRASS, 'line-width': 3,
        'line-opacity': ['case', ['boolean', ['feature-state', 'flash'], false], 1, 0],
        'line-opacity-transition': { duration: 500, delay: 0 },
      },
    });
    const size = (small: number, big: number) =>
      ['interpolate', ['linear'], ['coalesce', ['get', 'area'], 0], 100000, small, 6000000, big] as any;
    this.map.addLayer({
      id: 'labels', type: 'symbol', source: 'labels',
      layout: {
        'text-field': ['get', '_name'],
        'text-font': ['OpenSansSemibold'],
        // Larger territories get larger names, as in an atlas.
        'text-size': ['interpolate', ['linear'], ['zoom'], 1, size(9, 11.5), 5, size(12.5, 17)],
        'text-letter-spacing': 0.03,
        'text-max-width': 8,
        // When labels collide, larger territories keep theirs (lower sort key is placed first), states before peoples.
        'symbol-sort-key': ['-', ['case', ['has', 'snap'], 1e8, 0], ['coalesce', ['get', 'area'], 0]],
      },
      paint: { 'text-opacity': LABEL_OPACITY, 'text-color': '#f2ece1', 'text-halo-color': DARK, 'text-halo-width': 1.4, 'text-halo-blur': 0.4 },
    });

    // Capitals, under every other overlay: names that do not fit beside a country's name are left out.
    this.map.addSource('capitals', { type: 'geojson', data: empty });
    this.map.addLayer({
      id: 'capitals', type: 'circle', source: 'capitals', minzoom: CAPITALS_FROM, filter: OFF,
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 3, 2.2, 6, 3.6],
        'circle-color': '#f2ece1', 'circle-stroke-color': '#0b1018', 'circle-stroke-width': 1.4,
      },
    });
    this.map.addLayer({
      id: 'capitals-label', type: 'symbol', source: 'capitals', minzoom: CAPITALS_FROM, filter: OFF,
      layout: {
        'symbol-sort-key': ['-', 0, ['get', 'weight']],
        'text-field': ['get', 'name'], 'text-font': ['OpenSansSemibold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 3, 10.5, 6, 12.5],
        'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': 0.55, 'text-justify': 'auto',
      },
      paint: { 'text-color': '#d9d3c7', 'text-halo-color': DARK, 'text-halo-width': 1.4 },
    });

    // Overlays: early-human routes and sites (appear once their date is reached), then dated events.
    if (!this.map.hasImage('route-arrow')) this.map.addImage('route-arrow', arrowIcon(), { pixelRatio: 2 });
    this.map.addSource('human-routes', { type: 'geojson', data: empty, lineMetrics: true });
    this.map.addSource('human-routes-head', { type: 'geojson', data: empty });
    this.map.addSource('human-sites', { type: 'geojson', data: empty });
    this.map.addSource('events', { type: 'geojson', data: empty });
    this.map.addLayer({
      id: 'human-routes-glow', type: 'line', source: 'human-routes', filter: OFF,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-width': ['interpolate', ['linear'], ['zoom'], 1, 8, 4, 12],
        'line-blur': 4,
        'line-gradient': [
          'interpolate', ['linear'], ['line-progress'],
          0, 'rgba(127, 209, 185, 0)',
          0.25, 'rgba(127, 209, 185, 0.16)',
          0.85, 'rgba(127, 209, 185, 0.34)',
          1, 'rgba(127, 209, 185, 0.42)',
        ],
      },
    });
    this.map.addLayer({
      id: 'human-routes', type: 'line', source: 'human-routes', filter: OFF,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-width': ['interpolate', ['linear'], ['zoom'], 1, 2.2, 4, 3],
        'line-gradient': [
          'interpolate', ['linear'], ['line-progress'],
          0, 'rgba(127, 209, 185, 0.08)',
          0.25, 'rgba(127, 209, 185, 0.55)',
          0.85, 'rgba(152, 232, 209, 0.92)',
          1, 'rgba(191, 245, 229, 1)',
        ],
      },
    });
    this.map.addLayer({
      id: 'human-routes-head', type: 'symbol', source: 'human-routes-head', filter: OFF,
      layout: {
        'icon-image': 'route-arrow',
        'icon-rotate': ['get', 'rot'],
        'icon-rotation-alignment': 'map',
        'icon-size': ['interpolate', ['linear'], ['zoom'], 1, 0.85, 4, 1.1],
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
      },
    });
    this.map.addLayer({
      id: 'human-sites', type: 'circle', source: 'human-sites', filter: ['boolean', false],
      paint: {
        'circle-radius': 6, 'circle-color': '#7fd1b9', 'circle-stroke-color': '#0b1320', 'circle-stroke-width': 2,
      },
    });
    this.map.addLayer({
      id: 'human-sites-label', type: 'symbol', source: 'human-sites', filter: ['boolean', false],
      layout: {
        'text-field': ['get', 'name'], 'text-font': ['OpenSansSemibold'], 'text-size': 11,
        'text-offset': [0, 1.1], 'text-anchor': 'top', 'text-optional': true,
      },
      paint: { 'text-color': '#bff0e1', 'text-halo-color': 'rgba(0,0,0,0.8)', 'text-halo-width': 1.2 },
    });
    this.map.addLayer({
      id: 'events', type: 'circle', source: 'events', filter: ['boolean', false],
      layout: { 'circle-sort-key': ['-', 0, ['get', 'rank']] }, // the best-known on top
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 3.2, 3, 4, 6, 6],
        'circle-color': ['match', ['get', 'type'], 'battle', '#e2675c', 'siege', '#e9934f', 'treaty', '#e3b45c', '#7ab4e8'],
        'circle-opacity': DOT_OPACITY, 'circle-stroke-opacity': DOT_OPACITY,
        'circle-stroke-color': '#0b1018', 'circle-stroke-width': 1.2,
      },
    });
    this.map.addLayer({
      id: 'events-label', type: 'symbol', source: 'events', filter: ['boolean', false],
      layout: {
        'symbol-sort-key': ['get', 'rank'], // names that do not fit are left out, the best-known last
        'text-field': ['get', 'label'], 'text-font': ['OpenSansSemibold'], 'text-size': 11,
        'text-offset': [0, 0.9], 'text-anchor': 'top', 'text-max-width': 10, 'text-optional': true,
      },
      paint: { 'text-color': '#ffe2c8', 'text-halo-color': 'rgba(0,0,0,0.8)', 'text-halo-width': 1.2 },
    });
    this.map.on('zoom', () => {
      const step = stepFor(this.map.getZoom(), this.eventStep);
      if (step === this.eventStep) return;
      this.eventStep = step;
      if (this.eventsOn) this.filterEvents();
    });
    // Polity names stay readable above the dots.
    this.map.moveLayer('labels');

    // Spreads: starting points and the names of places (their dots, the land and its front: spread-layer.ts).
    this.map.addSource('spread-starts', { type: 'geojson', data: empty });
    this.map.addSource('spread-places', { type: 'geojson', data: empty });
    this.map.addLayer({
      id: 'spread-start-ring', type: 'circle', source: 'spread-starts', filter: OFF,
      paint: { 'circle-radius': 9, 'circle-color': 'rgba(11, 16, 24, 0.35)', 'circle-stroke-color': '#f2ffcf', 'circle-stroke-width': 1.8 },
    });
    this.map.addLayer({
      id: 'spread-start', type: 'circle', source: 'spread-starts', filter: OFF,
      paint: { 'circle-radius': 4.5, 'circle-color': '#f2ffcf', 'circle-stroke-color': '#0b1018', 'circle-stroke-width': 1.2 },
    });
    this.map.addLayer({
      id: 'spread-places-label', type: 'symbol', source: 'spread-places', minzoom: 3.4, filter: OFF,
      layout: {
        'symbol-sort-key': ['get', 'rank'], // the best known first
        'text-field': ['step', ['zoom'], ['case', ['get', 'known'], ['get', 'name'], ''], 5.5, ['get', 'name']],
        'text-font': ['OpenSansSemibold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 3.4, 11, 6, 12.5],
        'text-variable-anchor': ['top', 'bottom', 'left', 'right'], 'text-radial-offset': 0.6, 'text-justify': 'auto', 'text-max-width': 9,
      },
      paint: { 'text-color': '#ffffff', 'text-halo-color': DARK, 'text-halo-width': 1.4 },
    });
    this.map.addLayer({
      id: 'spread-start-label', type: 'symbol', source: 'spread-starts', filter: OFF,
      layout: {
        'text-field': ['get', 'name'], 'text-font': ['OpenSansSemibold'], 'text-size': 12.5, 'text-max-width': 9,
        'text-variable-anchor': ['top', 'bottom', 'left', 'right'], 'text-radial-offset': 1, 'text-justify': 'auto',
      },
      paint: { 'text-color': '#f2ffcf', 'text-halo-color': DARK, 'text-halo-width': 1.6 },
    });

    // Tours: front lines, then treaty lines between capitals, then the places a stop names.
    this.map.addSource('tour-fronts', { type: 'geojson', data: empty });
    this.map.addLayer({
      id: 'tour-fronts-case', type: 'line', source: 'tour-fronts', layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': DARK, 'line-width': 7 },
    });
    this.map.addLayer({
      id: 'tour-fronts', type: 'line', source: 'tour-fronts', layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': '#fff1d0', 'line-width': 3 },
    });
    this.map.addSource('tour-arrows', { type: 'geojson', data: empty });
    this.map.addLayer({
      id: 'tour-arrows-case', type: 'line', source: 'tour-arrows', filter: ['==', ['geometry-type'], 'LineString'],
      layout: { 'line-cap': 'round' }, paint: { 'line-color': DARK, 'line-width': 5.5, 'line-opacity': 0.75 },
    });
    this.map.addLayer({
      id: 'tour-arrows', type: 'line', source: 'tour-arrows', filter: ['==', ['geometry-type'], 'LineString'],
      paint: { 'line-color': BRASS, 'line-width': 2.4, 'line-dasharray': [4, 2] },
    });
    this.map.addLayer({
      id: 'tour-arrows-end', type: 'circle', source: 'tour-arrows', filter: ['==', ['get', 'role'], 'end'],
      paint: { 'circle-radius': 4, 'circle-color': '#11161f', 'circle-stroke-color': BRASS, 'circle-stroke-width': 2 },
    });
    this.map.addLayer({
      id: 'tour-arrows-label', type: 'symbol', source: 'tour-arrows', filter: ['==', ['get', 'role'], 'mid'],
      layout: {
        'text-field': ['get', 'label'], 'text-font': ['OpenSansSemibold'], 'text-size': 12, 'text-max-width': 10,
        'text-variable-anchor': ['center', 'bottom', 'top', 'left', 'right'], 'text-radial-offset': 0.6,
      },
      paint: { 'text-color': '#ffe6b0', 'text-halo-color': 'rgba(8, 13, 21, 0.95)', 'text-halo-width': 2 },
    });
    this.map.addSource('tour-places', { type: 'geojson', data: empty });
    const role = (r: string): FilterSpecification => ['==', ['get', 'role'], r];
    this.map.addLayer({
      id: 'tour-towns', type: 'circle', source: 'tour-places', filter: role('town'),
      paint: { 'circle-radius': 3, 'circle-color': '#11161f', 'circle-stroke-color': '#f2ece1', 'circle-stroke-width': 1.5 },
    });
    this.map.addLayer({
      id: 'tour-towns-label', type: 'symbol', source: 'tour-places', filter: role('town'),
      layout: {
        'text-field': ['get', 'name'], 'text-font': ['OpenSansSemibold'], 'text-size': 11.5, 'text-optional': true,
        'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': 0.7, 'text-justify': 'auto',
      },
      paint: { 'text-color': '#e2dccf', 'text-halo-color': DARK, 'text-halo-width': 1.5 },
    });
    this.map.addLayer({
      id: 'tour-pin-halo', type: 'circle', source: 'tour-places', filter: role('pin'),
      paint: { 'circle-radius': 17, 'circle-color': BRASS, 'circle-opacity': 0.28 },
    });
    this.map.addLayer({
      id: 'tour-pin', type: 'circle', source: 'tour-places', filter: role('pin'),
      paint: { 'circle-radius': 6.5, 'circle-color': BRASS, 'circle-stroke-color': '#11161f', 'circle-stroke-width': 2.5 },
    });
    this.map.addLayer({
      id: 'tour-pin-label', type: 'symbol', source: 'tour-places', filter: role('pin'),
      layout: {
        'text-field': ['get', 'name'], 'text-font': ['OpenSansSemibold'], 'text-size': 15,
        'text-variable-anchor': ['bottom', 'top', 'left', 'right'], 'text-radial-offset': 1,
      },
      paint: { 'text-color': '#fff4e0', 'text-halo-color': 'rgba(8, 13, 21, 0.95)', 'text-halo-width': 2 },
    });
  }

  /**
   * Sea-floor depths, hill shading, lakes and rivers. Decoration: loaded after the first map, and the map works
   * without them.
   */
  async addPhysical(reliefRoot: string, bathymetryRoot: string) {
    await this.ready;
    this.map.addSource('bathymetry', {
      type: 'raster',
      tiles: [`${bathymetryRoot}{z}/{x}-{y}.webp`],
      tileSize: 512,
      maxzoom: 2,
    });
    this.map.addLayer({
      id: 'bathymetry', type: 'raster', source: 'bathymetry',
      paint: { 'raster-fade-duration': 200 },
    }, 'graticule');
    const [topo, tiles] = await Promise.all(
      [`${this.dataRoot}/physical.json`, `${reliefRoot}tiles.json`].map((u) => fetch(u).then((r) => (r.ok ? r.json() : Promise.reject(new Error(u)))))
    );
    const have = new Set<string>(tiles);
    // Sea tiles are not shipped; answer them with an empty picture instead of a failed request.
    maplibregl.addProtocol('hgrelief', async (params, abort) => {
      const key = params.url.replace('hgrelief://', '');
      if (!have.has(key)) return { data: await blankTile() };
      const r = await fetch(`${reliefRoot}${key}.webp`, { signal: abort.signal });
      if (!r.ok) throw new Error(`relief ${key}: ${r.status}`);
      return { data: await r.arrayBuffer() };
    });
    const before = 'borders-line';
    this.map.addSource('relief', { type: 'raster', tiles: ['hgrelief://{z}/{x}-{y}'], tileSize: 512, maxzoom: 3 });
    this.map.addLayer({
      id: 'relief', type: 'raster', source: 'relief',
      paint: { 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 1, 0.45, 4, 0.6, 6, 0.45, 7.5, 0.25], 'raster-fade-duration': 200 },
    }, before);
    this.map.addSource('lakes', { type: 'geojson', data: feature(topo, topo.objects.lakes) as any });
    this.map.addLayer({ id: 'lakes', type: 'fill', source: 'lakes', paint: { 'fill-color': '#143651' } }, before);
    this.map.addSource('rivers', { type: 'geojson', data: feature(topo, topo.objects.rivers) as any });
    // Bigger rivers (low rank) from further out.
    for (const [id, ranks, minzoom] of [['rivers', [0, 4], 2.6], ['rivers-mid', [5, 7], 4], ['rivers-small', [8, 12], 5.4]] as const) {
      this.map.addLayer({
        id, type: 'line', source: 'rivers', minzoom, filter: ['all', ['>=', ['get', 'r'], ranks[0]], ['<=', ['get', 'r'], ranks[1]]],
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#1b3d61',
          'line-opacity': ['interpolate', ['linear'], ['zoom'], minzoom, 0, minzoom + 0.8, 0.85],
          'line-width': ['interpolate', ['linear'], ['zoom'], 3, 0.8, 7, ranks[0] < 5 ? 3 : 2],
        },
      }, before);
    }
  }

  private roads: Promise<void> | null = null;
  private roadsOn = false;

  /** Roman roads: main ones from far away, the others from about a country's size. Stronger where the course is certain. */
  async setRoads(on: boolean) {
    if (on === this.roadsOn) return;
    this.roadsOn = on;
    await this.ready;
    if (on) {
      this.roads ??= (async () => {
        const r = await fetch(`${this.dataRoot}/roads.json`);
        if (!r.ok) throw new Error(`roads ${r.status}`);
        const topo = await r.json();
        this.map.addSource('roads', { type: 'geojson', data: feature(topo, topo.objects.roads) as any });
        for (const [id, main, minzoom, width] of [['roads-minor', 0, 4, 0.7], ['roads-main', 1, 0, 1]] as const) {
          this.map.addLayer({
            id, type: 'line', source: 'roads', minzoom, filter: ['==', ['get', 'm'], main], layout: { 'line-join': 'round', visibility: 'none' },
            paint: {
              'line-color': '#ffe9b8', 'line-opacity': ['case', ['==', ['get', 'c'], 1], 0.95, main ? 0.7 : 0.5],
              'line-width': ['interpolate', ['linear'], ['zoom'], 2, width * 0.7, 5, width * 1.3, 8, width * 2.4],
            },
          }, 'capitals');
        }
      })();
      try {
        await this.roads;
      } catch (e) {
        this.roads = null;
        this.roadsOn = false;
        throw e;
      }
    }
    if (this.roads) await this.roads;
    for (const id of ['roads-minor', 'roads-main']) if (this.map.getLayer(id)) this.use(this.roadsOn, id);
  }

  private showSeq = 0;

  /**
   * Layers for marks (outlines, blocs) exist only while they mark something: a hidden one costs nothing, but a visible
   * one is built again at every change of date, even when all of it is transparent.
   */
  private use(on: boolean, ...ids: string[]) {
    for (const id of ids) if ((this.map.getLayoutProperty(id, 'visibility') !== 'none') !== on) this.map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
  }

  // ---- Tour map state ----
  private blocIds: (number | string)[] = [];
  private hlIds: (number | string)[] = [];
  private arrowCb: ((id: string) => void) | undefined;

  /** Shade features by bloc: feature id -> colour. An empty map clears the shading. */
  setBlocs(colours: Map<number | string, string>) {
    // While blocs are shown they cover the normal colours: members in their bloc's colour, everyone else grey. Only
    // ever a plain number here: swapping it for an expression while tiles load throws inside MapLibre.
    this.use(colours.size > 0, 'borders-bloc');
    this.map.setPaintProperty('borders-bloc', 'fill-opacity', colours.size ? 1 : 0);
    for (const id of this.blocIds) this.map.setFeatureState({ source: 'borders', id }, { bloc: null });
    this.blocIds = [...colours.keys()];
    for (const [id, c] of colours) this.map.setFeatureState({ source: 'borders', id }, { bloc: c });
  }

  /** Lasting gold outline (unlike `flash`). An empty list clears it. */
  setHighlight(ids: (number | string)[]) {
    for (const id of this.hlIds) this.map.setFeatureState({ source: 'borders', id }, { hl: false });
    this.hlIds = ids;
    this.use(ids.length > 0, 'borders-hl-glow', 'borders-hl');
    for (const id of ids) this.map.setFeatureState({ source: 'borders', id }, { hl: true });
  }

  /** Treaty lines between two points; an empty list clears them. */
  async setArrows(arrows: Arrow[]) {
    await this.ready;
    const features: Feature[] = [];
    arrows.forEach((a, i) => {
      const line = arc(a.from, a.to, i % 2 ? 0.16 : -0.16);
      features.push({ type: 'Feature', id: features.length, geometry: { type: 'LineString', coordinates: line }, properties: { arrow: a.id, role: 'line' } });
      for (const p of [a.from, a.to]) features.push(point(p, { arrow: a.id, role: 'end' }));
      features.push(point(line[[16, 12, 20][i % 3]], { arrow: a.id, role: 'mid', label: a.label }));
    });
    (this.map.getSource('tour-arrows') as GeoJSONSource).setData({ type: 'FeatureCollection', features });
  }

  /** The places and front lines of a tour stop; nothing given clears them. Meanwhile event dots fade and capitals go. */
  async setMarks(m: Marks | null) {
    await this.ready;
    const points: Feature[] = [
      ...(m?.pin ? [{ role: 'pin', ...m.pin }] : []),
      ...(m?.towns ?? []).map((t) => ({ role: 'town', ...t })),
    ].map(({ at, ...properties }) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: at }, properties }));
    (this.map.getSource('tour-places') as GeoJSONSource).setData({ type: 'FeatureCollection', features: points });
    (this.map.getSource('tour-fronts') as GeoJSONSource).setData({
      type: 'FeatureCollection',
      features: (m?.fronts ?? []).map((f) => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: smooth(f.line) }, properties: { id: f.id } })),
    });
    const faded = Boolean(m);
    for (const p of ['circle-opacity', 'circle-stroke-opacity']) this.map.setPaintProperty('events', p, faded ? 0.4 : DOT_OPACITY);
    for (const id of ['events-label', 'capitals', 'capitals-label']) this.map.setLayoutProperty(id, 'visibility', faded ? 'none' : 'visible');
  }

  /** Taps on a treaty line or its label call `cb` with the arrow id (before any polity pick). */
  onArrow(cb: (id: string) => void) {
    this.arrowCb = cb;
    for (const id of ['tour-arrows', 'tour-arrows-label']) {
      this.map.on('mouseenter', id, () => (this.map.getCanvas().style.cursor = 'pointer'));
      this.map.on('mouseleave', id, () => (this.map.getCanvas().style.cursor = ''));
    }
  }

  /** Top-down (flat) map or the globe. */
  setFlat(flat: boolean) {
    this.map.setProjection({ type: flat ? 'mercator' : 'globe' });
  }

  /** Remove everything a tour put on the map and go back to the globe. */
  clearTour() {
    this.setBlocs(new Map());
    this.setHighlight([]);
    void this.setArrows([]);
    void this.setMarks(null);
    this.setFlat(false);
  }

  /**
   * Hide the overlay dots while the date is dragged or played (setEvents, showHuman and showCapitals bring them back).
   * `human`: the early-human sites and routes stay.
   */
  async hideOverlays(human: boolean) {
    await this.ready;
    this.eventsOn = false;
    this.filterEvents();
    const people = ['human-sites', 'human-sites-label', 'human-routes-glow', 'human-routes', 'human-routes-head'];
    for (const id of ['capitals', 'capitals-label', ...(human ? [] : people)]) this.map.setFilter(id, OFF);
  }

  private eventsOn = false;
  private eventStep = stepFor(0);

  /** Event dots for these events, best known first: a handful from far away, more as you zoom in. Null: none. */
  async setEvents(ranked: EventRow[] | null) {
    await this.ready;
    this.eventsOn = Boolean(ranked);
    this.eventStep = stepFor(this.map.getZoom(), this.eventStep);
    if (ranked) {
      const from = showFrom(ranked);
      (this.map.getSource('events') as GeoJSONSource).setData({
        type: 'FeatureCollection',
        features: ranked.map(([lon, lat, , label, type, desc, title, when], rank) => point([lon, lat], { label, type, desc, title, when, rank, from: from[rank] })),
      });
    }
    this.filterEvents();
  }

  private filterEvents() {
    const filter: FilterSpecification = this.eventsOn ? ['<=', ['get', 'from'], this.eventStep] : OFF;
    for (const id of ['events', 'events-label']) this.map.setFilter(id, filter);
  }

  /** Load the capitals once: one point for each stretch of years under one name. */
  async setCapitals(rows: CapitalRow[]) {
    await this.ready;
    (this.map.getSource('capitals') as GeoJSONSource).setData({
      type: 'FeatureCollection',
      features: rows.flatMap((r, city) => capitalSpans(r).map((s, span) => point([r[0], r[1]], { ...s, city, span, weight: r[2] }))),
    });
  }

  /** The capitals of a date (its `ordinal`). */
  async showCapitals(at: number) {
    await this.ready;
    for (const id of ['capitals', 'capitals-label']) this.map.setFilter(id, ['all', ['<=', ['get', 'from'], at], ['>=', ['get', 'to'], at]]);
  }

  /** Load the early-human sites and routes once. */
  async setHuman(human: { sites: any[]; routes: any[] }) {
    await this.ready;
    (this.map.getSource('human-sites') as GeoJSONSource).setData({
      type: 'FeatureCollection',
      features: human.sites.map((s) => point([s.lon, s.lat], s)),
    });
    const routes: Feature[] = [];
    const heads: Feature[] = [];
    for (const r of human.routes) {
      const curve = catmullRom(r.path);
      const until = routeUntil(r.t, r.until);
      routes.push({
        type: 'Feature', geometry: { type: 'LineString', coordinates: curve },
        properties: { t: r.t, until, label: r.label, when: r.when },
      });
      heads.push(point(curve[curve.length - 1], { t: r.t, until, rot: arrowBearing(curve) }));
    }
    (this.map.getSource('human-routes') as GeoJSONSource).setData({ type: 'FeatureCollection', features: routes });
    (this.map.getSource('human-routes-head') as GeoJSONSource).setData({ type: 'FeatureCollection', features: heads });
  }

  /** Early-human sites (before AD 1500) and routes (bounded to their own era so they never cross later empires). */
  async showHuman(t: number) {
    await this.ready;
    const sites: FilterSpecification = t < 1500 ? ['<=', ['get', 't'], t] : OFF;
    const routes: FilterSpecification = ['all', ['<=', ['get', 't'], t], ['>=', ['get', 'until'], t]];
    for (const id of ['human-sites', 'human-sites-label']) this.map.setFilter(id, sites);
    for (const id of ['human-routes-glow', 'human-routes', 'human-routes-head']) this.map.setFilter(id, routes);
  }

  /** The address of a border file. */
  urlOf(file: string) {
    return new URL(`${this.dataRoot}/borders/${file}`, location.href).href;
  }

  private url(pick: Pick) {
    return this.urlOf(pick.file);
  }

  /** Get a border file ready for quick changes of date. False when that does not work here. */
  async prepare(pick: Pick): Promise<boolean> {
    return Boolean(await this.meshes.load(this.url(pick), pick.tier));
  }

  /** While a video is made every picture has the names of its own date. */
  namesAtOnce = false;

  /** Draw the borders for a pick at once, for a date that is changing. False when its file is not ready for that. */
  sweep(pick: Pick): boolean {
    const url = this.url(pick);
    const file = this.meshes.ready(url);
    if (!file || !this.isReady) return false;
    this.showSeq++; // whatever show() was doing is out of date
    if (this.flashed.length) this.flash([]);
    this.rest(false);
    const now = pick.iso ?? pick.at;
    this.quick.show(file.mesh, dateNumber(now));
    // Names cost more than the borders: while a finger drags they follow a little less often.
    clearTimeout(this.nameTimer);
    const wait = this.namesAtOnce ? 0 : this.namedAt + NAMES_MS - performance.now();
    if (wait <= 0) this.name(url, now, file.labels);
    else this.nameTimer = setTimeout(() => this.name(url, now, file.labels), wait);
    return true;
  }

  /** The names of the polities on the map. */
  private name(url: string, now: string | number | undefined, labels: FeatureCollection) {
    const key = `${url} ${now}`;
    clearTimeout(this.nameTimer);
    if (key === this.named) return;
    this.named = key;
    this.namedAt = performance.now();
    (this.map.getSource('labels') as GeoJSONSource).setData(now === undefined ? labels : labelsOn(labels, now));
  }

  private rest(on: boolean) {
    this.use(on && !this.spreadFile, ...AT_REST.filter((id) => id !== 'borders-line'));
    this.use(on, 'borders-line');
  }

  // ---- Spreads ----
  private spread: SpreadLayer;
  private spreadFile: SpreadFile | null = null;
  private land: Promise<LandMesh> | null = null;
  private spreadYear = NaN;
  private startsShown = -1;
  /** What a tap means while a subject is open: a dot wins over an event, an event over the land. */
  spreadHits: { dot(at: maplibregl.Point): Hit | undefined; land(at: maplibregl.LngLat, point: maplibregl.Point): Hit | null } | undefined;

  /** The shape of today's land, made once. */
  private landMesh(): Promise<LandMesh> {
    this.land ??= (async () => {
      const url = `${this.dataRoot}/borders/c/ne.json`;
      const [land, topo] = await Promise.all([load(url, 'C'), fetch(url).then((r) => r.json() as Promise<Topology>)]);
      return landMesh(land.borders, arcs(topo, topo.objects.borders as any, (a, b) => a === b));
    })();
    this.land.catch(() => (this.land = null));
    return this.land;
  }

  /** Lay a subject over grey land: no colours or peoples, the states as thin outlines. Null: back to the normal map. */
  async setSpread(file: SpreadFile | null, year = 0) {
    await this.ready;
    const land = file?.front ? await this.landMesh() : null;
    this.spreadFile = file;
    this.spreadYear = NaN;
    this.startsShown = -1;
    this.quick.outlines = Boolean(file);
    this.spread.open(file, land, year);
    (this.map.getSource('spread-starts') as GeoJSONSource).setData({ type: 'FeatureCollection', features: (file?.starts ?? []).map((s) => point(s.at, { name: s.name, year: s.year })) });
    (this.map.getSource('spread-places') as GeoJSONSource).setData({
      type: 'FeatureCollection',
      features: (file?.places ?? []).map(([name, lon, lat, year, , , , extra], i) => point([lon, lat], { name, year, known: Boolean(extra?.known), rank: extra?.known ? i - 1e5 : i })),
    });
    this.rest(!this.quick.on);
    this.map.setPaintProperty('borders-line', 'line-color', file ? '#dfe6ef' : '#0d141e');
    this.map.setPaintProperty('borders-line', 'line-opacity', file ? 0.38 : 0.85);
    this.map.setFilter('labels', file ? ['!', ['has', 'snap']] : null);
    this.map.setPaintProperty('labels', 'text-opacity', file ? 0.8 : LABEL_OPACITY);
    if (!file) for (const id of ['spread-start-ring', 'spread-start', 'spread-start-label', 'spread-places-label']) this.map.setFilter(id, OFF);
  }

  /** The open subject at a year. Names of places come once the date stands still. */
  showSpread(year: number, moving: boolean) {
    if (!this.spreadFile || !this.isReady) return;
    this.spread.show(year);
    const by: FilterSpecification = ['<=', ['get', 'year'], year];
    const starts = this.spreadFile.starts.filter((s) => s.year <= year).length;
    if (starts !== this.startsShown) for (const id of ['spread-start-ring', 'spread-start', 'spread-start-label']) this.map.setFilter(id, by);
    this.startsShown = starts;
    const names = moving ? NaN : year;
    if (!Object.is(names, this.spreadYear)) this.map.setFilter('spread-places-label', moving ? OFF : by);
    this.spreadYear = names;
  }

  /** Whether a point is on today's land. */
  onLand(at: maplibregl.Point): boolean {
    return this.map.queryRenderedFeatures(at, { layers: ['land'] }).length > 0;
  }

  /** All shapes of the file for a pick. */
  async features(pick: Pick): Promise<FeatureCollection> {
    return (await load(this.url(pick), pick.tier)).borders;
  }

  /** Settles once the last quick change is on the map, its names included. */
  painted(): Promise<void> {
    return this.drawn('labels');
  }

  /** Show the borders for a pick, to stay. Throws if the file fails to load (previous borders stay). */
  async show(pick: Pick): Promise<void> {
    await this.ready;
    const url = this.url(pick);
    const seq = ++this.showSeq;
    const layers = await load(url, pick.tier);
    // A later call may have finished first (its file was cached): never let an older, slower file replace it.
    if (seq !== this.showSeq) return;
    if (this.shownFile !== url) {
      this.map.removeFeatureState({ source: 'borders' }); // ids repeat across files
      this.use(false, 'borders-bloc', 'borders-hl-glow', 'borders-hl', 'borders-flash');
      this.flashed = [];
      this.blocIds = [];
      this.hlIds = [];
      (this.map.getSource('borders') as GeoJSONSource).setData(layers.borders);
      this.shownFile = url;
      this.current = layers.borders;
    }
    // Quick drawing stays until MapLibre has these borders ready.
    this.rest(true);
    if (this.quick.on) {
      this.atRest = this.drawn('borders', 10_000).then(() => {
        if (seq === this.showSeq) this.quick.hide();
      });
    }
    const now = pick.iso ?? pick.at;
    this.name(url, now, layers.labels);
    if (url === this.filtered.url && now === this.filtered.now) return;
    this.filtered = { url, now };
    const alive = now === undefined ? null : (['all', ['<=', ['get', 'start'], now], ['>=', ['get', 'end'], now]] as any);
    const yearly = pick.at !== undefined;
    const states: FilterSpecification | null = yearly ? [...alive, ['!', ['has', 'snap']]] as any : alive;
    for (const id of ['borders-hl-glow', 'borders-hl']) this.map.setFilter(id, alive);
    for (const id of ['borders-fill', 'borders-bloc', 'borders-line', 'borders-flash']) this.map.setFilter(id, states);
    this.map.setFilter('states-ground', yearly ? states : OFF);
    for (const id of ['peoples-fill', 'peoples-line']) this.map.setFilter(id, yearly ? ([...alive, ['has', 'snap']] as any) : OFF);
  }

  /** Settles once the borders (or names) last asked for are ready to draw, or after a second. */
  drawn(source: 'borders' | 'labels' = 'borders', most = 1000): Promise<void> {
    return new Promise((done) => {
      let started = false; // the next frame starts the work, so before it "loaded" still means the previous borders
      const check = (e: { type: string }) => {
        if (e.type === 'render') started = true;
        if (started && this.map.isSourceLoaded(source)) end();
      };
      const end = () => {
        clearTimeout(timer);
        this.map.off('render', check);
        this.map.off('sourcedata', check);
        done();
      };
      const timer = setTimeout(end, most);
      this.map.on('render', check);
      this.map.on('sourcedata', check);
      this.map.triggerRepaint();
    });
  }

  /** Raw props of the CShapes polity with this gwcode that exists on the given day. */
  ownerProps(code: string, iso: string): Record<string, any> | undefined {
    return this.current?.features.find(
      (x) => String(x.properties?.gwcode) === code && x.properties?.start <= iso && x.properties?.end >= iso
    )?.properties ?? undefined;
  }

  /** Outline these features for a moment (ids from the current borders). */
  flash(ids: (number | string)[], ms = 2200) {
    clearTimeout(this.flashTimer);
    for (const id of this.flashed) this.map.setFeatureState({ source: 'borders', id }, { flash: false });
    this.flashed = ids;
    this.use(ids.length > 0, 'borders-flash');
    for (const id of ids) this.map.setFeatureState({ source: 'borders', id }, { flash: true });
    this.flashTimer = setTimeout(() => {
      for (const id of ids) this.map.setFeatureState({ source: 'borders', id }, { flash: false });
      this.flashed = [];
      setTimeout(() => !this.flashed.length && this.use(false, 'borders-flash'), 600); // once it has faded
    }, ms);
  }
  private flashed: (number | string)[] = [];
  private flashTimer: ReturnType<typeof setTimeout> | undefined;

  /** Highlight one border feature (or none). */
  select(id: number | string | undefined) {
    if (this.selected !== undefined) this.map.setFeatureState({ source: 'borders', id: this.selected }, { sel: false });
    this.selected = id;
    if (id !== undefined) this.map.setFeatureState({ source: 'borders', id }, { sel: true });
  }
  private selected: number | string | undefined;

  /** False while the quiz asks: a tap would tell who it is. */
  taps = true;

  /** Show or hide the names of the polities. */
  setNames(on: boolean) {
    void this.ready.then(() => this.use(on, 'labels'));
  }

  /** The state (or the people) on the map at a point, among the borders now shown. */
  shapeAt(at: [number, number], pick: Pick, people = false): number | string | undefined {
    return this.current?.features.find((f) => onMap(f.properties!, pick) && (f.properties!.snap !== undefined) === people && covers(f.geometry, at))?.id;
  }

  private spotMark: maplibregl.Marker | undefined;

  /** A ring around the spot whose list of holders is open. */
  setSpot(at: [number, number] | undefined) {
    this.spotMark?.remove();
    this.spotMark = undefined;
    if (!at) return;
    const element = document.createElement('div');
    element.className = 'spot-mark';
    this.spotMark = new maplibregl.Marker({ element, opacityWhenCovered: '0' }).setLngLat(at).addTo(this.map);
  }

  private held = false; // the finger on the map was a long press: lifting it is no tap

  /** A long press with one finger, or a right click. Not every phone reports a long press itself, so it is timed here. */
  onHold(cb: (at: maplibregl.LngLat) => void) {
    const HOLD = 550;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let press: { point: maplibregl.Point; lngLat: maplibregl.LngLat; since: number } | undefined;
    const drop = () => {
      clearTimeout(timer);
      press = undefined;
    };
    const hold = () => {
      if (!press) return;
      const { lngLat } = press;
      drop();
      this.held = true;
      navigator.vibrate?.(10);
      cb(lngLat);
    };
    this.map.on('touchstart', (e) => {
      drop();
      this.held = false;
      if (e.points.length !== 1) return;
      press = { point: e.point, lngLat: e.lngLat, since: e.originalEvent.timeStamp };
      timer = setTimeout(hold, HOLD);
    });
    this.map.on('touchmove', (e) => { if (press && (e.points.length !== 1 || e.point.dist(press.point) > 10)) drop(); });
    this.map.on('touchend', (e) => {
      // A busy page may not have got round to the timer.
      if (press && e.originalEvent.timeStamp - press.since >= HOLD) hold();
      drop();
      if (this.held) e.originalEvent.preventDefault(); // or the browser makes a mouse press and a click of it
    });
    this.map.on('touchcancel', drop);
    this.map.on('mousedown', () => (this.held = false));
    // Phones that do report it: the timer above answers.
    this.map.on('contextmenu', (e) => { if ((e.originalEvent as PointerEvent).pointerType !== 'touch') cb(e.lngLat); });
  }

  /**
   * Taps: an event or early-human site wins over the country underneath (with a finger-sized hit box). A capital has a
   * smaller one, or small countries could not be tapped. `settle`: stop a date that is still moving, as only the borders
   * at rest answer taps.
   */
  onPick(cb: (hit: Hit | null, at: { lngLat: maplibregl.LngLat; point: maplibregl.Point }) => void, tierNow: () => Tier, settle: () => Promise<void>) {
    this.map.on('click', async (e) => {
      if (!this.taps || this.held) return;
      if (this.quick.on) {
        await settle();
        await this.atRest;
      }
      const r = 12;
      const box: [maplibregl.PointLike, maplibregl.PointLike] = [[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]];
      if (this.arrowCb) {
        const a = 8;
        const near: [maplibregl.PointLike, maplibregl.PointLike] = [[e.point.x - a, e.point.y - a], [e.point.x + a, e.point.y + a]];
        const arrow = this.map.queryRenderedFeatures(near, { layers: ['tour-arrows', 'tour-arrows-label'] })[0];
        if (arrow) return this.arrowCb(String(arrow.properties.arrow));
      }
      const at = { lngLat: e.lngLat, point: e.point };
      const spread = this.spreadFile && this.spreadHits;
      const dot = spread ? spread.dot(e.point) : undefined;
      if (dot) return cb(dot, at);
      const over = this.map.queryRenderedFeatures(box, { layers: ['human-sites', 'events'] })[0];
      if (over) {
        this.select(undefined);
        return cb({ kind: over.layer.id === 'events' ? 'event' : 'site', props: over.properties }, at);
      }
      if (spread) return cb(spread.land(e.lngLat, e.point), at);
      const c = 7;
      const close: [maplibregl.PointLike, maplibregl.PointLike] = [[e.point.x - c, e.point.y - c], [e.point.x + c, e.point.y + c]];
      const capital = this.map.queryRenderedFeatures(close, { layers: ['capitals', 'capitals-label'] })[0];
      if (capital) {
        this.select(undefined);
        return cb({ kind: 'capital', props: capital.properties as { city: number; span: number } }, at);
      }
      const f = this.map.queryRenderedFeatures(e.point, { layers: ['borders-fill', 'peoples-fill'] })[0];
      this.select(f?.id);
      cb(f ? { kind: 'place', place: { tier: tierNow(), props: f.properties } } : null, at);
    });
    for (const id of ['borders-fill', 'peoples-fill', 'events', 'human-sites', 'capitals']) {
      this.map.on('mouseenter', id, () => (this.map.getCanvas().style.cursor = 'pointer'));
      this.map.on('mouseleave', id, () => (this.map.getCanvas().style.cursor = ''));
    }
  }
}
