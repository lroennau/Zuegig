import { describe, expect, it } from 'vitest';
import { fromLocal } from '../geo/geo';
import { ORIGIN } from '../geo/testUtils';
import type { Fix } from '../types';
import { averageSpeed, boundsOf, decodeTrip, standstillTotalMs, TripRecorder, tripTrack } from './trip';

const fix = (tS: number, x: number, speed = 50, accuracy = 10): Fix => ({ ...fromLocal(ORIGIN, x, 0), t: tS * 1000, speed, heading: 90, accuracy });

describe('TripRecorder', () => {
  it('records distance, top speed and a compact track', () => {
    const rec = new TripRecorder({ id: 't1', train: 'ICE1', startedAt: 0, demo: false });
    for (let t = 0; t <= 100; t++) rec.push(fix(t, t * 50, t === 50 ? 70 : 50));
    const trip = rec.finish(100_000);
    expect(trip.distanceM).toBeCloseTo(5000, -1);
    expect(trip.maxSpeed).toBe(70);
    const track = tripTrack(trip);
    expect(track.length).toBeGreaterThan(50);
    expect(track.length).toBeLessThanOrEqual(101);
    expect(averageSpeed(trip)).toBeCloseTo(50, 0);
  });

  it('skips GPS glitches and inaccurate fixes', () => {
    const rec = new TripRecorder({ id: 't1', train: 'ICE1', startedAt: 0, demo: false });
    rec.push(fix(0, 0));
    rec.push(fix(1, 50_000)); // 50 km in one second
    rec.push(fix(2, 900, 50, 500)); // too inaccurate
    rec.push(fix(3, 150));
    expect(rec.distanceM).toBeCloseTo(150, 0);
  });

  it('keeps standstills, also one still in progress', () => {
    const rec = new TripRecorder({ id: 't1', train: 'ICE1', startedAt: 0, demo: true });
    rec.addStandstill({ ...ORIGIN, since: 1000, until: 61_000 });
    const trip = rec.finish(200_000, { ...ORIGIN, since: 140_000, until: null });
    expect(trip.standstills).toHaveLength(2);
    expect(standstillTotalMs(trip)).toBe(120_000);
  });
});

describe('decodeTrip', () => {
  it('round-trips and rejects junk', () => {
    const rec = new TripRecorder({ id: 't1', train: 'ICE1', startedAt: 0, demo: false });
    rec.push(fix(0, 0));
    rec.push(fix(10, 500));
    const trip = rec.finish(10_000, null, true);
    expect(decodeTrip(JSON.parse(JSON.stringify(trip)))).toEqual(trip);
    expect(decodeTrip({ id: 1 })).toBeNull();
    expect(decodeTrip(null)).toBeNull();
  });

  it('computes bounds of tracks', () => {
    expect(boundsOf([])).toBeNull();
    expect(boundsOf([[ORIGIN, { lat: 53, lon: 14 }]])).toEqual({ sw: ORIGIN, ne: { lat: 53, lon: 14 } });
  });
});
