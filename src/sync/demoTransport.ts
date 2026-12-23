import { fromLocal } from '../geo/geo';
import { cleanReportInput } from '../lib/reports';
import type { Fix, ReportInput, RiderPosition, StatusReport } from '../types';
import { DEMO_INITIAL_REPORTS, DEMO_LINES, DEMO_REPORT_POOL, DEMO_STRAYS, DEMO_TRAIN, type DemoReportSeed } from './demoData';
import { DemoTrainSim } from './demoSim';
import type { SentReport, TrainTransport, TransportHandlers } from './types';

export const DEMO_SELF_ID = 'demo-me';
/** New reports arrive every 20–40 s. */
const REPORT_MIN_MS = 20_000;
const REPORT_MAX_MS = 40_000;
/** Share of new reports that concern my own train. */
const OWN_TRAIN_SHARE = 0.5;

type Rider = { id: string; train: string; along: number; side: number; joinedAt: number; leavesAt: number; offsetS?: number };

/**
 * Simulated trains, devices on board and status reports – no backend needed.
 *
 * - Five trains on real corridors move along their lines (stops included).
 * - Each train has a few simulated devices; they come and go now and then. A few devices report
 *   a train they are not on (`DEMO_STRAYS`), so the train locator has something to filter out.
 * - Every train starts with some reports, and new ones keep coming in (half of them on my train).
 * - My own position comes from here too (`subscribeOwnFixes`): I ride on ICE 1001, which soon
 *   stops at a signal – enough to try the standstill detector, the diary and the alarm.
 */
export class DemoTransport implements TrainTransport {
  readonly kind = 'demo' as const;
  private readonly sims = new Map(DEMO_LINES.map((line) => [line.train, new DemoTrainSim(line)]));
  private readonly startedAt = Date.now();
  private riders: Rider[] = [];
  private reports: StatusReport[] = [];
  private reportListeners = new Map<string, Set<(reports: StatusReport[]) => void>>();
  private ownListeners = new Set<(fix: Fix) => void>();
  private handlers: TransportHandlers | null = null;
  private train: string | null = null;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private interval: ReturnType<typeof setInterval> | null = null;
  private seq = 0;
  private random: () => number;

  constructor(seed = 7) {
    this.random = mulberry32(seed);
    const now = this.startedAt;
    for (const line of DEMO_LINES) {
      const count = line.train === DEMO_TRAIN ? line.riders - 1 : line.riders; // I am one of them
      for (let i = 0; i < count; i++) this.riders.push(this.newRider(line.train, now, true));
      for (const seed of DEMO_INITIAL_REPORTS[line.train] ?? []) this.reports.push(this.reportFrom(line.train, seed, now));
    }
    for (const stray of DEMO_STRAYS) {
      this.riders.push({ id: `demo-stray-${++this.seq}`, train: stray.train, along: 0, side: 0, joinedAt: now, leavesAt: Infinity, offsetS: stray.offsetS });
    }
  }

  async connect(handlers: TransportHandlers): Promise<string> {
    this.handlers = handlers;
    handlers.onStatus('online');
    this.tick();
    this.interval = setInterval(() => this.tick(), 1000);
    this.scheduleReport();
    return DEMO_SELF_ID;
  }

  async setTrain(train: string | null): Promise<void> {
    this.train = train;
  }

  /** In the demo my position is simulated as well. */
  subscribeOwnFixes(listener: (fix: Fix) => void): () => void {
    this.ownListeners.add(listener);
    return () => this.ownListeners.delete(listener);
  }

  publishFix(): void {
    // Nothing to do – my simulated position is already part of every tick.
  }

  watchReports(train: string, onReports: (reports: StatusReport[]) => void): () => void {
    let set = this.reportListeners.get(train);
    if (!set) this.reportListeners.set(train, (set = new Set()));
    set.add(onReports);
    onReports(this.reports.filter((r) => r.train === train));
    return () => set!.delete(onReports);
  }

  sendReport(train: string, input: ReportInput): SentReport {
    const report: StatusReport = { id: `demo-r${++this.seq}`, train, ...cleanReportInput(input), t: this.now(), by: DEMO_SELF_ID };
    this.addReport(report);
    return { report, done: Promise.resolve() };
  }

  async deleteReport({ id, train }: Pick<StatusReport, 'id' | 'train'>): Promise<void> {
    this.reports = this.reports.filter((r) => r.id !== id || r.by !== DEMO_SELF_ID);
    this.notifyReports(train);
  }

  now(): number {
    return Date.now();
  }

  async disconnect(): Promise<void> {
    if (this.interval) clearInterval(this.interval);
    this.interval = null;
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.handlers = null;
    this.ownListeners.clear();
    this.reportListeners.clear();
  }

  /** Positions of all simulated devices at `now` (exported for tests). */
  positionsAt(now: number): { positions: RiderPosition[]; own: Fix } {
    const tS = (now - this.startedAt) / 1000;
    const states = new Map([...this.sims].map(([train, sim]) => [train, sim.at(tS)]));
    const positions: RiderPosition[] = [];
    for (const r of this.riders) {
      if (now < r.joinedAt || now >= r.leavesAt) continue;
      const s = r.offsetS ? this.sims.get(r.train)!.at(tS + r.offsetS) : states.get(r.train)!;
      // Seat along the train (in its direction of travel) plus a little sideways GPS scatter.
      const h = (s.heading * Math.PI) / 180;
      const pos = fromLocal(s.pos, r.along * Math.sin(h) + r.side * Math.cos(h), r.along * Math.cos(h) - r.side * Math.sin(h));
      positions.push({ id: r.id, train: r.train, fix: { ...pos, t: now, speed: s.speed, heading: s.heading, accuracy: 15 } });
    }
    const mine = states.get(DEMO_TRAIN)!;
    const own: Fix = { ...mine.pos, t: now, speed: mine.speed, heading: mine.heading, accuracy: 8 };
    if (this.train) positions.push({ id: DEMO_SELF_ID, train: this.train, fix: own });
    return { positions, own };
  }

  private tick(): void {
    const now = this.now();
    // Now and then a device leaves (end of its ride) and another one boards.
    this.riders = this.riders.map((r) => (now >= r.leavesAt ? this.newRider(r.train, now, false) : r));
    const { positions, own } = this.positionsAt(now);
    this.handlers?.onPositions(positions);
    this.ownListeners.forEach((listener) => listener(own));
  }

  private scheduleReport(): void {
    const delay = REPORT_MIN_MS + this.random() * (REPORT_MAX_MS - REPORT_MIN_MS);
    this.timers.push(
      setTimeout(() => {
        const trains = DEMO_LINES.map((l) => l.train);
        const train =
          this.random() < OWN_TRAIN_SHARE ? DEMO_TRAIN : trains[Math.floor(this.random() * trains.length)];
        const seed = DEMO_REPORT_POOL[Math.floor(this.random() * DEMO_REPORT_POOL.length)];
        this.addReport(this.reportFrom(train, seed, this.now()));
        this.scheduleReport();
      }, delay),
    );
  }

  private addReport(report: StatusReport): void {
    this.reports.push(report);
    this.notifyReports(report.train);
  }

  private notifyReports(train: string): void {
    const list = this.reports.filter((r) => r.train === train);
    this.reportListeners.get(train)?.forEach((listener) => listener(list));
  }

  private reportFrom(train: string, seed: DemoReportSeed, now: number): StatusReport {
    return {
      id: `demo-r${++this.seq}`,
      train,
      category: seed.category,
      coach: seed.coach ?? null,
      note: seed.note ?? null,
      t: now - seed.ageMin * 60_000 - Math.floor(this.random() * 50_000),
      by: `demo-${Math.floor(this.random() * 1e9).toString(36)}`,
    };
  }

  private newRider(train: string, now: number, initial: boolean): Rider {
    // Devices sit somewhere in the train (up to ~200 m long) with a little GPS scatter.
    return {
      id: `demo-${train}-${++this.seq}`,
      train,
      along: (this.random() - 0.5) * 200,
      side: (this.random() - 0.5) * 30,
      joinedAt: initial ? now : now + Math.floor(this.random() * 60_000),
      leavesAt: now + (3 + this.random() * 12) * 60_000,
    };
  }
}

/** Small seeded random generator: the demo looks the same on every start. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
