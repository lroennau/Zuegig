import { Polyline } from '../geo/polyline';
import type { LatLon } from '../types';
import type { DemoLine } from './demoData';

/** Acceleration and braking in m/s². */
const ACCEL = 0.5;

type Phase =
  | { kind: 'dwell'; duration: number; s: number; name: string }
  | { kind: 'run'; duration: number; from: number; to: number; vmax: number; accelT: number };

export type DemoState = { pos: LatLon; heading: number; speed: number; stop: string | null };

/**
 * Moves one demo train along its line: accelerate, cruise, brake, dwell at each stop, then
 * the same way back. Pure and deterministic, so the demo and the tests agree.
 */
export class DemoTrainSim {
  private readonly line: Polyline;
  private readonly phases: Phase[] = [];
  readonly cycleS: number;

  constructor(readonly spec: DemoLine) {
    this.line = new Polyline(spec.path);
    const stopS = spec.stops.map((stop) => ({ s: this.line.cum[stop.at], dwell: stop.dwellS, name: stop.name }));
    const forward = this.buildDirection(stopS);
    const backward = this.buildDirection([...stopS].reverse());
    this.phases = [...forward, ...backward];
    this.cycleS = this.phases.reduce((sum, ph) => sum + ph.duration, 0);
  }

  private buildDirection(stops: { s: number; dwell: number; name: string }[]): Phase[] {
    const phases: Phase[] = [];
    for (let i = 0; i < stops.length; i++) {
      // The last stop's dwell is the first of the way back; skip it here except at the very end.
      if (i < stops.length - 1) phases.push({ kind: 'dwell', duration: stops[i].dwell, s: stops[i].s, name: stops[i].name });
      if (i === stops.length - 1) break;
      const from = stops[i].s;
      const to = stops[i + 1].s;
      const len = Math.abs(to - from);
      let vmax = this.spec.vmax;
      let accelT = vmax / ACCEL;
      let duration: number;
      if (len < vmax * accelT) {
        // Too short to reach top speed: accelerate to the middle, then brake.
        vmax = Math.sqrt(len * ACCEL);
        accelT = vmax / ACCEL;
        duration = 2 * accelT;
      } else {
        duration = 2 * accelT + (len - vmax * accelT) / vmax;
      }
      phases.push({ kind: 'run', duration, from, to, vmax, accelT });
    }
    return phases;
  }

  /** State `tS` seconds after the demo started. */
  at(tS: number): DemoState {
    let t = (((tS + this.spec.phase * this.cycleS) % this.cycleS) + this.cycleS) % this.cycleS;
    for (const ph of this.phases) {
      if (t > ph.duration) {
        t -= ph.duration;
        continue;
      }
      if (ph.kind === 'dwell') {
        const { pos, heading } = this.line.at(ph.s);
        return { pos, heading, speed: 0, stop: ph.name };
      }
      const { travelled, speed } = runProfile(ph, t);
      const dir = ph.to >= ph.from ? 1 : -1;
      const { pos, heading } = this.line.at(ph.from + dir * travelled);
      return { pos, heading: dir > 0 ? heading : (heading + 180) % 360, speed, stop: null };
    }
    const last = this.phases[this.phases.length - 1];
    const { pos, heading } = this.line.at(last.kind === 'run' ? last.to : last.s);
    return { pos, heading, speed: 0, stop: null };
  }
}

function runProfile(ph: Extract<Phase, { kind: 'run' }>, t: number): { travelled: number; speed: number } {
  const { vmax, accelT, duration } = ph;
  if (t < accelT) return { travelled: 0.5 * ACCEL * t * t, speed: ACCEL * t };
  const cruiseEnd = duration - accelT;
  const accelDist = 0.5 * ACCEL * accelT * accelT;
  if (t < cruiseEnd) return { travelled: accelDist + vmax * (t - accelT), speed: vmax };
  const tb = t - cruiseEnd;
  return {
    travelled: accelDist + vmax * (cruiseEnd - accelT) + vmax * tb - 0.5 * ACCEL * tb * tb,
    speed: Math.max(0, vmax - ACCEL * tb),
  };
}
