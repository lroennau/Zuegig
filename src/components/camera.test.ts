import { describe, expect, it } from 'vitest';
import { tipPlacement } from './camera';

describe('tipPlacement', () => {
  it('puts the lower left corner of the marker on the coordinate', () => {
    const size = { width: 120, height: 40 };
    const { centerOffset, anchor } = tipPlacement(size);
    // Apple Maps: view centre + offset = coordinate; the corner is half a size left of and below the centre.
    expect(centerOffset.x - size.width / 2).toBe(0);
    expect(centerOffset.y + size.height / 2).toBe(0);
    // Google Maps: anchor fraction of the lower left corner.
    expect(anchor).toEqual({ x: 0, y: 1 });
  });

  it('does not move unmeasured markers', () => {
    expect(tipPlacement(null).centerOffset).toEqual({ x: 0, y: 0 });
    expect(tipPlacement({ width: 0, height: 0 }).centerOffset).toEqual({ x: 0, y: 0 });
  });
});
