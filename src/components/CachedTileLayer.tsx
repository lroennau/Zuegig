// Web only (Leaflet). Keeps map tiles in the browser's Cache Storage so that tiles seen once are
// not fetched – and paid for at the tile provider – again for a week, also after a reload.
import L from 'leaflet';
import { useEffect } from 'react';
import { useMap } from 'react-leaflet';
import { CACHED_AT_HEADER, excessEntries, isFresh, TILE_CACHE_NAME, tileCacheKey } from '../lib/tileCache';

let cachePromise: Promise<Cache | null> | null = null;
/** Turned off for this page load if the provider refuses CORS or Cache Storage fails. */
let cacheBroken = false;

function openCache(): Promise<Cache | null> {
  if (!cachePromise) {
    cachePromise =
      typeof caches === 'undefined'
        ? Promise.resolve(null)
        : caches
            .open(TILE_CACHE_NAME)
            .then(async (cache) => {
              // Once per page load: keep the store bounded, oldest entries first (insertion order).
              const keys = await cache.keys();
              await Promise.all(keys.slice(0, excessEntries(keys.length)).map((key) => cache.delete(key)));
              return cache;
            })
            .catch(() => null);
  }
  return cachePromise;
}

/** Fetches a tile, stores it and returns an object URL. TypeError = network or CORS refused. */
async function fetchAndStore(cache: Cache, key: string, url: string): Promise<string> {
  const response = await fetch(url, { mode: 'cors', credentials: 'omit' });
  if (!response.ok) throw new Error(`tile ${response.status}`);
  const blob = await response.blob();
  const headers = new Headers({
    'content-type': response.headers.get('content-type') ?? 'image/png',
  });
  headers.set(CACHED_AT_HEADER, String(Date.now()));
  cache.put(key, new Response(blob, { headers })).catch(() => {});
  return URL.createObjectURL(blob);
}

/**
 * The first fetched tile checks that the provider allows reading tiles (CORS). The others wait
 * for it – otherwise, without CORS, every tile would be requested twice (fetch, then image).
 */
let corsProbe: Promise<boolean> | null = null;

/** Image source for a tile: a stored copy, a freshly fetched and stored copy, or the plain URL. */
async function tileSource(url: string): Promise<string> {
  const cache = cacheBroken ? null : await openCache();
  if (!cache) return url;
  const key = tileCacheKey(url);
  try {
    const stored = await cache.match(key);
    if (stored && isFresh(stored.headers.get(CACHED_AT_HEADER), Date.now())) {
      return URL.createObjectURL(await stored.blob());
    }
  } catch {
    // unreadable entry: fetch again
  }
  const fetching = corsProbe ? null : fetchAndStore(cache, key, url);
  if (fetching)
    corsProbe = fetching.then(
      () => true,
      (error: unknown) => !(error instanceof TypeError),
    );
  if (!fetching && !(await corsProbe)) cacheBroken = true;
  if (cacheBroken) return url;
  try {
    return await (fetching ?? fetchAndStore(cache, key, url));
  } catch (error) {
    // CORS refused or network failure: plain image requests for the rest of this page load.
    if (error instanceof TypeError) cacheBroken = true;
    return url;
  }
}

type TileCallback = (error: Error | undefined, tile: HTMLElement) => void;
type TileLayerInternals = {
  _tileOnLoad: (done: TileCallback, tile: HTMLElement) => void;
  _tileOnError: (done: TileCallback, tile: HTMLElement, e: Error) => void;
};

const CachingTileLayer = L.TileLayer.extend({
  createTile(this: L.TileLayer & TileLayerInternals, coords: L.Coords, done: TileCallback) {
    const tile = document.createElement('img');
    tile.alt = '';
    tile.setAttribute('role', 'presentation');
    const release = () => {
      if (tile.src.startsWith('blob:')) URL.revokeObjectURL(tile.src);
    };
    tile.onload = () => {
      release();
      this._tileOnLoad(done, tile);
    };
    tile.onerror = (event) => {
      release();
      this._tileOnError(done, tile, event instanceof Error ? event : new Error('tile'));
    };
    void tileSource(this.getTileUrl(coords)).then((src) => {
      tile.src = src;
    });
    return tile;
  },
});

/** Drop-in for react-leaflet's TileLayer with the tile store described above. */
export function CachedTileLayer({ url, attribution, maxZoom }: { url: string; attribution: string; maxZoom: number }) {
  const map = useMap();
  useEffect(() => {
    const layer = new (CachingTileLayer as unknown as new (url: string, options: L.TileLayerOptions) => L.TileLayer)(
      url,
      {
        attribution,
        maxZoom,
        // Fewer tiles while zooming: load the new zoom level only once the animation has ended.
        updateWhenZooming: false,
      },
    );
    layer.addTo(map);
    return () => {
      layer.remove();
    };
  }, [map, url, attribution, maxZoom]);
  return null;
}
