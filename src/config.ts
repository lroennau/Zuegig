/**
 * App configuration. Values prefixed with EXPO_PUBLIC_ come from `.env.local`
 * (see `.env.example` and docs/SETUP-FIREBASE.md). Expo inlines them at build time,
 * so each one has to be read with its full name.
 */
export const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  databaseURL: process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.databaseURL && firebaseConfig.projectId,
);

/**
 * Map tiles. Browser: always (without an own server: openstreetmap.org, development only).
 * Apps: only with an own server (EXPO_PUBLIC_TILE_URL, Geoapify) – drawn over Apple/Google Maps
 * instead of their map; without it the apps show Apple Maps / Google Maps.
 */
export const APP_TILE_URL = process.env.EXPO_PUBLIC_TILE_URL || null;
export const TILE_URL = process.env.EXPO_PUBLIC_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const TILE_ATTRIBUTION =
  process.env.EXPO_PUBLIC_TILE_ATTRIBUTION ||
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende';

/**
 * Railway overlay (OpenRailwayMap, transparent tiles drawn over the base map). Free for small,
 * public, non-commercial apps; the credit must stay visible. See wiki.openstreetmap.org/wiki/OpenRailwayMap/API.
 */
export const RAILWAY_TILE_URL = 'https://tiles.openrailwaymap.org/standard/{z}/{x}/{y}.png';
export const RAILWAY_ATTRIBUTION =
  'Gleise: <a href="https://www.openrailwaymap.org/">OpenRailwayMap</a> (CC-BY-SA 2.0), Daten &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende';

/** Tuning knobs – explained in docs/ARCHITEKTUR.md. */
export const TRIP = {
  /** How often my position is sent while riding. */
  publishIntervalMs: 5_000,
  /** Re-send the last position at least this often, even when standing still. */
  heartbeatMs: 30_000,
  /** Positions older than this don't count for the train map or the fellow riders. */
  positionMaxAgeMs: 5 * 60_000,
  /** A train appears on the map once this many riders form it – default of the setting (1 for the start phase). */
  minRidersToShow: 1,
  /** Choices for that setting ("Mindestens … Mitreisende"). */
  minRidersChoices: [1, 2, 3, 5] as const,
  /** At most this many trains can be followed at once. */
  maxWatched: 10,
  /**
   * Which devices form one train: within one train length along the track (a double ICE is
   * about 400 m), 50 m sideways GPS scatter, courses within 60 °, moving from 3 m/s (≈ 11 km/h).
   * Older fixes are carried forward along their course for up to a minute.
   */
  locate: { trainLengthM: 400, lateralM: 50, headingToleranceDeg: 60, movingSpeed: 3, maxExtrapolateMs: 60_000 },
  /** Status reports count for this long. */
  reportMaxAgeMs: 45 * 60_000,
  /** Reports older than this may be deleted by any client (keeps the database small). */
  reportDeleteAfterMs: 24 * 60 * 60_000,
  /** One report per category and coach per device within this time. */
  reportCooldownMs: 5 * 60_000,
  /** Standstill: slower than 1 m/s (3.6 km/h), within 60 m, for 60 s. */
  standstill: { maxSpeed: 1, maxDriftM: 60, minDurationMs: 60_000 },
  /** The ride in progress is saved on the device this often (survives an app crash). */
  snapshotIntervalMs: 30_000,
};

/** Map centre when no own position is available (Germany). */
export const DEFAULT_CENTER = { lat: 51.1657, lon: 10.4515 };
