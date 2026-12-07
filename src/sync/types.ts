import type { Fix, ReportInput, RiderPosition, StatusReport } from '../types';

export type TransportStatus = 'connecting' | 'online' | 'offline' | 'error';

export type TransportHandlers = {
  /** All fresh positions of all trains (including my own) whenever something changes. */
  onPositions: (positions: RiderPosition[]) => void;
  onStatus: (status: TransportStatus, message?: string) => void;
};

/**
 * How positions and status reports travel. Two implementations: FirebaseTransport (live)
 * and DemoTransport (simulated trains and reports, no backend).
 * The travel diary never goes through a transport: it stays on the device (state/diary).
 */
export interface TrainTransport {
  readonly kind: 'firebase' | 'demo';
  /** Connects and resolves with this device's anonymous id. */
  connect(handlers: TransportHandlers): Promise<string>;
  /** Sets the train I ride on (null = none). My position is removed from the old train. */
  setTrain(train: string | null): Promise<void>;
  /** Shares my latest position for the current train. */
  publishFix(fix: Fix): void;
  /** Follows the status reports of one train. Returns the unsubscribe function. */
  watchReports(train: string, onReports: (reports: StatusReport[]) => void): () => void;
  /** Sends a status report for a train. */
  sendReport(train: string, report: ReportInput): Promise<void>;
  /** Current time in the transport's clock (server time for Firebase). */
  now(): number;
  /** Disconnects and removes my position. */
  disconnect(): Promise<void>;
}
