import { describe, expect, it } from 'vitest';
import { formatAge, formatDistance, formatDuration, formatKmh, formatSpeed } from './format';

describe('format', () => {
  it('formats speeds in km/h', () => {
    expect(formatSpeed(7.5)).toBe('27');
    expect(formatSpeed(null)).toBe('–');
    expect(formatKmh(72)).toBe('259 km/h');
    expect(formatKmh(null)).toBe('–');
  });

  it('formats distances', () => {
    expect(formatDistance(33)).toBe('35 m');
    expect(formatDistance(244)).toBe('240 m');
    expect(formatDistance(1234)).toBe('1,2 km');
    expect(formatDistance(12_600)).toBe('13 km');
  });

  it('formats ages', () => {
    expect(formatAge(45_000)).toBe('vor 45 s');
    expect(formatAge(185_000)).toBe('vor 3 min');
  });

  it('formats durations', () => {
    expect(formatDuration(45 * 60_000)).toBe('45 min');
    expect(formatDuration(125 * 60_000)).toBe('2 h 05 min');
    expect(formatDuration(-1)).toBe('0 min');
  });
});
