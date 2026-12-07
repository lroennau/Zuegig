import { describe, expect, it } from 'vitest';
import { fromLocal } from '../geo/geo';
import { ORIGIN } from '../geo/testUtils';
import type { Fix } from '../types';
import { StandstillDetector } from './standstill';

const fix = (tS: number, x: number, speed: number | null): Fix => ({ ...fromLocal(ORIGIN, x, 0), t: tS * 1000, speed, heading: null, accuracy: 5 });
const opts = { maxSpeed: 1, maxDriftM: 60, minDurationMs: 60_000 };

describe('StandstillDetector', () => {
  it('reports a stop after a minute and ends it when the train moves', () => {
    const d = new StandstillDetector(opts);
    d.push(fix(0, 0, 40));
    for (let t = 1; t <= 50; t++) d.push(fix(t, 100, 0));
    expect(d.current()).toBeNull();
    for (let t = 51; t <= 70; t++) d.push(fix(t, 102, 0.2));
    expect(d.current()).toMatchObject({ since: 1000, until: null });
    const ended = d.push(fix(80, 300, 15));
    expect(ended).toMatchObject({ since: 1000, until: 80_000 });
    expect(d.current()).toBeNull();
  });

  it('does not count slow creeping over a longer distance', () => {
    const d = new StandstillDetector(opts);
    for (let t = 0; t <= 120; t++) d.push(fix(t, t * 0.9, 0.9));
    expect(d.current()).toBeNull();
  });

  it('ignores fixes without speed', () => {
    const d = new StandstillDetector(opts);
    for (let t = 0; t <= 120; t++) d.push(fix(t, 0, null));
    expect(d.current()).toBeNull();
  });
});
