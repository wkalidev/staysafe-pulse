import type { VitalSample } from './pressure';

/**
 * Synthetic pulse and breathing for `--simulate` mode.
 *
 * Deterministic for a given seed so UI work and tests are repeatable. It goes
 * through the exact same code path as real SDK samples, it is never used for
 * the demo or the submission, and the UI always shows a "SIMULATED DATA" badge.
 */

export interface SimulatorOptions {
  seed?: number;
  calmPulse?: number;
  calmBreathing?: number;
  /** Share of samples that come back low-confidence, 0..1. */
  lowConfidenceRate?: number;
}

export interface Simulator {
  sample(tMs: number): VitalSample;
  /** Start a pressure moment at `tMs`: the pulse climbs, holds, then settles. */
  triggerSpike(tMs: number): void;
  /** True while a spike is still having an effect. */
  spiking(tMs: number): boolean;
}

/** Small, fast, seedable PRNG (mulberry32). */
export function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const RISE_MS = 6_000;
const HOLD_MS = 28_000;
const SETTLE_MS = 45_000;

/** Spike envelope from 0 to 1. Exported for tests. */
export function spikeEnvelope(elapsedMs: number): number {
  if (elapsedMs < 0) return 0;
  if (elapsedMs < RISE_MS) return elapsedMs / RISE_MS;
  if (elapsedMs < RISE_MS + HOLD_MS) return 1;
  const settle = elapsedMs - RISE_MS - HOLD_MS;
  return settle >= SETTLE_MS * 2 ? 0 : Math.exp((-3 * settle) / SETTLE_MS);
}

export function createSimulator(opts: SimulatorOptions = {}): Simulator {
  const rand = prng(opts.seed ?? 42);
  const calmPulse = opts.calmPulse ?? 72;
  const calmBreathing = opts.calmBreathing ?? 14;
  const lowRate = opts.lowConfidenceRate ?? 0.05;
  let spikeAt: number | null = null;

  const noise = (amp: number) => (rand() * 2 - 1) * amp;

  return {
    triggerSpike(tMs) {
      spikeAt = tMs;
    },
    spiking(tMs) {
      return spikeAt != null && spikeEnvelope(tMs - spikeAt) > 0.02;
    },
    sample(tMs) {
      const env = spikeAt == null ? 0 : spikeEnvelope(tMs - spikeAt);
      const drift = Math.sin(tMs / 23_000) * 1.8;
      const pulse = calmPulse + drift + env * 26 + noise(1.6);
      const breathing = calmBreathing + Math.sin(tMs / 31_000) * 0.6 + env * 6.5 + noise(0.4);
      const low = rand() < lowRate;
      const pulseConf = low ? 15 + rand() * 20 : 62 + rand() * 30;
      const breathConf = low ? 20 + rand() * 20 : 60 + rand() * 30;
      const hrv = Math.max(8, 46 - env * 22 + noise(3));
      return {
        t: tMs,
        pulse: { value: round1(pulse), confidence: round1(pulseConf), stable: pulseConf >= 40 },
        breathing: { value: round1(breathing), confidence: round1(breathConf), stable: breathConf >= 45 },
        hrv: round1(hrv),
      };
    },
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
