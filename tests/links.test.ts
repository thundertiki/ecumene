import { describe, expect, it } from 'vitest';
import { hashOf, parseHash, parseQuizHash, placeKey, quizHash, viewHash } from '../src/links';

describe('links', () => {
  it('read back what they were written from, and old or broken ones still open', () => {
    const date = { y: 1914, m: 7, d: 28 };
    const h = viewHash(date, { lng: 12.345, lat: -4.5 }, 3.21, 'Côte d’Ivoire / north');
    expect(h.startsWith('#1914-07-28/12.35,-4.50,3.2/')).toBe(true);
    expect(parseHash(h)).toEqual({ date, cam: { center: [12.35, -4.5], zoom: 3.2 }, place: 'Côte d’Ivoire / north' });
    expect(parseHash('#1492')).toMatchObject({ date: { y: 1492 }, cam: undefined, place: undefined });
    expect(parseHash(`#${hashOf({ y: -499 })}`).date).toMatchObject({ y: -499 });
    expect(parseHash('#1492/a,b,c').cam).toBeUndefined();
    expect(placeKey({ tier: 'A', props: { NAME: 'Mali' } })).toBe('Mali');
    expect(placeKey({ tier: 'B', props: { gwcode: 220 } })).toBe('220');
    expect(placeKey({ tier: 'C', props: { name: 'France', sov: 'France' } })).toBe('France');
    {
      const h = viewHash({ y: -5499 }, { lng: 1, lat: 2 }, 3, undefined, 'farming');
      expect(h).toBe('#-5499/1.00,2.00,3.0&spread=farming');
      expect(parseHash(h)).toMatchObject({ date: { y: -5499 }, cam: { zoom: 3 }, spread: 'farming', place: undefined });
      expect(parseHash('#-5499&spread=farming')).toMatchObject({ date: { y: -5499 }, spread: 'farming' });
    }
  });
  it('carry a spot, and drop a broken one', () => {
    const h = viewHash({ y: 1200 }, { lng: 1, lat: 2 }, 3, undefined, undefined, [-12.5, 41.9]);
    expect(h).toBe('#1200/1.00,2.00,3.0&spot=-12.5,41.9');
    expect(parseHash(h)).toMatchObject({ date: { y: 1200 }, cam: { zoom: 3 }, spot: [-12.5, 41.9] });
    for (const bad of ['#1200&spot=', '#1200&spot=999,1', '#1200&spot=1.2.3,4']) expect(parseHash(bad)).toMatchObject({ date: { y: 1200 }, spot: undefined });
  });
  it('to a round of the quiz carry its seed and nothing else', () => {
    expect(parseQuizHash(quizHash('2027-01-01'))).toBe('2027-01-01');
    for (const bad of ['#quiz=', '#quiz=<b>', '#1914', `#quiz=${'a'.repeat(21)}`]) expect(parseQuizHash(bad)).toBeUndefined();
  });
});
