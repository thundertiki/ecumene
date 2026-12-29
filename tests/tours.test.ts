import { describe, it, expect } from 'vitest';
import { validateTour, stops, findStop, blocsAt, blocLookup, parseTourHash, tourHash, type Tour, type Bloc } from '../src/tours';

const cam = { center: [0, 45] as [number, number], zoom: 3 };
const item = (id: string, extra: Record<string, unknown> = {}) => ({ id, kind: 'text', title: id, date: '1914-07-28', camera: cam, text: 'x', ...extra });
const tour = (sections: any[], extra: Record<string, unknown> = {}) =>
  ({ id: 't', title: 'T', years: '1914', summary: 's', sections, ...extra }) as unknown as Tour;
const section = (id: string, items: any[]) => ({ id, title: id, intro: 'i', date: '1914', camera: cam, items });

describe('tours', () => {
  it('accepts a valid tour and reports what is broken, with the id', () => {
    {
      expect(validateTour(tour([section('s1', [item('a')])]))).toEqual([]);
    }
    {
      const p = validateTour(tour([section('s1', [{ ...item('noText'), text: undefined }])]));
      expect(p.some((m) => m.includes('noText'))).toBe(true);
    }
    {
      const p = validateTour(tour([section('s1', [item('badDate', { date: '1914-13-40' })])]));
      expect(p.some((m) => m.includes('badDate'))).toBe(true);
    }
    {
      const p = validateTour(tour([section('dup', [item('dup')])]));
      expect(p.some((m) => m.includes('dup'))).toBe(true);
    }
    {
      const p = validateTour(tour([section('s1', [item('arrowItem', { arrows: ['x'] })])]));
      expect(p.some((m) => m.includes('arrowItem'))).toBe(true);
    }
    {
      const p = validateTour(tour([section('s1', [item('a', { pin: 'Nowhere', fronts: ['x'] })])]));
      expect(p).toHaveLength(2);
    }
  });

  it('lists each section and then its items, and reads tour links', () => {
    const t = tour([section('s1', [item('i1'), item('i2')]), section('s2', [item('i3'), item('i4')])]);
    expect(stops(t).map((s) => s.id)).toEqual(['s1', 'i1', 'i2', 's2', 'i3', 'i4']);
    expect(findStop(t, 'i3')?.index).toBe(4);
    expect(findStop(t, 'x')).toBeUndefined();
    expect(parseTourHash('#tour=ww1/verdun')).toEqual({ tour: 'ww1', item: 'verdun' });
    expect(parseTourHash('#tour=ww1')).toEqual({ tour: 'ww1' });
    expect(parseTourHash('#1914-07-28/0,0,1')).toBeUndefined();
    expect(tourHash('ww1', 'verdun')).toBe('#tour=ww1/verdun');
  });

  it('shades bloc members by date, colonies with the power that ruled them, with an exclusive end', () => {
    {
      const blocs: Bloc[] = [
        { id: 'e', name: 'Entente', color: '#4a7bd0', members: [{ ref: '325', from: '1915-05-23' }, { ref: '365', from: '1914-08-01', to: '1918-03-03' }] },
      ];
      expect(blocsAt(blocs, '1915-05-22').has('325')).toBe(false);
      expect(blocsAt(blocs, '1915-05-23').get('325')?.id).toBe('e');
      expect(blocsAt(blocs, '1918-03-02').has('365')).toBe(true);
      expect(blocsAt(blocs, '1918-03-03').has('365')).toBe(false);
    }
    {
      const t = tour([], {
        neutral: ['700'],
        blocs: [{ id: 'e', name: 'E', color: '#fff', members: [{ ref: '200', from: '1914-08-04' }, { ref: '41', from: '1918-07-12' }, { ref: '2', from: '1917-04-06' }] }],
      });
      const at = blocLookup(t, '1917-06-01');
      expect(at('750', '200')?.id).toBe('e'); // British Raj
      expect(at('700', '200')).toBeUndefined(); // Afghanistan: a protectorate that stayed neutral
      expect(at('41', '2')).toBeUndefined(); // Haiti: occupied by the US, joined later
      expect(blocLookup(t, '1918-08-01')('41', '2')?.id).toBe('e');
      expect(blocLookup(t, '1914-08-01')('750', '200')).toBeUndefined();
    }
  });
});
