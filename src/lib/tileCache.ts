/**
 * Rules for the web map's own tile store (`components/CachedTileLayer.tsx`). Pure, so Vitest can
 * check them: what a tile is stored under, how long it stays, how many are kept.
 */

/** Tiles are reused for this long, then fetched again (map data changes slowly; regular routes stay stored). */
export const TILE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
/** Upper bound of stored tiles (10–30 KB each → roughly 100–300 MB). Oldest go first. */
export const TILE_CACHE_LIMIT = 10000;
export const TILE_CACHE_NAME = 'zuegig-tiles-v1';
/** Response header with the time the tile was stored. */
export const CACHED_AT_HEADER = 'x-zuegig-cached-at';

/** Store key: the tile URL without the API key, so a new key keeps the stored tiles. */
export function tileCacheKey(url: string): string {
  const parsed = new URL(url);
  for (const name of ['apiKey', 'key', 'api_key']) parsed.searchParams.delete(name);
  return parsed.toString();
}

export function isFresh(cachedAt: string | null, now: number, maxAge = TILE_MAX_AGE_MS): boolean {
  const time = cachedAt ? Number(cachedAt) : NaN;
  return Number.isFinite(time) && time <= now && now - time < maxAge;
}

/** How many of the oldest entries to remove so that `limit` remain. */
export function excessEntries(count: number, limit = TILE_CACHE_LIMIT): number {
  return Math.max(0, count - limit);
}
