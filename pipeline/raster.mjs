// A coarse world grid for measuring how much of one shape others cover, without a browser. Cells are STEP degrees wide and
// are weighted by the cosine of their latitude, so a share of cells is a share of land.
const STEP = 0.25, W = 360 / STEP, H = 180 / STEP;
export const CELLS = W * H, WIDTH = W;
export const weight = Float32Array.from({ length: H }, (_, r) => Math.cos(((90 - (r + 0.5) * STEP) * Math.PI) / 180));
export const rowOf = (cell) => Math.floor(cell / W);

const polygons = (g) => (g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : []);

/** The grid cells whose centre lies in the geometry (even-odd rule per polygon). A shape too small for any gets its first corner's. */
export function cellsOf(geometry) {
  const out = new Set();
  for (const rings of polygons(geometry)) {
    let [lo, hi] = [90, -90];
    for (const [, y] of rings[0]) { lo = Math.min(lo, y); hi = Math.max(hi, y); }
    for (let r = Math.max(0, Math.floor((90 - hi) / STEP)); r <= Math.min(H - 1, Math.floor((90 - lo) / STEP)); r++) {
      const y = 90 - (r + 0.5) * STEP, xs = [];
      for (const ring of rings) for (let i = 1; i < ring.length; i++) {
        const [a, b] = [ring[i - 1], ring[i]];
        if (a[1] > y !== b[1] > y) xs.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2)
        for (let c = Math.max(0, Math.ceil((xs[i] + 180) / STEP - 0.5)); c < W && -180 + (c + 0.5) * STEP < xs[i + 1]; c++) out.add(r * W + c);
    }
  }
  if (!out.size) for (const rings of polygons(geometry).slice(0, 1)) {
    const [x, y] = rings[0][0];
    out.add(Math.min(H - 1, Math.floor((90 - y) / STEP)) * W + Math.min(W - 1, Math.floor((x + 180) / STEP)));
  }
  return Int32Array.from(out).sort();
}
