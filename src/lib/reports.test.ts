import { describe, expect, it } from 'vitest';
import type { StatusReport } from '../types';
import { cleanReportInput, decodeReport, groupReports } from './reports';

const r = (over: Partial<StatusReport>): StatusReport => ({
  id: Math.random().toString(36),
  train: 'ICE1',
  category: 'voll',
  coach: '7',
  note: null,
  t: 1000,
  by: 'a',
  ...over,
});

describe('reports', () => {
  it('cleans input', () => {
    expect(cleanReportInput({ category: 'voll', coach: 'Wagen 12', note: '  sehr   voll ' })).toEqual({
      category: 'voll',
      coach: '12',
      note: 'sehr voll',
    });
    // No coach for the bistro, empty note → null.
    expect(cleanReportInput({ category: 'bistro', coach: '3', note: ' ' })).toEqual({ category: 'bistro', coach: null, note: null });
  });

  it('rejects invalid data from the backend', () => {
    expect(decodeReport('x', 'ICE1', { cat: 'hack', ts: 1, by: 'a' })).toBeNull();
    expect(decodeReport('x', 'ICE1', { cat: 'wc', by: 'a' })).toBeNull();
    expect(decodeReport('x', 'ICE1', { cat: 'wc', ts: 5, by: 'a', coach: '<b>9</b>', note: 'x'.repeat(500) })).toMatchObject({
      coach: '9',
      note: 'x'.repeat(140),
    });
  });

  it('groups by category and coach, counting distinct authors', () => {
    const groups = groupReports(
      [
        r({ t: 1000, by: 'a', note: 'alt' }),
        r({ t: 2000, by: 'b', note: 'neu' }),
        r({ t: 2500, by: 'b' }),
        r({ t: 1500, coach: '5' }),
        r({ t: -999_999, category: 'wc' }),
      ],
      { now: 3000, maxAgeMs: 10_000, myId: 'a' },
    );
    expect(groups.map((g) => [g.key, g.count])).toEqual([
      ['voll:7', 2],
      ['voll:5', 1],
    ]);
    expect(groups[0].notes).toEqual(['neu', 'alt']);
    expect(groups[0].own.map((o) => o.t)).toEqual([1000]);
    expect(groups[1].own).toHaveLength(1);
  });
});
