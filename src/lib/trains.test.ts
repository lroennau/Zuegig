import { describe, expect, it } from 'vitest';
import { fromLocal } from '../geo/geo';
import { ORIGIN } from '../geo/testUtils';
import type { RiderPosition } from '../types';
import { TRIP } from '../config';
import { aggregateTrains, angleDiff, fellowRiders, locateTrains, median } from './trains';

const NOW = 1_000_000;
const pos = (id: string, train: string, x: number, y: number, age = 0, speed: number | null = 50, heading: number | null = null): RiderPosition => ({
  id,
  train,
  fix: { ...fromLocal(ORIGIN, x, y), t: NOW - age, speed, heading, accuracy: 10 },
});
const opts = { now: NOW, maxAgeMs: 300_000, minRiders: 1, ...TRIP.locate };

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

describe('locateTrains – who counts as riding in the train', () => {
  // Heading 90 = east, so x is the direction of travel.
  const east = (id: string, x: number, y = 0, age = 0, speed = 50) => pos(id, 'ICE9', x, y, age, speed, 90);

  it('counts devices within one train length that move the same way', () => {
    const [t] = locateTrains([east('a', 0), east('b', 150), east('c', 380), east('d', 900)], opts);
    expect(t.riders).toBe(3);
    expect(t.reporting).toBe(4);
    expect(t.heading).toBeCloseTo(90);
  });

  it('ignores devices going the other way', () => {
    const list = [east('a', 0), east('b', 100), east('c', 150), pos('x', 'ICE9', 50, 0, 0, 50, 270), pos('y', 'ICE9', 80, 0, 0, 50, 265)];
    const [t] = locateTrains(list, opts);
    expect(t.riders).toBe(3);
    expect(t.heading).toBeCloseTo(90);
  });

  it('tolerates courses that differ a little (curves, GPS noise)', () => {
    const list = [pos('a', 'ICE9', 0, 0, 0, 50, 80), pos('b', 'ICE9', 100, 0, 0, 50, 100), pos('c', 'ICE9', 200, 0, 0, 50, 120)];
    expect(locateTrains(list, opts)[0].riders).toBe(3);
  });

  it('lets standing devices (and unknown courses) join any group', () => {
    const list = [east('a', 0), east('b', 100), pos('s', 'ICE9', 200, 0, 0, 0, null), pos('u', 'ICE9', 300, 0, 0, null, null)];
    expect(locateTrains(list, opts)[0].riders).toBe(4);
  });

  it('finds a standing train in any orientation', () => {
    const list = [0, 120, 240, 360].map((d, i) => pos(`s${i}`, 'RE1', d * 0.6, d * 0.8, 0, 0, null));
    const [t] = locateTrains(list, opts);
    expect(t.riders).toBe(4);
    expect(t.heading).toBeNull();
  });

  it('drops devices far to the side (parallel road, wrong number)', () => {
    const list = [east('a', 0), east('b', 100), east('c', 200, 300)];
    expect(locateTrains(list, opts)[0].riders).toBe(2);
  });

  it('carries older fixes forward before comparing (fast train, 5 s between updates)', () => {
    // At 70 m/s a fix 5 s old is 350 m behind – after carrying it forward it sits next to the others.
    const list = [east('a', 0, 0, 0, 70), east('b', -350 + 100, 0, 5_000, 70), east('c', -350 + 300 + 50, 0, 5_000, 70)];
    const [t] = locateTrains(list, opts);
    expect(t.riders).toBe(3);
  });

  it('places the train in the middle of its riders, not of the outliers', () => {
    const list = [east('a', 0), east('b', 190), east('c', 380), east('far', 50_000)];
    const [t] = locateTrains(list, opts);
    const centre = fromLocal(ORIGIN, 190, 0);
    expect(t.lat).toBeCloseTo(centre.lat, 5);
    expect(t.lon).toBeCloseTo(centre.lon, 5);
  });

  it('applies the minimum number of riders to the group, not to all reports', () => {
    const list = [east('a', 0), east('b', 5_000), east('c', 10_000)];
    expect(aggregateTrains(list, { ...opts, minRiders: 2 })).toEqual([]);
    expect(aggregateTrains(list, { ...opts, minRiders: 1 })[0].riders).toBe(1);
  });

  it('counts a device only once', () => {
    const list = [east('a', 0, 0, 10_000), east('a', 0), east('b', 50)];
    expect(locateTrains(list, opts)[0].reporting).toBe(2);
  });

  it('compares compass angles across north', () => {
    expect(angleDiff(350, 10)).toBe(20);
    expect(angleDiff(90, 270)).toBe(180);
  });
});

describe('fellowRiders', () => {
  it('counts the other devices on my train', () => {
    const list = [pos('me', 'ICE1', 0, 0), pos('a', 'ICE1', 0, 0), pos('b', 'ICE1', 0, 0, 999_999), pos('c', 'RE5', 0, 0)];
    expect(fellowRiders(list, 'ICE1', 'me', opts)).toBe(1);
  });
});
