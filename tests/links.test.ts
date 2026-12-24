import { describe, expect, it } from 'vitest';
import { hashOf, parseHash, placeKey, viewHash } from '../src/links';

describe('links', () => {
  it('read back what they were written from', () => {
    const date = { y: 1914, m: 7, d: 28 };
    const h = viewHash(date, { lng: 12.345, lat: -4.5 }, 3.21, 'Côte d’Ivoire / north');
    expect(h.startsWith('#1914-07-28/12.35,-4.50,3.2/')).toBe(true);
    expect(parseHash(h)).toEqual({ date, cam: { center: [12.35, -4.5], zoom: 3.2 }, place: 'Côte d’Ivoire / north' });
  });
  it('need no camera or place, and take years BC', () => {
    expect(parseHash('#1492')).toMatchObject({ date: { y: 1492 }, cam: undefined, place: undefined });
    expect(parseHash(`#${hashOf({ y: -499 })}`).date).toMatchObject({ y: -499 });
  });
  it('ignore a broken camera', () => {
    expect(parseHash('#1492/a,b,c').cam).toBeUndefined();
  });
  it('name a polity by what its data set has', () => {
    expect(placeKey({ tier: 'A', props: { NAME: 'Mali' } })).toBe('Mali');
    expect(placeKey({ tier: 'B', props: { gwcode: 220 } })).toBe('220');
    expect(placeKey({ tier: 'C', props: { name: 'France', sov: 'France' } })).toBe('France');
  });
});
