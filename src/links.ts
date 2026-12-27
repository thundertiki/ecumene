// The address of a view: `#<date>/<lng>,<lat>,<zoom>/<place>`, and `&spread=<id>` with a subject of Spreads open. A tour's address is in tours.ts.
import { HDate, parseDate } from './dates';

export function hashOf(h: HDate): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return h.d ? `${h.y}-${p(h.m!)}-${p(h.d)}` : h.m ? `${h.y}-${p(h.m)}` : String(h.y);
}

/** The last two parts, camera and place, are optional. */
export function parseHash(hash: string) {
  const spread = hash.match(/&spread=([\w-]+)$/)?.[1];
  const [d = '', cam = '', place = ''] = hash.replace(/^#/, '').replace(/&spread=[\w-]*$/, '').split('/').map((x) => decodeURIComponent(x));
  const [lng, lat, zoom] = cam.split(',').map(Number);
  return {
    date: parseDate(d),
    cam: cam && [lng, lat, zoom].every(Number.isFinite) ? { center: [lng, lat] as [number, number], zoom } : undefined,
    place: place || undefined,
    spread,
  };
}

export function viewHash(date: HDate, c: { lng: number; lat: number }, zoom: number, place?: string, spread?: string): string {
  return `#${hashOf(date)}/${c.lng.toFixed(2)},${c.lat.toFixed(2)},${zoom.toFixed(1)}${place === undefined ? '' : `/${encodeURIComponent(place)}`}${spread ? `&spread=${spread}` : ''}`;
}

/** The key a link uses for a polity: its name before 1886, its CShapes code to 2019, its name after. */
export function placeKey(pl: { tier: string; props: Record<string, any> }): string {
  const p = pl.props;
  return String(pl.tier === 'A' ? p.NAME : pl.tier === 'B' ? p.gwcode : p.name ?? p.NAME ?? p.sov);
}
