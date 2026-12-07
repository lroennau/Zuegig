export type LatLon = { lat: number; lon: number };

/** One position report. */
export type Fix = LatLon & {
  /** Time of the fix in epoch ms (server time for remote reports where available). */
  t: number;
  /** Speed over ground in m/s, null if unknown. */
  speed: number | null;
  /** Course over ground in degrees (0 = north), null if unknown. */
  heading: number | null;
  /** Horizontal accuracy in metres, null if unknown. */
  accuracy: number | null;
};

/** The position one device shares for the train it rides on (as delivered by a transport). */
export type RiderPosition = {
  /** Anonymous device id (Firebase uid). */
  id: string;
  /** Normalised train key, e.g. "ICE123" (see lib/trainNumber.ts). */
  train: string;
  fix: Fix;
};

export const REPORT_CATEGORIES = ['voll', 'bistro', 'wc', 'verspaetung', 'klima', 'sonstiges'] as const;
export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

/** A single status report as stored in the backend. */
export type StatusReport = {
  id: string;
  train: string;
  category: ReportCategory;
  /** Coach number, e.g. "7" (only for some categories). */
  coach: string | null;
  /** Short free text. */
  note: string | null;
  /** Epoch ms (server time). */
  t: number;
  /** Device id of the author. */
  by: string;
};

/** What the app sends when the rider reports something. */
export type ReportInput = Pick<StatusReport, 'category' | 'coach' | 'note'>;
