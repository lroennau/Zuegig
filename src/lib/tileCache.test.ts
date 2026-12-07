import { describe, expect, it } from 'vitest';
import { excessEntries, isFresh, tileCacheKey, TILE_MAX_AGE_MS } from './tileCache';

describe('tile cache rules', () => {
  it('stores tiles without the API key', () => {
    expect(tileCacheKey('https://api-eu.geoapify.com/v1/tile/osm-carto/14/8802/5373.png?apiKey=SECRET')).toBe(
      'https://api-eu.geoapify.com/v1/tile/osm-carto/14/8802/5373.png',
    );
    expect(tileCacheKey('https://t.example/1/2/3.png?apiKey=SECRET&lang=de')).toBe(
      'https://t.example/1/2/3.png?lang=de',
    );
    expect(tileCacheKey('https://t.example/1/2/3.png?lang=de&key=SECRET')).toBe('https://t.example/1/2/3.png?lang=de');
    expect(tileCacheKey('https://tile.openstreetmap.org/1/2/3.png')).toBe('https://tile.openstreetmap.org/1/2/3.png');
  });

  it('reuses tiles for 30 days', () => {
    const now = 1_000_000_000_000;
    expect(isFresh(String(now - 1000), now)).toBe(true);
    expect(isFresh(String(now - TILE_MAX_AGE_MS), now)).toBe(false);
    expect(isFresh(null, now)).toBe(false);
    expect(isFresh('kaputt', now)).toBe(false);
    expect(isFresh(String(now + 60_000), now)).toBe(false); // clock jumped back
  });

  it('trims the oldest entries above the limit', () => {
    expect(excessEntries(10, 20)).toBe(0);
    expect(excessEntries(25, 20)).toBe(5);
  });
});
