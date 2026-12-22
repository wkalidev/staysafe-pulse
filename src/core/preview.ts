/**
 * Downscale a camera frame to a small, mirrored RGBA thumbnail for the
 * on-screen self-view. Pure function: no DOM, no SDK.
 *
 * Pixel format numbers mirror SmartSpectra `PixelFormat`.
 */
export const PixelFormat = { kRGB: 0, kBGR: 1, kRGBA: 2, kBGRA: 3 } as const;

export interface Thumbnail {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

const LAYOUT: Record<number, { bpp: number; r: number; g: number; b: number }> = {
  [PixelFormat.kRGB]: { bpp: 3, r: 0, g: 1, b: 2 },
  [PixelFormat.kBGR]: { bpp: 3, r: 2, g: 1, b: 0 },
  [PixelFormat.kRGBA]: { bpp: 4, r: 0, g: 1, b: 2 },
  [PixelFormat.kBGRA]: { bpp: 4, r: 2, g: 1, b: 0 },
};

export function downscaleFrame(
  src: Uint8Array,
  width: number,
  height: number,
  stride: number,
  pixelFormat: number,
  targetWidth: number,
): Thumbnail | null {
  const layout = LAYOUT[pixelFormat];
  if (!layout || width <= 0 || height <= 0 || targetWidth <= 0) return null;
  const outW = Math.min(targetWidth, width);
  const outH = Math.max(1, Math.round((height * outW) / width));
  const rowBytes = stride > 0 ? stride : width * layout.bpp;
  if (src.length < rowBytes * (height - 1) + width * layout.bpp) return null;
  const out = new Uint8ClampedArray(outW * outH * 4);
  for (let y = 0; y < outH; y++) {
    const sy = Math.min(height - 1, Math.floor((y * height) / outH));
    const row = sy * rowBytes;
    for (let x = 0; x < outW; x++) {
      // Mirror horizontally so the self-view feels like a mirror.
      const sx = Math.min(width - 1, Math.floor(((outW - 1 - x) * width) / outW));
      const i = row + sx * layout.bpp;
      const o = (y * outW + x) * 4;
      out[o] = src[i + layout.r] ?? 0;
      out[o + 1] = src[i + layout.g] ?? 0;
      out[o + 2] = src[i + layout.b] ?? 0;
      out[o + 3] = 255;
    }
  }
  return { width: outW, height: outH, data: out };
}
