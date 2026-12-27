// The shapes of a border file as triangles and lines, once for all its dates. Which of them show on a date is a choice
// of index ranges, so changing the date costs next to nothing (sweep.ts draws them).
import earcut from 'earcut';
import type { FeatureCollection } from 'geojson';

export interface Mesh {
  /** Mercator x and y (0 to 1) per point, and its shape's colour (red, green, blue, opacity). */
  points: Float32Array<ArrayBuffer>;
  colours: Uint8Array<ArrayBuffer>;
  /** Point numbers of the triangles and line pieces, shape after shape; shape i has those from `at[i]` to `at[i + 1]`. */
  triangles: Uint32Array<ArrayBuffer>;
  trianglesAt: Uint32Array<ArrayBuffer>;
  lines: Uint32Array<ArrayBuffer>;
  linesAt: Uint32Array<ArrayBuffer>;
  /** First and last date of each shape, as `dateNumber`s. */
  start: Float64Array<ArrayBuffer>;
  end: Float64Array<ArrayBuffer>;
  /** Shapes before this one are peoples (before 1886), drawn fainter and under the states. */
  states: number;
}

/** A year, or a day as a number that sorts the same way. Files without dates: any number is within them. */
export const dateNumber = (d: number | string | undefined): number => (d === undefined ? 0 : typeof d === 'number' ? d : Number(d.replaceAll('-', '')));

const LAND = [0x34, 0x3b, 0x45];
const [OLD, PEOPLES, STATES] = [0.27, 0.4, 0.86]; // as `peoples-fill` and `borders-fill` in globe.ts
const LAT_MAX = 85.0511;
/** Longest side, of the whole map's width: a longer one would cut through the globe instead of bending over it. */
export const MAX_SIDE = 1 / 36;

const mercX = (lon: number) => (lon + 180) / 360;
const mercY = (lat: number) => {
  const s = Math.sin((Math.max(-LAT_MAX, Math.min(LAT_MAX, lat)) * Math.PI) / 180);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
};

/** A longitude and latitude on the map's square, 0 to 1. */
export const mercator = ([lon, lat]: number[]): [number, number] => [mercX(lon), mercY(lat)];

export function buildMesh(borders: FeatureCollection): Mesh {
  const shapes = borders.features.filter((f) => f.geometry);
  const dated = shapes.some((f) => typeof f.properties!.start === 'number'); // by year: peoples under states
  const order = [...shapes.filter((f) => 'snap' in f.properties!), ...shapes.filter((f) => !('snap' in f.properties!))];
  const points: number[] = [];
  const colours: number[] = [];
  const triangles: number[] = [];
  const lines: number[] = [];
  const trianglesAt = new Uint32Array(order.length + 1);
  const linesAt = new Uint32Array(order.length + 1);
  const start = new Float64Array(order.length).fill(-Infinity);
  const end = new Float64Array(order.length).fill(Infinity);
  let colour = [0, 0, 0, 0];

  const add = (x: number, y: number) => {
    points.push(x, y);
    colours.push(...colour);
    return points.length / 2 - 1;
  };
  const middle = (a: number, b: number) => add((points[2 * a] + points[2 * b]) / 2, (points[2 * a + 1] + points[2 * b + 1]) / 2);
  const side = (a: number, b: number) => Math.hypot(points[2 * a] - points[2 * b], points[2 * a + 1] - points[2 * b + 1]);
  const line = (a: number, b: number) => {
    if (side(a, b) <= MAX_SIDE) return void lines.push(a, b);
    const m = middle(a, b);
    line(a, m);
    line(m, b);
  };
  /** Halves the longest side until none is too long: neighbours halve a shared side at the same place, so no gaps. */
  const triangle = (a: number, b: number, c: number): void => {
    const [ab, bc, ca] = [side(a, b), side(b, c), side(c, a)];
    const longest = Math.max(ab, bc, ca);
    if (longest <= MAX_SIDE) return void triangles.push(a, b, c);
    if (longest !== ab) return longest === bc ? triangle(b, c, a) : triangle(c, a, b);
    const m = middle(a, b);
    triangle(a, m, c);
    triangle(m, b, c);
  };

  order.forEach((f, i) => {
    const p = f.properties!;
    const people = 'snap' in p;
    if (p.start !== undefined) [start[i], end[i]] = [dateNumber(p.start), dateNumber(p.end)];
    const ink = [1, 3, 5].map((k) => parseInt(String(p._c).slice(k, k + 2), 16));
    // States by year cover the peoples under them: their colour as it looks on bare land, not see-through.
    colour = dated && !people
      ? [...ink.map((c, k) => Math.round(c * STATES + LAND[k] * (1 - STATES))), 255]
      : [...ink, Math.round(255 * (p.old ? OLD : people ? PEOPLES : STATES))];
    const g = f.geometry;
    for (const rings of g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []) {
      const first = points.length / 2;
      const flat: number[] = [];
      const holes: number[] = [];
      rings.forEach((ring, r) => {
        if (r) holes.push(flat.length / 2);
        for (const [lon, lat] of ring) flat.push(mercX(lon), mercY(lat));
      });
      for (let k = 0; k < flat.length; k += 2) add(flat[k], flat[k + 1]);
      let k = first;
      for (const ring of rings) {
        for (let n = 1; n < ring.length; n++) line(k + n - 1, k + n);
        k += ring.length;
      }
      const cut = earcut(flat, holes);
      for (let n = 0; n < cut.length; n += 3) triangle(first + cut[n], first + cut[n + 1], first + cut[n + 2]);
    }
    trianglesAt[i + 1] = triangles.length;
    linesAt[i + 1] = lines.length;
  });
  return {
    points: new Float32Array(points), colours: new Uint8Array(colours),
    triangles: new Uint32Array(triangles), trianglesAt, lines: new Uint32Array(lines), linesAt,
    start, end, states: order.filter((f) => 'snap' in f.properties!).length,
  };
}

/** The parts of `from` whose shapes exist at `now`, copied one after the other into `to`. Returns their length. */
export function choose(mesh: Mesh, now: number, from: Uint32Array, at: Uint32Array, to: Uint32Array, first = 0, last = mesh.start.length): number {
  let n = 0;
  for (let i = first; i < last; i++) {
    if (mesh.start[i] > now || mesh.end[i] < now) continue;
    to.set(from.subarray(at[i], at[i + 1]), n);
    n += at[i + 1] - at[i];
  }
  return n;
}
