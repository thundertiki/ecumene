// Reads a border file (TopoJSON) into the shapes and label points the map draws. No MapLibre here: the worker that
// prepares shapes for quick date changes (mesh-worker.ts) reads the same files the same way.
import { feature } from 'topojson-client';
import type { Topology } from 'topojson-specification';
import type { Feature, FeatureCollection } from 'geojson';
import type { Tier } from './borders';
import { INKS, assignInks, touchingKeys } from './palette';

export interface Layers {
  borders: FeatureCollection;
  labels: FeatureCollection;
}

function colorKey(tier: Tier, p: Record<string, any>): string {
  if (tier === 'A') return p.SUBJECTO || p.NAME;
  if (tier === 'B') return String(p.status === 'independent' ? p.gwcode : p.owner ?? p.gwcode);
  return p.sov || p.name;
}

/**
 * A file from pipeline/states.mjs: states and peoples of many years, with short names for their properties. Everything
 * the pipeline could work out is in there: the ink, the area and the label's place.
 */
function yearly(topo: Topology): Layers {
  const borders = feature(topo, topo.objects.borders) as unknown as FeatureCollection;
  const labels: Feature[] = [];
  borders.features.forEach((f, id) => {
    const { n, s, e, a, at, c, of, snap, old, drawn } = f.properties!;
    f.id = id;
    f.properties = { NAME: n, start: s, end: e, area: a, _c: INKS[c], ...(of && { SUBJECTO: of }), ...(snap !== undefined && { snap }), ...(old && { old: true }), ...(drawn && { drawn: true }) };
    // One place, or for a people that others partly cover a list: [from year, x, y, km² free of them], without a place while
    // the same name stands close by.
    const places: number[][] = Array.isArray(at[0]) ? at : [[s, ...at, a]];
    places.forEach(([start, x, y, area], i) => {
      if (x === undefined) return;
      const end = i + 1 < places.length ? places[i + 1][0] - 1 : e;
      labels.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [x, y] }, properties: { ...f.properties, start, end, area, _name: n } });
    });
  });
  return { borders, labels: { type: 'FeatureCollection', features: labels } };
}

export function readLayers(topo: Topology, tier: Tier): Layers {
  if (!topo.objects.labels) return yearly(topo);
  const borders = feature(topo, topo.objects.borders) as unknown as FeatureCollection;
  const labels = feature(topo, topo.objects.labels) as unknown as FeatureCollection;
  const keyOf = (p: Record<string, any>) => String(colorKey(tier, p));
  const inks = assignInks(borders.features.map((f) => keyOf(f.properties ?? {})), touchingKeys(topo, keyOf));
  borders.features.forEach((f: Feature, i) => {
    f.id = i;
    f.properties = { ...f.properties, _c: inks.get(keyOf(f.properties ?? {})) };
  });
  // Tier A and C labels are already one per polity; tier B gets its names per day (labelsOn).
  for (const f of labels.features) f.properties = { ...f.properties, _name: f.properties?.NAME ?? f.properties?.name };
  return { borders, labels };
}

export async function fetchLayers(url: string, tier: Tier): Promise<Layers> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return readLayers((await r.json()) as Topology, tier);
}
