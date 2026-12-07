import type { RawLocation } from './fixProcessor';
import type { ForegroundPermission, ForegroundWatchHandlers } from './foreground.types';

/**
 * Browsers ask when the watch starts. The Permissions API is not asked on purpose: Safari reports
 * wrong states there – home screen apps on iOS say "denied" although positions arrive, and
 * Safari can report the setting of "other websites" instead of this one. (expo-location relies on
 * it and gives up early.) So only a PERMISSION_DENIED error of the watch itself counts as refused.
 */
export async function requestForegroundPermission(): Promise<ForegroundPermission> {
  return 'granted';
}

const ERROR_TEXT: Record<number, string> = {
  2: 'Standort gerade nicht verfügbar',
  3: 'Standortbestimmung dauert zu lange',
};

const WATCH_OPTIONS: PositionOptions = { enableHighAccuracy: true, maximumAge: 0 };
/** A quick first position (network-based or cached) while the GPS warms up. */
const FIRST_OPTIONS: PositionOptions = { enableHighAccuracy: false, maximumAge: 60_000, timeout: 20_000 };
/** If the watch stays silent this long … */
const WATCH_GRACE_MS = 8000;
/** … ask for single positions at this pace instead (silent watches were seen in iOS home screen apps). */
const POLL_MS = 3000;
const POLL_OPTIONS: PositionOptions = { enableHighAccuracy: true, maximumAge: 0, timeout: 15_000 };

/** Follows the position while the page is visible; returns the function that stops it. */
export async function watchForeground({ onLocation, onError }: ForegroundWatchHandlers): Promise<() => void> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    onError('Dieser Browser kann keinen Standort bestimmen.', false);
    return () => {};
  }
  const geo = navigator.geolocation;
  let stopped = false;
  let watchDelivers = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const deliver = (position: GeolocationPosition) => {
    if (!stopped) onLocation(toRawLocation(position));
  };
  const report = (error: GeolocationPositionError) => {
    if (stopped) return;
    onError(ERROR_TEXT[error.code] ?? (error.message || 'Standortfehler'), error.code === error.PERMISSION_DENIED);
  };
  // Single requests only report a refusal; their timeouts are no news next to the watch.
  const reportRefusal = (error: GeolocationPositionError) => {
    if (error.code === error.PERMISSION_DENIED) report(error);
  };

  const id = geo.watchPosition(
    (position) => {
      watchDelivers = true;
      deliver(position);
    },
    report,
    WATCH_OPTIONS,
  );
  geo.getCurrentPosition(deliver, reportRefusal, FIRST_OPTIONS);

  const schedule = (delay: number) => {
    if (!stopped && !watchDelivers) timer = setTimeout(poll, delay);
  };
  const poll = () => {
    timer = null;
    if (stopped || watchDelivers) return;
    geo.getCurrentPosition(
      (position) => {
        deliver(position);
        schedule(POLL_MS);
      },
      (error) => {
        reportRefusal(error);
        schedule(POLL_MS);
      },
      POLL_OPTIONS,
    );
  };
  schedule(WATCH_GRACE_MS);

  return () => {
    stopped = true;
    geo.clearWatch(id);
    if (timer) clearTimeout(timer);
  };
}

function toRawLocation(position: GeolocationPosition): RawLocation {
  const { coords } = position;
  return {
    timestamp: position.timestamp,
    coords: {
      latitude: coords.latitude,
      longitude: coords.longitude,
      speed: coords.speed,
      heading: coords.heading,
      accuracy: coords.accuracy,
    },
  };
}
