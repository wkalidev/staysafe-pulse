import { describe, expect, it } from 'vitest';
import { downscaleFrame, isPixelFree, PixelFormat, testPattern, withoutPixels } from '../src/core/preview';

describe('privacy preview', () => {
  it('keeps the frame size and drops every pixel', () => {
    const src = new Uint8Array(64 * 36 * 4).fill(200);
    const thumb = downscaleFrame(src, 64, 36, 64 * 4, PixelFormat.kRGBA, 32);
    expect(thumb).not.toBeNull();
    expect(isPixelFree(thumb!)).toBe(false);
    const hidden = withoutPixels(thumb!);
    expect(hidden.width).toBe(thumb!.width);
    expect(hidden.height).toBe(thumb!.height);
    expect(hidden.data.length).toBe(0);
    expect(isPixelFree(hidden)).toBe(true);
  });

  it('the simulator test pattern is a full frame that the privacy preview empties', () => {
    const t = testPattern(224, 126, 1000);
    expect(t.data.length).toBe(224 * 126 * 4);
    expect(isPixelFree(withoutPixels(t))).toBe(true);
  });
});
