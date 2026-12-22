/**
 * Pressure detection: pure, deterministic, no I/O.
 *
 * Works on a stream of vital-sign samples (pulse rate in bpm, breathing rate in
 * breaths/min) and answers one question: has the person's pulse or breathing
 * stayed clearly above their own calm baseline for long enough that we should
 * interrupt them?
 *
 * Time comes only from the samples (`t`, in ms), so the same input always gives
 * the same output. That keeps the logic easy to test and to replay.
 */

/** One reading as the SDK reports it: a value plus a quality signal. */
import { RollingMedian, median } from './smoothing';

export { median };

export interface Reading {
  value: number;
  /** Confidence in percent, 0 to 100 (SmartSpectra convention). */
  confidence?: number;
  /** The SDK's own reliability verdict. Wins over `confidence` when present. */
  stable?: boolean;
}

export interface VitalSample {
  /** Milliseconds, monotonic within a session. */
  t: number;
  pulse?: Reading | null;
  breathing?: Reading | null;
  /** HRV RMSSD in ms. Shown for context only, never used to alert. */
  hrv?: number | null;
}

export interface Baseline {
  /** Median calm pulse in bpm, or null when there were too few good samples. */
  pulse: number | null;
  /** Median calm breathing rate in breaths/min, or null. */
  breathing: number | null;
  pulseCount: number;
  breathingCount: number;
}

export interface PressureConfig {
  /** How far above baseline the pulse must stay, in bpm. User setting, 10 to 25. */
  pulseDeltaBpm: number;
  /** How far above baseline the breathing rate must stay, as a ratio (0.3 = +30%). */
  breathingRiseRatio: number;
  /** How long the rise must last before we alert, in ms. */
  holdMs: number;
  /** Quiet time after an alert, in ms. */
  cooldownMs: number;
  /** Pulse must fall this many bpm below the trigger level to count as "back down". */
  hysteresisBpm: number;
  /** Same idea for breathing, as a ratio of baseline. */
  breathingHysteresisRatio: number;
  /** A gap longer than this between good samples restarts the hold timer. */
  maxGapMs: number;
  /** Number of ticked red flags that makes the alert more sensitive. */
  flagsForBoost: number;
  /** How much lower the pulse threshold gets once enough flags are ticked. */
  flagBoostBpm: number;
  /** Never let the effective pulse threshold drop below this, in bpm. */
  minPulseDeltaBpm: number;
  /** Confidence floor for pulse samples when `stable` is missing. */
  minPulseConfidence: number;
  /** Confidence floor for breathing samples when `stable` is missing. */
  minBreathingConfidence: number;
  /** Minimum stable pulse readings needed to trust the pulse baseline. */
  minBaselineSamples: number;
  /** Minimum stable breathing readings for the breathing baseline. Breathing comes much more rarely. */
  minBreathingBaselineSamples: number;
  /**
   * Calibration ignores readings from the first this-many ms after the first
   * steady pulse reading: on a real webcam those warm-up readings run high.
   */
  baselineWarmupMs: number;
  /** Alerts and the displayed pulse use the median of this many recent stable readings. */
  pulseSmoothingWindow: number;
}

export const PULSE_DELTA_MIN = 10;
export const PULSE_DELTA_MAX = 25;

export const DEFAULT_CONFIG: Readonly<PressureConfig> = Object.freeze({
  pulseDeltaBpm: 15,
  breathingRiseRatio: 0.3,
  holdMs: 10_000,
  cooldownMs: 60_000,
  hysteresisBpm: 3,
  breathingHysteresisRatio: 0.1,
  maxGapMs: 3_000,
  flagsForBoost: 2,
  flagBoostBpm: 5,
  minPulseDeltaBpm: 5,
  // SmartSpectra marks pulse "stable" at confidence >= 40 and breathing at >= 45.
  minPulseConfidence: 40,
  minBreathingConfidence: 45,
  minBaselineSamples: 5,
  minBreathingBaselineSamples: 2,
  baselineWarmupMs: 5_000,
  pulseSmoothingWindow: 5,
});

export function clampPulseDelta(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_CONFIG.pulseDeltaBpm;
  return Math.min(PULSE_DELTA_MAX, Math.max(PULSE_DELTA_MIN, Math.round(value)));
}

/** True when a reading is a real number we can trust. */
export function isReliable(reading: Reading | null | undefined, minConfidence: number): reading is Reading {
  if (!reading) return false;
  if (!Number.isFinite(reading.value) || reading.value <= 0) return false;
  if (typeof reading.stable === 'boolean') return reading.stable;
  return (reading.confidence ?? 0) >= minConfidence;
}


/** Calm baseline = median of the good samples collected during calibration. */
export function computeBaseline(
  samples: readonly VitalSample[],
  config: Pick<
    PressureConfig,
    | 'minPulseConfidence'
    | 'minBreathingConfidence'
    | 'minBaselineSamples'
    | 'minBreathingBaselineSamples'
    | 'baselineWarmupMs'
  > = DEFAULT_CONFIG,
): Baseline {
  const pulses: number[] = [];
  const breaths: number[] = [];
  const firstSteady = samples.find((s) => isReliable(s.pulse, config.minPulseConfidence))?.t;
  const warmupEnd = firstSteady == null ? Number.NEGATIVE_INFINITY : firstSteady + config.baselineWarmupMs;
  for (const s of samples) {
    if (s.t < warmupEnd) continue;
    if (isReliable(s.pulse, config.minPulseConfidence)) pulses.push(s.pulse.value);
    if (isReliable(s.breathing, config.minBreathingConfidence)) breaths.push(s.breathing.value);
  }
  return {
    pulse: pulses.length >= config.minBaselineSamples ? median(pulses) : null,
    breathing: breaths.length >= config.minBreathingBaselineSamples ? median(breaths) : null,
    pulseCount: pulses.length,
    breathingCount: breaths.length,
  };
}

export interface Thresholds {
  /** Effective bpm delta after flag weighting. */
  pulseDelta: number;
  pulseOn: number | null;
  pulseOff: number | null;
  breathingOn: number | null;
  breathingOff: number | null;
  boosted: boolean;
}

export function effectiveThresholds(baseline: Baseline, config: PressureConfig, flagCount: number): Thresholds {
  const boosted = flagCount >= config.flagsForBoost;
  const delta = Math.max(
    config.minPulseDeltaBpm,
    clampPulseDelta(config.pulseDeltaBpm) - (boosted ? config.flagBoostBpm : 0),
  );
  const pulseOn = baseline.pulse == null ? null : baseline.pulse + delta;
  const breathingOn = baseline.breathing == null ? null : baseline.breathing * (1 + config.breathingRiseRatio);
  return {
    pulseDelta: delta,
    pulseOn,
    pulseOff: pulseOn == null ? null : pulseOn - config.hysteresisBpm,
    breathingOn,
    breathingOff:
      baseline.breathing == null
        ? null
        : baseline.breathing * (1 + config.breathingRiseRatio - config.breathingHysteresisRatio),
    boosted,
  };
}

/** Tracks one signal (pulse or breathing) with hysteresis and a gap guard. */
class ChannelTracker {
  elevated = false;
  since: number | null = null;
  private lastGoodT: number | null = null;

  constructor(private readonly maxGapMs: number) {}

  /** Feed a good value. Returns how long the rise has lasted, in ms (0 when not elevated). */
  feed(t: number, value: number, on: number, off: number): number {
    if (this.lastGoodT != null && t - this.lastGoodT > this.maxGapMs) this.reset();
    this.lastGoodT = t;
    if (!this.elevated) {
      if (value >= on) {
        this.elevated = true;
        this.since = t;
      }
    } else if (value < off) {
      this.reset();
    }
    return this.elevated && this.since != null ? t - this.since : 0;
  }

  /** Time elevated as of `t`, without feeding a value. */
  heldAt(t: number): number {
    if (!this.elevated || this.since == null) return 0;
    if (this.lastGoodT != null && t - this.lastGoodT > this.maxGapMs) return 0;
    return t - this.since;
  }

  reset(): void {
    this.elevated = false;
    this.since = null;
  }
}

export type AlertReason = 'pulse' | 'breathing' | 'both';

export interface PressureUpdate {
  alert: boolean;
  reason: AlertReason | null;
  pulseElevated: boolean;
  breathingElevated: boolean;
  pulseHeldMs: number;
  breathingHeldMs: number;
  cooldownRemainingMs: number;
  thresholds: Thresholds;
  /** Smoothed pulse (rolling median of recent stable readings), or null before the first one. */
  pulse: number | null;
  /** True when this sample brought a new stable pulse reading. */
  pulseFresh: boolean;
}

/**
 * Stateful monitor for call mode. Feed it samples in time order with `update()`.
 * It fires at most one alert per cooldown window.
 */
export class PressureMonitor {
  private readonly pulse: ChannelTracker;
  private readonly breathing: ChannelTracker;
  private readonly smoothPulse: RollingMedian;
  private cooldownUntil = Number.NEGATIVE_INFINITY;
  private flagCount = 0;
  private config: PressureConfig;
  alertCount = 0;

  constructor(
    private readonly baseline: Baseline,
    config: Partial<PressureConfig> = {},
  ) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.config.pulseDeltaBpm = clampPulseDelta(this.config.pulseDeltaBpm);
    this.pulse = new ChannelTracker(this.config.maxGapMs);
    this.breathing = new ChannelTracker(this.config.maxGapMs);
    this.smoothPulse = new RollingMedian(this.config.pulseSmoothingWindow);
  }

  /** Start the smoothing window from recent stable readings (e.g. the end of calibration). */
  seedPulse(values: readonly number[]): void {
    for (const v of values) if (Number.isFinite(v) && v > 0) this.smoothPulse.push(v);
  }

  setFlagCount(count: number): void {
    this.flagCount = Math.max(0, Math.floor(count));
  }

  setPulseDelta(bpm: number): void {
    this.config.pulseDeltaBpm = clampPulseDelta(bpm);
  }

  thresholds(): Thresholds {
    return effectiveThresholds(this.baseline, this.config, this.flagCount);
  }

  update(sample: VitalSample): PressureUpdate {
    const th = this.thresholds();
    const t = sample.t;

    // Alerts never act on a single reading: only on the median of recent stable ones.
    let pulseHeld = this.pulse.heldAt(t);
    const reading = sample.pulse;
    const pulseFresh = isReliable(reading, this.config.minPulseConfidence);
    if (pulseFresh) {
      const smoothed = this.smoothPulse.push(reading.value);
      if (th.pulseOn != null && th.pulseOff != null) pulseHeld = this.pulse.feed(t, smoothed, th.pulseOn, th.pulseOff);
    }

    let breathingHeld = this.breathing.heldAt(t);
    if (
      th.breathingOn != null &&
      th.breathingOff != null &&
      isReliable(sample.breathing, this.config.minBreathingConfidence)
    ) {
      breathingHeld = this.breathing.feed(t, sample.breathing.value, th.breathingOn, th.breathingOff);
    }

    // Time spent elevated during a cooldown does not count toward the next alert:
    // after the cooldown, a rise has to last a full hold window again.
    const sinceCooldown = Number.isFinite(this.cooldownUntil) ? Math.max(0, t - this.cooldownUntil) : Infinity;
    const pulseSustained = Math.min(pulseHeld, sinceCooldown) >= this.config.holdMs;
    const breathingSustained = Math.min(breathingHeld, sinceCooldown) >= this.config.holdMs;
    const inCooldown = t < this.cooldownUntil;

    let alert = false;
    let reason: AlertReason | null = null;
    if (!inCooldown && (pulseSustained || breathingSustained)) {
      alert = true;
      reason = pulseSustained && breathingSustained ? 'both' : pulseSustained ? 'pulse' : 'breathing';
      this.alertCount += 1;
      this.cooldownUntil = t + this.config.cooldownMs;
    }

    return {
      alert,
      reason,
      pulseElevated: this.pulse.elevated,
      breathingElevated: this.breathing.elevated,
      pulseHeldMs: pulseHeld,
      breathingHeldMs: breathingHeld,
      cooldownRemainingMs: Math.max(0, this.cooldownUntil - t),
      thresholds: th,
      pulse: this.smoothPulse.value,
      pulseFresh,
    };
  }
}
