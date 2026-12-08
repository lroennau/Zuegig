import { describe, expect, it } from 'vitest';
import { fromLocal } from '../geo/geo';
import { ORIGIN } from '../geo/testUtils';
import { ALARM_FULL_VOLUME_M, ALARM_MIN_VOLUME, alarmVolume, checkAlarm } from './destinationAlarm';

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
  it('is silent outside, barely audible at the edge and full only at the destination', () => {
    expect(alarmVolume(10_001, 10_000)).toBe(0);
    expect(alarmVolume(10_000, 10_000)).toBeCloseTo(ALARM_MIN_VOLUME);
    // halfway: halfway in decibels, still quiet
    expect(alarmVolume(5050, 10_000)).toBeCloseTo(Math.sqrt(ALARM_MIN_VOLUME));
    expect(alarmVolume(2000, 10_000)).toBeLessThan(0.5);
    expect(alarmVolume(1000, 10_000)).toBeLessThan(1);
    expect(alarmVolume(ALARM_FULL_VOLUME_M, 10_000)).toBe(1);
    expect(alarmVolume(0, 10_000)).toBe(1);
  });

  it('works for the smallest radius', () => {
    expect(alarmVolume(500, 500)).toBeCloseTo(ALARM_MIN_VOLUME);
    expect(alarmVolume(300, 500)).toBeLessThan(0.2);
    expect(alarmVolume(50, 500)).toBe(1);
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
