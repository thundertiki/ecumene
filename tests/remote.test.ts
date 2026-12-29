import { expect, it } from 'vitest';
import { readAsk } from '../src/remote';

it('an event from the app around the map does one known thing, or nothing', () => {
  expect(readAsk({ date: '1914-07-28', moving: true })).toEqual({ date: { y: 1914, m: 7, d: 28 }, moving: true });
  expect(readAsk({ tour: 'ww1', stop: 'sarajevo' })).toEqual({ tour: 'ww1', stop: 'sarajevo' });
  expect(readAsk({ step: -1 })).toEqual({ step: -1 });
  for (const bad of [null, 'ww1', {}, { date: 'soon' }, { tour: '../x' }, { step: 5 }, { clean: 'yes' }]) expect(readAsk(bad)).toBeUndefined();
});
