import { describe, expect, it } from 'vitest';
import { fromLocal } from '../geo/geo';
import { ORIGIN } from '../geo/testUtils';
import type { RiderPosition } from '../types';
import { aggregateTrains, fellowRiders, median } from './trains';

const NOW = 1_000_000;
const pos = (id: string, train: string, x: number, y: number, age = 0, speed: number | null = 50): RiderPosition => ({
  id,
  train,
  fix: { ...fromLocal(ORIGIN, x, y), t: NOW - age, speed, heading: null, accuracy: 10 },
});
const opts = { now: NOW, maxAgeMs: 300_000, minRiders: 1, outlierM: 5000 };

describe('aggregateTrains', () => {
  it('combines devices of the same train', () => {
    const trains = aggregateTrains([pos('a', 'ICE1', 0, 0), pos('b', 'ICE1', 100, 0), pos('c', 'RE5', 9000, 0)], opts);
    expect(trains.map((t) => [t.key, t.riders])).toEqual([
      ['ICE1', 2],
      ['RE5', 1],
    ]);
  });

  it('ignores old positions', () => {
    expect(aggregateTrains([pos('a', 'ICE1', 0, 0, 400_000)], opts)).toEqual([]);
  });

  it('drops a far-away outlier (mistyped train number)', () => {
    const trains = aggregateTrains(
      [pos('a', 'ICE1', 0, 0), pos('b', 'ICE1', 50, 0), pos('c', 'ICE1', 80, 0), pos('x', 'ICE1', 300_000, 0)],
      opts,
    );
    expect(trains[0].riders).toBe(3);
    expect(Math.abs(trains[0].lon - ORIGIN.lon)).toBeLessThan(0.01);
  });

  it('hides trains below the minimum – unless I am on board', () => {
    const list = [pos('a', 'ICE1', 0, 0)];
    expect(aggregateTrains(list, { ...opts, minRiders: 2 })).toEqual([]);
    expect(aggregateTrains(list, { ...opts, minRiders: 2, myId: 'a' })[0].mine).toBe(true);
  });

  it('uses the median speed', () => {
    const trains = aggregateTrains([pos('a', 'X1', 0, 0, 0, 10), pos('b', 'X1', 0, 0, 0, 60), pos('c', 'X1', 0, 0, 0, 62)], opts);
    expect(trains[0].speed).toBe(60);
    expect(median([])).toBeNaN();
  });
});

describe('fellowRiders', () => {
  it('counts the other devices on my train', () => {
    const list = [pos('me', 'ICE1', 0, 0), pos('a', 'ICE1', 0, 0), pos('b', 'ICE1', 0, 0, 999_999), pos('c', 'RE5', 0, 0)];
    expect(fellowRiders(list, 'ICE1', 'me', opts)).toBe(1);
  });
});
