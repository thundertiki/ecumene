// Early-human migration routes: smooth Catmull-Rom curves, Mercator tip bearings, and when each route leaves the map.

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Centripetal Catmull-Rom spline through 2D waypoints, avoiding loops when spacing varies. */
export function catmullRom(pts: number[][], steps = 8): number[][] {
  if (pts.length < 3) return pts.slice();
  const ext: number[][] = [
    [2 * pts[0][0] - pts[1][0], 2 * pts[0][1] - pts[1][1]],
    ...pts,
    [2 * pts[pts.length - 1][0] - pts[pts.length - 2][0], 2 * pts[pts.length - 1][1] - pts[pts.length - 2][1]],
  ];
  const out: number[][] = [pts[0]];
  const knot = (ti: number, a: number[], b: number[]) => {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return ti + Math.max(d, 1e-6) ** 0.5;
  };
  for (let i = 1; i < ext.length - 2; i++) {
    const [p0, p1, p2, p3] = [ext[i - 1], ext[i], ext[i + 1], ext[i + 2]];
    const t0 = 0;
    const t1 = knot(t0, p0, p1);
    const t2 = knot(t1, p1, p2);
    const t3 = knot(t2, p2, p3);
    for (let s = 1; s <= steps; s++) {
      const t = t1 + ((t2 - t1) * s) / steps;
      const lerp = (a: number[], b: number[], ta: number, tb: number): number[] => {
        const w = (t - ta) / (tb - ta);
        return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w];
      };
      const a1 = lerp(p0, p1, t0, t1);
      const a2 = lerp(p1, p2, t1, t2);
      const a3 = lerp(p2, p3, t2, t3);
      const b1 = lerp(a1, a2, t0, t2);
      const b2 = lerp(a2, a3, t1, t3);
      out.push(lerp(b1, b2, t1, t2));
    }
  }
  return out;
}

/** Clockwise degrees from north for the end of a polyline, in Mercator projection (for icon-rotation-alignment: map). */
export function arrowBearing(line: number[][]): number {
  if (line.length < 2) return 0;
  const end = line[line.length - 1];
  // Step back slightly if the last two points are nearly identical.
  let prev = line[line.length - 2];
  for (let i = line.length - 2; i >= 0; i--) {
    if (Math.hypot(end[0] - line[i][0], end[1] - line[i][1]) > 0.25) {
      prev = line[i];
      break;
    }
  }
  const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + rad(Math.max(-85, Math.min(85, lat))) / 2));
  const dx = rad(end[0] - prev[0]);
  const dy = mercY(end[1]) - mercY(prev[1]);
  return ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
}

/**
 * Astronomical year when a route leaves the map: deep-time routes clear by 3000 BC so they never cross historical
 * empires; later ocean voyages stay for 300 years after their date.
 */
export function routeUntil(t: number, explicit?: number): number {
  if (explicit !== undefined) return explicit;
  return t < -3000 ? -3000 : t + 300;
}
