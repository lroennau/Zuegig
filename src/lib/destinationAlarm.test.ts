import { describe, expect, it } from 'vitest';
import { fromLocal } from '../geo/geo';
import { ORIGIN } from '../geo/testUtils';
import { ALARM_MIN_VOLUME, alarmVolume, checkAlarm } from './destinationAlarm';

describe('checkAlarm', () => {
  const alarm = { destination: ORIGIN, radiusM: 2000, triggered: false, silenced: false };

  it('rings once inside the radius', () => {
    expect(checkAlarm(alarm, fromLocal(ORIGIN, 5000, 0), 50).ring).toBe(false);
    const near = checkAlarm(alarm, fromLocal(ORIGIN, 1500, 0), 50);
    expect(near.ring).toBe(true);
    expect(near.inside).toBe(true);
    expect(near.distanceM).toBeCloseTo(1500, -1);
    const again = checkAlarm({ ...alarm, triggered: true }, fromLocal(ORIGIN, 1500, 0), 50);
    expect(again.ring).toBe(false);
    expect(again.inside).toBe(true);
  });

  it('estimates the arrival only while moving', () => {
    expect(checkAlarm(alarm, fromLocal(ORIGIN, 10_000, 0), 50).etaMs).toBeCloseTo(200_000, -3);
    expect(checkAlarm(alarm, fromLocal(ORIGIN, 10_000, 0), 0.5).etaMs).toBeNull();
  });
});

describe('alarmVolume', () => {
  it('is silent outside, quiet at the edge and loud near the destination', () => {
    expect(alarmVolume(2001, 2000)).toBe(0);
    expect(alarmVolume(2000, 2000)).toBeCloseTo(ALARM_MIN_VOLUME);
    expect(alarmVolume(1200, 2000)).toBeCloseTo(ALARM_MIN_VOLUME + (1 - ALARM_MIN_VOLUME) * 0.5);
    expect(alarmVolume(400, 2000)).toBe(1);
    expect(alarmVolume(0, 2000)).toBe(1);
  });

  it('grows steadily while approaching', () => {
    let last = 0;
    for (let d = 5000; d >= 0; d -= 250) {
      const v = alarmVolume(d, 5000);
      expect(v).toBeGreaterThanOrEqual(last);
      last = v;
    }
  });
});
