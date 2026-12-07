import { describe, expect, it } from 'vitest';
import { decodePositions } from './positions';

describe('decodePositions', () => {
  it('keeps valid entries only', () => {
    const list = decodePositions({
      ICE1: { a: { lat: 52.5, lon: 13.4, ts: 5, v: 40 }, b: { lat: 'x', lon: 1, ts: 1 }, c: { lat: 95, lon: 1, ts: 1 } },
      'bad key': { d: { lat: 1, lon: 1, ts: 1 } },
      RE5: null,
    });
    expect(list).toEqual([{ id: 'a', train: 'ICE1', fix: { lat: 52.5, lon: 13.4, t: 5, speed: 40, heading: null, accuracy: null } }]);
    expect(decodePositions(null)).toEqual([]);
  });
});
