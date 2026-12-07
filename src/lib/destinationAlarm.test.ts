import { describe, expect, it } from 'vitest';
import { fromLocal } from '../geo/geo';
import { ORIGIN } from '../geo/testUtils';
import { checkAlarm } from './destinationAlarm';

describe('checkAlarm', () => {
  const alarm = { destination: ORIGIN, radiusM: 2000, triggered: false };

  it('rings once inside the radius', () => {
    expect(checkAlarm(alarm, fromLocal(ORIGIN, 5000, 0), 50).ring).toBe(false);
    const near = checkAlarm(alarm, fromLocal(ORIGIN, 1500, 0), 50);
    expect(near.ring).toBe(true);
    expect(near.distanceM).toBeCloseTo(1500, -1);
    expect(checkAlarm({ ...alarm, triggered: true }, fromLocal(ORIGIN, 1500, 0), 50).ring).toBe(false);
  });

  it('estimates the arrival only while moving', () => {
    expect(checkAlarm(alarm, fromLocal(ORIGIN, 10_000, 0), 50).etaMs).toBeCloseTo(200_000, -3);
    expect(checkAlarm(alarm, fromLocal(ORIGIN, 10_000, 0), 0.5).etaMs).toBeNull();
  });
});
