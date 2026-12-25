import { describe, it, expect } from 'vitest';
import { catmullRom, arrowBearing, routeUntil } from '../src/routes';
import { thumbKind } from '../src/panel';

describe('early-human routes', () => {
  it('catmullRom preserves endpoints and subdivides segments smoothly', () => {
    const pts = [[0, 0], [10, 10], [20, 0]];
    const curve = catmullRom(pts, 8);
    expect(curve[0]).toEqual([0, 0]);
    expect(curve[curve.length - 1]).toEqual([20, 0]);
    expect(curve.length).toBe(1 + 2 * 8);
    // Midpoint stays near [10, 10]
    expect(curve[8][0]).toBeCloseTo(10, 5);
    expect(curve[8][1]).toBeCloseTo(10, 5);
  });

  it('catmullRom returns short paths unchanged', () => {
    expect(catmullRom([[1, 2], [3, 4]])).toEqual([[1, 2], [3, 4]]);
  });

  it('arrowBearing points north, east, south, west in Mercator', () => {
    expect(arrowBearing([[0, 0], [0, 10]])).toBeCloseTo(0, 1);
    expect(arrowBearing([[0, 0], [10, 0]])).toBeCloseTo(90, 1);
    expect(arrowBearing([[0, 10], [0, 0]])).toBeCloseTo(180, 1);
    expect(arrowBearing([[10, 0], [0, 0]])).toBeCloseTo(270, 1);
  });

  it('routeUntil clears deep-time routes by 3000 BC and keeps later voyages for 300 years', () => {
    expect(routeUntil(-68050)).toBe(-3000);
    expect(routeUntil(-14050)).toBe(-3000);
    expect(routeUntil(-1199)).toBe(-899);
    expect(routeUntil(500)).toBe(800);
    expect(routeUntil(1280)).toBe(1580);
    expect(routeUntil(-40000, -10000)).toBe(-10000);
  });
});

describe('card thumbnail classification', () => {
  it('recognizes flags in multiple languages and forms', () => {
    expect(thumbKind('https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/Flag_of_the_United_States.svg/500px-Flag_of_the_United_States.svg.png')).toBe('flag');
    expect(thumbKind('https://upload.wikimedia.org/wikipedia/commons/thumb/x/500px-Flagge_Gro%C3%9Fherzogtum_Hessen_ohne_Wappen.svg.png')).toBe('flag');
    expect(thumbKind('https://upload.wikimedia.org/wikipedia/commons/thumb/x/500px-Berber_flag.svg.png')).toBe('flag');
    expect(thumbKind('https://upload.wikimedia.org/wikipedia/commons/thumb/x/500px-Banner_of_Arms_of_the_House_of_Toulouse-Tripoli.svg.png')).toBe('flag');
  });

  it('recognizes coats of arms, seals and emblems', () => {
    expect(thumbKind('https://upload.wikimedia.org/wikipedia/commons/thumb/x/500px-Coat_of_arms_of_Austria-Hungary_%281914%29.svg.png')).toBe('coat');
    expect(thumbKind('https://upload.wikimedia.org/wikipedia/commons/thumb/x/500px-Emblem_of_Nepal.svg.png')).toBe('coat');
    expect(thumbKind('https://upload.wikimedia.org/wikipedia/commons/thumb/x/500px-Blason_de_l%27Auvergne.svg.png')).toBe('coat');
    expect(thumbKind('https://upload.wikimedia.org/wikipedia/commons/thumb/x/500px-COA_Luxembourg_with_crest.svg.png')).toBe('coat');
  });

  it('leaves ordinary photos as photos', () => {
    expect(thumbKind('https://upload.wikimedia.org/wikipedia/commons/thumb/x/500px-Colosseum_in_Rome.jpg')).toBe('photo');
    expect(thumbKind('https://upload.wikimedia.org/wikipedia/commons/thumb/x/500px-Map_of_Roman_Empire.png')).toBe('photo');
  });
});
