import { describe, expect, it } from 'vitest';
import { fromLocal, haversine, projectOnSegment } from './geo';
import { Polyline } from './polyline';
import { ORIGIN, lineFromMeters } from './testUtils';

describe('haversine', () => {
  it('measures one degree of latitude as ~111.2 km', () => {
    expect(haversine({ lat: 50, lon: 8 }, { lat: 51, lon: 8 })).toBeCloseTo(111_195, -1);
  });

  it('measures Berlin–Hamburg as ~255 km', () => {
    const d = haversine({ lat: 52.52, lon: 13.405 }, { lat: 53.5511, lon: 9.9937 });
    expect(d).toBeGreaterThan(250_000);
    expect(d).toBeLessThan(260_000);
  });

  it('agrees with the local projection on short distances', () => {
    const p = fromLocal(ORIGIN, 300, 400);
    expect(haversine(ORIGIN, p)).toBeCloseTo(500, 0);
  });
});

describe('projectOnSegment', () => {
  it('projects a point beside the middle of a segment', () => {
    const a = fromLocal(ORIGIN, 0, 0);
    const b = fromLocal(ORIGIN, 100, 0);
    const p = fromLocal(ORIGIN, 50, 10);
    const pr = projectOnSegment(p, a, b);
    expect(pr.t).toBeCloseTo(0.5, 3);
    expect(pr.offset).toBeCloseTo(10, 1);
    expect(pr.length).toBeCloseTo(100, 1);
  });

  it('reports positions beyond the segment end unclamped', () => {
    const a = fromLocal(ORIGIN, 0, 0);
    const b = fromLocal(ORIGIN, 100, 0);
    const pr = projectOnSegment(fromLocal(ORIGIN, 130, 0), a, b);
    expect(pr.tRaw).toBeCloseTo(1.3, 3);
    expect(pr.t).toBe(1);
    expect(pr.offset).toBeCloseTo(30, 1);
  });
});

describe('Polyline', () => {
  it('walks along by metres', () => {
    const line = lineFromMeters([
      [0, 0],
      [1000, 0],
    ]);
    expect(haversine(line.points[0], line.at(250).pos)).toBeCloseTo(250, 0);
  });

  it('wraps around closed loops', () => {
    const loop = new Polyline(
      [fromLocal(ORIGIN, 0, 0), fromLocal(ORIGIN, 100, 0), fromLocal(ORIGIN, 100, 100), fromLocal(ORIGIN, 0, 100)],
      true,
    );
    expect(loop.length).toBeCloseTo(400, 0);
    expect(haversine(loop.at(450).pos, loop.at(50).pos)).toBeLessThan(0.01);
  });
});
