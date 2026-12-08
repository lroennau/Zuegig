import type { LatLon, ReportCategory } from '../types';

/** A stop along a demo line: index into `path` and dwell time in seconds. */
export type DemoStop = { at: number; dwellS: number; name: string };

export type DemoLine = {
  /** Train key, e.g. "ICE1001". */
  train: string;
  /** Simplified course of the line (main stations and a few points in between). */
  path: LatLon[];
  stops: DemoStop[];
  /** Top speed in m/s. */
  vmax: number;
  /** Simulated devices on board. */
  riders: number;
  /** Where the train is when the demo starts, as a fraction of its whole cycle. */
  phase: number;
};

const p = (lat: number, lon: number): LatLon => ({ lat, lon });

/** The train I ride on in the demo. */
export const DEMO_TRAIN = 'ICE1001';

/**
 * Fictional trains on real corridors. The courses are rough (a few points per section),
 * enough to move markers across the map – no timetable or infrastructure data.
 */
export const DEMO_LINES: DemoLine[] = [
  {
    train: DEMO_TRAIN,
    path: [
      p(52.5251, 13.3694), // Berlin Hbf
      p(52.3934, 13.2249),
      p(52.1298, 12.9359),
      p(51.8663, 12.6469), // Lutherstadt Wittenberg
      p(51.6, 12.48),
      p(51.3455, 12.3821), // Leipzig Hbf
      p(51.25, 12.05),
      p(51.17, 11.62),
      p(50.973, 11.0384), // Erfurt Hbf
      p(50.62, 10.95),
      p(50.33, 10.98),
      p(49.9002, 10.8994), // Bamberg
      p(49.4458, 11.0825), // Nürnberg Hbf
      p(49.1194, 11.2012),
      p(48.7445, 11.4371), // Ingolstadt Hbf
      p(48.42, 11.5),
      p(48.1402, 11.5586), // München Hbf
    ],
    stops: [
      { at: 0, dwellS: 240, name: 'Berlin Hbf' },
      { at: 2, dwellS: 150, name: 'Signalhalt bei Treuenbrietzen' },
      { at: 5, dwellS: 120, name: 'Leipzig Hbf' },
      { at: 8, dwellS: 120, name: 'Erfurt Hbf' },
      { at: 12, dwellS: 120, name: 'Nürnberg Hbf' },
      { at: 16, dwellS: 300, name: 'München Hbf' },
    ],
    vmax: 72, // ≈ 260 km/h
    riders: 6,
    phase: 0.0464, // ≈ 4 min before the signal stop (see demo.test.ts)
  },
  {
    train: 'ICE578',
    path: [
      p(53.553, 10.0067), // Hamburg Hbf
      p(53.33, 9.75),
      p(53.0835, 8.8136), // Bremen Hbf
      p(52.65, 8.2),
      p(52.2729, 8.0617), // Osnabrück Hbf
      p(51.9563, 7.6352), // Münster Hbf
      p(51.5176, 7.4593), // Dortmund Hbf
      p(51.4296, 6.775), // Duisburg Hbf
      p(51.2199, 6.7943), // Düsseldorf Hbf
      p(50.9432, 6.9586), // Köln Hbf
    ],
    stops: [
      { at: 0, dwellS: 240, name: 'Hamburg Hbf' },
      { at: 2, dwellS: 90, name: 'Bremen Hbf' },
      { at: 4, dwellS: 90, name: 'Osnabrück Hbf' },
      { at: 6, dwellS: 90, name: 'Dortmund Hbf' },
      { at: 8, dwellS: 90, name: 'Düsseldorf Hbf' },
      { at: 9, dwellS: 300, name: 'Köln Hbf' },
    ],
    vmax: 55,
    riders: 4,
    phase: 0.4,
  },
  {
    train: 'IC2013',
    path: [
      p(50.1071, 8.6638), // Frankfurt Hbf
      p(49.8724, 8.6297), // Darmstadt
      p(49.4794, 8.4689), // Mannheim Hbf
      p(49.4035, 8.6758), // Heidelberg Hbf
      p(49.1, 8.95),
      p(48.7841, 9.1817), // Stuttgart Hbf
    ],
    stops: [
      { at: 0, dwellS: 180, name: 'Frankfurt Hbf' },
      { at: 2, dwellS: 120, name: 'Mannheim Hbf' },
      { at: 3, dwellS: 90, name: 'Heidelberg Hbf' },
      { at: 5, dwellS: 300, name: 'Stuttgart Hbf' },
    ],
    vmax: 44,
    riders: 3,
    phase: 0.7,
  },
  {
    train: 'RE1',
    path: [
      p(52.3906, 13.0645), // Potsdam Hbf
      p(52.5251, 13.3694), // Berlin Hbf
      p(52.5104, 13.4344), // Ostbahnhof
      p(52.45, 13.75),
      p(52.36, 14.06), // Fürstenwalde
      p(52.3366, 14.5462), // Frankfurt (Oder)
    ],
    stops: [
      { at: 0, dwellS: 120, name: 'Potsdam Hbf' },
      { at: 1, dwellS: 90, name: 'Berlin Hbf' },
      { at: 2, dwellS: 90, name: 'Berlin Ostbahnhof' },
      { at: 4, dwellS: 90, name: 'Fürstenwalde' },
      { at: 5, dwellS: 240, name: 'Frankfurt (Oder)' },
    ],
    vmax: 44,
    riders: 2,
    phase: 0.2,
  },
  {
    train: 'ICE73',
    path: [
      p(52.5251, 13.3694), // Berlin Hbf
      p(52.75, 12.6),
      p(53.0, 11.8), // Wittenberge
      p(53.35, 10.75),
      p(53.553, 10.0067), // Hamburg Hbf
    ],
    stops: [
      { at: 0, dwellS: 180, name: 'Berlin Hbf' },
      { at: 4, dwellS: 240, name: 'Hamburg Hbf' },
    ],
    vmax: 64,
    riders: 5,
    phase: 0.55,
  },
];

/**
 * Devices that report a train number but are not on that train (typo, app forgotten on): they
 * ride the same line somewhere else (`offsetS` seconds ahead in the timetable). The train locator
 * must leave them out – the followed-trains list shows them as "passen nicht dazu".
 */
export const DEMO_STRAYS: { train: string; offsetS: number }[] = [
  { train: 'ICE578', offsetS: 1_500 },
  { train: 'ICE73', offsetS: 2_400 },
];

export type DemoReportSeed = { category: ReportCategory; coach?: string; note?: string; ageMin: number };

/** Reports that are already there when the demo starts. */
export const DEMO_INITIAL_REPORTS: Record<string, DemoReportSeed[]> = {
  [DEMO_TRAIN]: [
    { category: 'voll', coach: '7', note: 'Stehplätze bis in den Gang', ageMin: 18 },
    { category: 'voll', coach: '7', ageMin: 11 },
    { category: 'bistro', note: 'Kaffeemaschine kaputt', ageMin: 25 },
    { category: 'wc', coach: '5', ageMin: 6 },
  ],
  ICE578: [
    { category: 'verspaetung', note: 'ca. 15 min wegen Weichenstörung', ageMin: 9 },
    { category: 'klima', coach: '3', note: 'Sehr warm im Wagen', ageMin: 21 },
  ],
  IC2013: [{ category: 'voll', coach: '10', ageMin: 14 }],
  ICE73: [
    { category: 'wc', coach: '2', ageMin: 30 },
    { category: 'sonstiges', note: 'WLAN fällt immer wieder aus', ageMin: 4 },
  ],
};

/** Pool for the reports that keep coming in during the demo. */
export const DEMO_REPORT_POOL: DemoReportSeed[] = [
  { category: 'voll', coach: '6', ageMin: 0 },
  { category: 'voll', coach: '7', note: 'Reservierungen doppelt vergeben', ageMin: 0 },
  { category: 'voll', coach: '12', ageMin: 0 },
  { category: 'bistro', note: 'Nur noch Getränke', ageMin: 0 },
  { category: 'bistro', ageMin: 0 },
  { category: 'wc', coach: '9', note: 'Kein Wasser', ageMin: 0 },
  { category: 'wc', coach: '5', ageMin: 0 },
  { category: 'verspaetung', note: 'Langsamfahrt wegen Bauarbeiten', ageMin: 0 },
  { category: 'verspaetung', note: 'Warten auf Anschlusszug', ageMin: 0 },
  { category: 'klima', coach: '8', ageMin: 0 },
  { category: 'sonstiges', note: 'Ruhebereich ist laut', ageMin: 0 },
  { category: 'sonstiges', note: 'Steckdosen in Wagen 4 ohne Strom', ageMin: 0 },
];
