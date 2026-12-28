// Geometry that needs no map.
import type { Geometry } from 'geojson';

/** Whether a shape covers a point (even-odd rule for each polygon). */
export function covers(g: Geometry | null, [x, y]: [number, number]): boolean {
  const polygons = g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : [];
  return polygons.some((rings) => {
    let inside = false;
    for (const ring of rings) for (let i = 1; i < ring.length; i++) {
      const [a, b] = [ring[i - 1], ring[i]];
      if (a[1] > y !== b[1] > y && x < a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0])) inside = !inside;
    }
    return inside;
  });
}
