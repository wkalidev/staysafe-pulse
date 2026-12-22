import { ValidationCode } from './hints';
import type { VitalSample } from './pressure';

/** How long the SDK may run without any breathing reading before we fall back. */
export const BREATHING_FALLBACK_MS = 20_000;

/**
 * Validation states where the face is fine for pulse. Chest-not-visible only
 * blocks breathing, so it counts as fine here: that is the case we fall back for.
 */
const FACE_OK: ReadonlySet<number> = new Set([ValidationCode.kOk, ValidationCode.kChestNotVisible]);

export function faceIsFine(code: number | null): boolean {
  return code != null && FACE_OK.has(code);
}

/**
 * Decides when to switch to pulse-only measurement.
 *
 * Breathing needs the upper chest in view. People on a call often sit close to
 * the screen, so if the SDK has been running for `afterMs` without a single
 * breathing reading while the face itself is fine, measure the pulse alone.
 * Pure: time comes from the caller. Fires at most once until `reset()`.
 */
export class BreathingFallback {
  private runningAt: number | null = null;
  private breathingSeen = false;
  private lastCode: number | null = null;
  private fired = false;

  constructor(readonly afterMs: number = BREATHING_FALLBACK_MS) {}

  reset(): void {
    this.runningAt = null;
    this.breathingSeen = false;
    this.lastCode = null;
    this.fired = false;
  }

  /** The SDK reported it is processing frames. The clock starts at the first such report. */
  onRunning(t: number): void {
    this.runningAt ??= t;
  }

  onValidation(code: number): void {
    this.lastCode = code;
  }

  onSample(sample: Pick<VitalSample, 'breathing'>): void {
    if (sample.breathing) this.breathingSeen = true;
  }

  /** True exactly once, at the first check where the fallback applies. */
  shouldSwitch(t: number): boolean {
    if (this.fired || this.breathingSeen || this.runningAt == null) return false;
    if (t - this.runningAt < this.afterMs) return false;
    if (!faceIsFine(this.lastCode)) return false;
    this.fired = true;
    return true;
  }
}
