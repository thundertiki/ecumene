// The address of a view: `#<date>/<lng>,<lat>,<zoom>/<place>`, and `&spread=<id>` with a subject of Spreads open or
// `&spot=<lng>,<lat>` with the list of who held a spot. A tour's address is in tours.ts.
import { HDate, parseDate } from './dates';

/** Share links always point at the public web app, whichever version (web, installer) made them. */
export const SITE = 'https://thundertiki.github.io/ecumene/';

export function hashOf(h: HDate): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return h.d ? `${h.y}-${p(h.m!)}-${p(h.d)}` : h.m ? `${h.y}-${p(h.m)}` : String(h.y);
}

/** The last two parts, camera and place, are optional. */
export function parseHash(hash: string) {
  const spread = hash.match(/&spread=([\w-]+)$/)?.[1];
  const [x, y] = (hash.match(/&spot=(-?[\d.]+,-?[\d.]+)$/)?.[1] ?? '').split(',').map(Number);
  const spot = Math.abs(x) <= 180 && Math.abs(y) <= 90 ? [x, y] as [number, number] : undefined;
  const [d = '', cam = '', place = ''] = hash.replace(/^#/, '').replace(/&(spread|spot)=[\w.,-]*$/, '').split('/').map((x) => decodeURIComponent(x));
  const [lng, lat, zoom] = cam.split(',').map(Number);
  return {
    date: parseDate(d),
    cam: cam && [lng, lat, zoom].every(Number.isFinite) ? { center: [lng, lat] as [number, number], zoom } : undefined,
    place: place || undefined,
    spread,
    spot,
  };
}

export function viewHash(date: HDate, c: { lng: number; lat: number }, zoom: number, place?: string, spread?: string, spot?: [number, number]): string {
  return `#${hashOf(date)}/${c.lng.toFixed(2)},${c.lat.toFixed(2)},${zoom.toFixed(1)}${place === undefined ? '' : `/${encodeURIComponent(place)}`}${spread ? `&spread=${spread}` : spot ? `&spot=${spot.join(',')}` : ''}`;
}

/** A link to a round of the quiz: `#quiz=<seed>`, the seed being its day or a few random characters. */
export const quizHash = (seed: string) => `#quiz=${seed}`;
export const parseQuizHash = (hash: string): string | undefined => hash.match(/^#quiz=([\w-]{1,20})$/)?.[1];

/** The key a link uses for a polity: its name before 1886, its CShapes code to 2019, its name after. */
export function placeKey(pl: { tier: string; props: Record<string, any> }): string {
  const p = pl.props;
  return String(pl.tier === 'A' ? p.NAME : pl.tier === 'B' ? p.gwcode : p.name ?? p.NAME ?? p.sov);
}
