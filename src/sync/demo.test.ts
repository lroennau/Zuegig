import { afterEach, describe, expect, it, vi } from 'vitest';
import { TRIP } from '../config';
import { haversine } from '../geo/geo';
import { aggregateTrains, locateTrains } from '../lib/trains';
import { DEMO_LINES, DEMO_STRAYS, DEMO_TRAIN } from './demoData';
import { DemoTrainSim } from './demoSim';
import { DemoTransport, DEMO_SELF_ID } from './demoTransport';

describe('demo tracks', () => {
  it('follow the railway with many points and stops in travel order', () => {
    for (const line of DEMO_LINES) {
      expect(line.path.length).toBeGreaterThan(50);
      expect(line.stops[0].at).toBe(0);
      expect(line.stops[line.stops.length - 1].at).toBe(line.path.length - 1);
      for (let i = 1; i < line.stops.length; i++) expect(line.stops[i].at).toBeGreaterThan(line.stops[i - 1].at);
      // Simplified to 40 m, so straight sections may be long – but no jumps across the country.
      for (let i = 1; i < line.path.length; i++) expect(haversine(line.path[i - 1], line.path[i])).toBeLessThan(10_000);
    }
  });
});

describe('DemoTrainSim', () => {
  it('moves along the line, stops and comes back', () => {
    for (const line of DEMO_LINES) {
      const sim = new DemoTrainSim({ ...line, phase: 0 });
      expect(sim.at(0).speed).toBe(0); // dwell at the first stop
      expect(haversine(sim.at(0).pos, line.path[0])).toBeLessThan(1);
      const speeds = Array.from({ length: 400 }, (_, i) => sim.at((i / 400) * sim.cycleS).speed);
      expect(Math.max(...speeds)).toBeLessThanOrEqual(line.vmax + 1e-9);
      expect(Math.max(...speeds)).toBeGreaterThan(line.vmax * 0.9);
      expect(haversine(sim.at(sim.cycleS).pos, line.path[0])).toBeLessThan(1); // full cycle
    }
  });

  it('never jumps: positions change smoothly', () => {
    const sim = new DemoTrainSim(DEMO_LINES[0]);
    for (let t = 0; t < sim.cycleS; t += 7) {
      const d = haversine(sim.at(t).pos, sim.at(t + 1).pos);
      expect(d).toBeLessThan(DEMO_LINES[0].vmax + 1);
    }
  });

  it('starts my demo train a few minutes before an unplanned stop', () => {
    const sim = new DemoTrainSim(DEMO_LINES.find((l) => l.train === DEMO_TRAIN)!);
    expect(sim.at(0).speed).toBeGreaterThan(30);
    let stopAt = -1;
    for (let t = 0; t < 900; t += 5) {
      if (sim.at(t).stop) {
        stopAt = t;
        break;
      }
    }
    expect(stopAt).toBeGreaterThan(60);
    expect(stopAt).toBeLessThan(480);
    expect(sim.at(stopAt).stop).toMatch(/Signalhalt/);
  });
});

describe('DemoTransport', () => {
  afterEach(() => vi.useRealTimers());

  it('has trains with riders and reports from the start, and new reports keep coming', async () => {
    vi.useFakeTimers();
    const demo = new DemoTransport();
    const seen: number[] = [];
    await demo.connect({ onPositions: (list) => seen.push(list.length), onStatus: () => undefined });
    await demo.setTrain(DEMO_TRAIN);
    vi.advanceTimersByTime(1000);
    const { positions } = demo.positionsAt(Date.now());
    const trains = aggregateTrains(positions, { now: Date.now(), maxAgeMs: 60_000, minRiders: 1, ...TRIP.locate, myId: DEMO_SELF_ID });
    expect(trains).toHaveLength(DEMO_LINES.length);
    expect(trains.find((t) => t.key === DEMO_TRAIN)?.mine).toBe(true);

    let reports = 0;
    let foreignId = '';
    demo.watchReports(DEMO_TRAIN, (list) => {
      reports = list.length;
      foreignId = list[0].id;
    });
    const initial = reports;
    expect(initial).toBeGreaterThan(0);
    vi.advanceTimersByTime(10 * 60_000);
    expect(reports).toBeGreaterThan(initial);

    const before = reports;
    const { report } = demo.sendReport(DEMO_TRAIN, { category: 'wc', coach: '3', note: null });
    expect(reports).toBe(before + 1);
    await demo.deleteReport(report);
    expect(reports).toBe(before);
    // Only my own reports can be deleted.
    await demo.deleteReport({ id: foreignId, train: DEMO_TRAIN });
    expect(reports).toBe(before);
    await demo.disconnect();
  });
});

describe('DemoTransport and the train locator', () => {
  it('leaves out devices that report a train they are not on', () => {
    const demo = new DemoTransport();
    const now = Date.now();
    const { positions } = demo.positionsAt(now);
    const located = locateTrains(positions, { now, maxAgeMs: 60_000, ...TRIP.locate });
    for (const stray of DEMO_STRAYS) {
      const t = located.find((l) => l.key === stray.train)!;
      expect(t.reporting).toBe(t.riders + 1);
    }
    // Every train's riders fit in one train length around its position.
    for (const t of located) {
      const own = positions.filter((p) => p.train === t.key && haversine(p.fix, t) <= TRIP.locate.trainLengthM);
      expect(own.length).toBeGreaterThanOrEqual(t.riders);
    }
  });
});
