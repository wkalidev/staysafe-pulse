import { describe, expect, it } from 'vitest';
import { extractSample } from '../src/core/metrics';
import { PixelFormat, downscaleFrame } from '../src/core/preview';

describe('extractSample', () => {
  it('reads the latest pulse, breathing rate and HRV', () => {
    const s = extractSample(
      {
        cardio: {
          pulseRate: [
            { value: 70, confidence: 80, stable: true },
            { value: 74, confidence: 65, stable: true },
          ],
          hrv: [{ rmssd: 41.5, stable: true }],
        },
        breathing: { rate: [{ value: 13.5, confidence: 30, stable: false }] },
      },
      1234,
    );
    expect(s).toEqual({
      t: 1234,
      pulse: { value: 74, confidence: 65, stable: true },
      breathing: { value: 13.5, confidence: 30, stable: false },
      hrv: 41.5,
    });
  });

  it('handles cardio-only and empty payloads', () => {
    expect(extractSample({ cardio: { pulseRate: [{ value: 80 }] } }, 1)?.breathing).toBeNull();
    expect(extractSample({}, 1)).toBeNull();
    expect(extractSample({ breathing: { rate: [] } }, 1)).toBeNull();
    expect(extractSample(null, 1)).toBeNull();
  });

  it('ignores entries without a numeric value', () => {
    expect(extractSample({ cardio: { pulseRate: [{ value: null }] } }, 1)).toBeNull();
  });
});

describe('downscaleFrame', () => {
  it('converts BGR to mirrored RGBA', () => {
    // 2x1 image: left pixel blue, right pixel red (BGR order).
    const src = new Uint8Array([255, 0, 0, 0, 0, 255]);
    const t = downscaleFrame(src, 2, 1, 6, PixelFormat.kBGR, 2);
    expect(t).not.toBeNull();
    // Mirrored: first output pixel is the red one.
    expect(Array.from(t!.data)).toEqual([255, 0, 0, 255, 0, 0, 255, 255]);
  });

  it('keeps the aspect ratio when shrinking', () => {
    const src = new Uint8Array(1280 * 720 * 4);
    const t = downscaleFrame(src, 1280, 720, 1280 * 4, PixelFormat.kRGBA, 160);
    expect(t?.width).toBe(160);
    expect(t?.height).toBe(90);
  });

  it('rejects unsupported formats and short buffers', () => {
    expect(downscaleFrame(new Uint8Array(16), 2, 2, 8, 4, 2)).toBeNull();
    expect(downscaleFrame(new Uint8Array(3), 4, 4, 16, PixelFormat.kRGBA, 2)).toBeNull();
  });
});

describe('extractSample with the real protobuf decoder', () => {
  it('reads a Metrics message encoded and decoded by the SDK messages module (pure JS, no native SDK)', async () => {
    const { Metrics, decodeMetrics } = await import('@smartspectra/node-sdk/messages');
    const buf = Metrics.encode(
      Metrics.create({
        cardio: {
          pulseRate: [{ value: 88, confidence: 72, stable: true, timestamp: 1 }],
          hrv: [{ rmssd: 33, stable: true }],
        },
        breathing: { rate: [{ value: 17, confidence: 50, stable: true }] },
      }),
    ).finish();
    const sample = extractSample(decodeMetrics(buf), 5);
    expect(sample?.pulse).toEqual({ value: 88, confidence: 72, stable: true });
    expect(sample?.breathing?.value).toBe(17);
    expect(sample?.hrv).toBe(33);
  });
});
