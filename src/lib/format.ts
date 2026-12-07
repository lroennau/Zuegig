/** 7.5 m/s → "27" (km/h, rounded); null → "–". */
export function formatSpeed(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms)) return '–';
  return String(Math.round(ms * 3.6));
}

/** Distances: "35 m", "240 m", "1,2 km", "12 km". */
export function formatDistance(m: number): string {
  if (!Number.isFinite(m)) return '–';
  if (m < 100) return `${Math.round(m / 5) * 5} m`;
  if (m < 1000) return `${Math.round(m / 10) * 10} m`;
  if (m < 10_000) return `${(m / 1000).toFixed(1).replace('.', ',')} km`;
  return `${Math.round(m / 1000)} km`;
}

/** Age of the last update: "vor 45 s", "vor 3 min". */
export function formatAge(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `vor ${s} s`;
  const min = Math.round(s / 60);
  if (min < 60) return `vor ${min} min`;
  return `vor ${Math.round(min / 60)} h`;
}

/** Duration of a ride: "45 min", "2 h 05 min". */
export function formatDuration(ms: number): string {
  const min = Math.max(0, Math.floor(ms / 60_000));
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;
}

/** Wall clock time "14:05" (local time of the device). */
export function formatClock(t: number): string {
  const d = new Date(t);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const WEEKDAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

/** Date for the diary: "Mo, 7.12.2026". */
export function formatDate(t: number): string {
  const d = new Date(t);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
}

/** m/s → "123 km/h", null → "–". */
export function formatKmh(ms: number | null): string {
  return ms == null ? '–' : `${formatSpeed(ms)} km/h`;
}
