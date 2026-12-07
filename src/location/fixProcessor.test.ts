import { describe, expect, it } from 'vitest';
import { fromLocal } from '../geo/geo';
import { ORIGIN } from '../geo/testUtils';
import { createFixProcessor, SPEED_SMOOTHING, type RawLocation } from './fixProcessor';

/** A raw location `x` metres east of ORIGIN at time `t` (ms). */
function loc(x: number, t: number, coords: Partial<RawLocation['coords']> = {}): RawLocation {
  const p = fromLocal(ORIGIN, x, 0);
  return { timestamp: t, coords: { latitude: p.lat, longitude: p.lon, speed: null, heading: null, accuracy: 5, ...coords } };
}

describe('createFixProcessor', () => {
  it('smooths the reported GPS speed', () => {
    const toFix = createFixProcessor();
    expect(toFix(loc(0, 1000, { speed: 8 }))?.speed).toBe(8);
    expect(toFix(loc(8, 2000, { speed: 6 }))?.speed).toBeCloseTo(8 + SPEED_SMOOTHING * (6 - 8));
  });

  it('derives the speed from positions when the platform reports none', () => {
    const toFix = createFixProcessor();
    expect(toFix(loc(0, 0))?.speed).toBeNull();
    expect(toFix(loc(10, 2000))?.speed).toBeCloseTo(5, 1);
  });

  it('does not derive a speed from inaccurate positions or tiny time steps', () => {
    const toFix = createFixProcessor();
    toFix(loc(0, 0));
    expect(toFix(loc(10, 2000, { accuracy: 80 }))?.speed).toBeNull();
    expect(toFix(loc(20, 2500))?.speed).toBeNull();
  });

  it('does not derive a speed right after a coarse first position (browser network fix)', () => {
    const toFix = createFixProcessor();
    toFix(loc(0, 0, { accuracy: 80 }));
    expect(toFix(loc(60, 1000))?.speed).toBeNull(); // 60 m in 1 s would read as 216 km/h
    expect(toFix(loc(65, 2000))?.speed).toBeCloseTo(5, 1);
  });

  it('shows standing still as 0', () => {
    const toFix = createFixProcessor();
    expect(toFix(loc(0, 0, { speed: 0.3 }))?.speed).toBe(0);
  });

  it('drops repeated and out-of-order locations (background batches)', () => {
    const toFix = createFixProcessor();
    expect(toFix(loc(0, 5000, { speed: 5 }))).not.toBeNull();
    expect(toFix(loc(0, 5000, { speed: 5 }))).toBeNull();
    expect(toFix(loc(-5, 4000, { speed: 5 }))).toBeNull();
    expect(toFix(loc(5, 6000, { speed: 5 }))?.t).toBe(6000);
  });

  it('cleans up heading, accuracy and invalid coordinates', () => {
    const toFix = createFixProcessor();
    const fix = toFix(loc(0, 0, { heading: -1, accuracy: -1, speed: -1 }));
    expect(fix).toMatchObject({ heading: null, accuracy: null, speed: null });
    expect(toFix(loc(0, 1000, { heading: 90, accuracy: 12 }))).toMatchObject({ heading: 90, accuracy: 12 });
    expect(toFix({ timestamp: 2000, coords: { latitude: Number.NaN, longitude: 13.4 } })).toBeNull();
  });
});
