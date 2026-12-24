import { describe, it, expect } from 'vitest';
import { sheetPadding } from '../src/sheet';

describe('sheetPadding', () => {
  it('on phones leaves room for the date bar, and for the sheet above it when open', () => {
    expect(sheetPadding('half', 300, true, 180)).toEqual({ top: 60, bottom: 480, left: 0, right: 0 });
    expect(sheetPadding('full', 500, true)).toEqual({ top: 60, bottom: 500, left: 0, right: 0 });
    expect(sheetPadding('peek', 40, true, 180)).toEqual({ top: 0, bottom: 180, left: 0, right: 0 });
  });
  it('on wide screens leaves room for the date bar and the open card at the right', () => {
    expect(sheetPadding('peek', 300, false, 170, 376)).toEqual({ top: 0, bottom: 170, left: 0, right: 0 });
    expect(sheetPadding('half', 300, false, 170, 376)).toEqual({ top: 0, bottom: 170, left: 0, right: 376 });
  });
});
