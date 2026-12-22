import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CONFIG,
  PressureMonitor,
  clampPulseDelta,
  computeBaseline,
  effectiveThresholds,
  isReliable,
  median,
  type Baseline,
  type PressureUpdate,
  type VitalSample,
} from '../src/core/pressure';

const BASE: Baseline = { pulse: 70, breathing: 14, pulseCount: 40, breathingCount: 30 };

/** Build one sample per second. `pulseAt` / `breathAt` give the value for second i. */
function series(
  seconds: number,
  pulseAt: (i: number) => number | null,
  breathAt: (i: number) => number | null = () => 14,
  confidenceAt: (i: number) => number = () => 80,
  stepMs = 1000,
): VitalSample[] {
  const out: VitalSample[] = [];
  for (let i = 0; i < seconds; i++) {
    const p = pulseAt(i);
    const b = breathAt(i);
    out.push({
      t: i * stepMs,
      pulse: p == null ? null : { value: p, confidence: confidenceAt(i) },
      breathing: b == null ? null : { value: b, confidence: confidenceAt(i) },
    });
  }
  return out;
}

function run(monitor: PressureMonitor, samples: VitalSample[]): { alerts: number[]; last: PressureUpdate | null } {
  const alerts: number[] = [];
  let last: PressureUpdate | null = null;
  for (const s of samples) {
    last = monitor.update(s);
    if (last.alert) alerts.push(s.t);
  }
  return { alerts, last };
}

describe('median', () => {
  it('handles odd, even and empty input', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNull();
  });
});

describe('isReliable', () => {
  it('prefers the SDK stable flag over confidence', () => {
    expect(isReliable({ value: 70, confidence: 10, stable: true }, 40)).toBe(true);
    expect(isReliable({ value: 70, confidence: 99, stable: false }, 40)).toBe(false);
  });
  it('falls back to the confidence floor', () => {
    expect(isReliable({ value: 70, confidence: 40 }, 40)).toBe(true);
    expect(isReliable({ value: 70, confidence: 39.9 }, 40)).toBe(false);
    expect(isReliable({ value: 70 }, 40)).toBe(false);
  });
  it('rejects missing, zero and non-finite values', () => {
    expect(isReliable(null, 40)).toBe(false);
    expect(isReliable({ value: 0, confidence: 90 }, 40)).toBe(false);
    expect(isReliable({ value: Number.NaN, confidence: 90 }, 40)).toBe(false);
  });
});

const NO_WARMUP = { ...DEFAULT_CONFIG, baselineWarmupMs: 0 };

describe('computeBaseline', () => {
  it('takes the median of good samples and ignores low-confidence ones', () => {
    const samples = series(
      45,
      (i) => (i % 9 === 0 ? 140 : 68 + (i % 5)), // spikes every 9 s...
      () => 15,
      (i) => (i % 9 === 0 ? 10 : 85), // ...but those spikes are low confidence
    );
    const b = computeBaseline(samples, NO_WARMUP);
    expect(b.pulse).toBe(70);
    expect(b.breathing).toBe(15);
    expect(b.pulseCount).toBe(40);
  });

  it('is robust to a few confident outliers', () => {
    const samples = series(30, (i) => (i < 3 ? 130 : 72));
    expect(computeBaseline(samples).pulse).toBe(72);
  });

  it('needs 5 stable pulse readings but only 2 stable breathing readings', () => {
    const samples = series(20, () => 72, () => 14, (i) => (i < 4 ? 80 : 5));
    const b = computeBaseline(samples, NO_WARMUP);
    expect(b.pulse).toBeNull();
    expect(b.pulseCount).toBe(4);
    expect(b.breathing).toBe(14);
    expect(b.breathingCount).toBe(4);
  });

  it('calibrates on pulse only when fewer than 2 stable breathing readings arrive', () => {
    const samples = series(20, () => 72, (i) => (i === 3 ? 14 : null));
    const b = computeBaseline(samples, NO_WARMUP);
    expect(b.pulse).toBe(72);
    expect(b.breathing).toBeNull();
    expect(b.breathingCount).toBe(1);
  });

  it('skips the first 5 s of steady readings, which run high on a real webcam', () => {
    // Like a real session: 98-101 bpm for the first seconds, then about 76.
    const samples = series(45, (i) => (i < 5 ? 100 : 76));
    const b = computeBaseline(samples);
    expect(b.pulse).toBe(76);
    expect(b.pulseCount).toBe(40);
    // Without the warm-up skip the same data would count the high readings too.
    expect(computeBaseline(samples, NO_WARMUP).pulseCount).toBe(45);
  });

  it('starts the warm-up at the first steady reading, not at the first sample', () => {
    // 10 s of unsteady readings first: those were never counted anyway.
    const samples = series(40, (i) => (i < 15 ? 100 : 74), () => 14, (i) => (i < 10 ? 5 : 80));
    const b = computeBaseline(samples);
    expect(b.pulse).toBe(74);
    expect(b.pulseCount).toBe(25);
  });
});

describe('thresholds', () => {
  it('clamps the user setting to 10..25 bpm', () => {
    expect(clampPulseDelta(3)).toBe(10);
    expect(clampPulseDelta(40)).toBe(25);
    expect(clampPulseDelta(17.4)).toBe(17);
    expect(clampPulseDelta(Number.NaN)).toBe(DEFAULT_CONFIG.pulseDeltaBpm);
  });

  it('lowers the pulse threshold by 5 bpm with two or more flags', () => {
    const cfg = { ...DEFAULT_CONFIG };
    expect(effectiveThresholds(BASE, cfg, 0).pulseOn).toBe(85);
    expect(effectiveThresholds(BASE, cfg, 1).pulseOn).toBe(85);
    const boosted = effectiveThresholds(BASE, cfg, 2);
    expect(boosted.pulseOn).toBe(80);
    expect(boosted.boosted).toBe(true);
    expect(effectiveThresholds(BASE, cfg, 5).pulseOn).toBe(80);
  });

  it('applies hysteresis below the trigger level', () => {
    const th = effectiveThresholds(BASE, { ...DEFAULT_CONFIG }, 0);
    expect(th.pulseOff).toBe(82);
    expect(th.breathingOn).toBeCloseTo(18.2);
    expect(th.breathingOff).toBeCloseTo(16.8);
  });
});

describe('PressureMonitor: pulse', () => {
  it('alerts once the pulse stays 15+ bpm above baseline for 10 s', () => {
    const m = new PressureMonitor(BASE);
    // 20 s calm, then +20 bpm from second 20 onward. The median of the last 5
    // readings crosses the trigger at the third high reading (22 s), so 32 s.
    const { alerts } = run(m, series(40, (i) => (i < 20 ? 71 : 90)));
    expect(alerts).toEqual([32_000]);
  });

  it('does not alert on a short spike', () => {
    const m = new PressureMonitor(BASE);
    const { alerts } = run(m, series(60, (i) => (i >= 20 && i < 28 ? 95 : 71)));
    expect(alerts).toEqual([]);
  });

  it('does not alert on a rise just under the threshold', () => {
    const m = new PressureMonitor(BASE);
    const { alerts } = run(m, series(60, () => 84));
    expect(alerts).toEqual([]);
  });

  it('keeps the hold timer through noise thanks to hysteresis', () => {
    const m = new PressureMonitor(BASE);
    // Hovers around the trigger (85) but never drops below the release level (82).
    // The smoothed pulse first reaches 85 at second 10, so the alert lands at 20 s.
    const { alerts } = run(m, series(30, (i) => (i < 5 ? 71 : i % 2 === 0 ? 86 : 83)));
    expect(alerts).toEqual([20_000]);
  });

  it('restarts the hold timer when the pulse really comes back down', () => {
    const m = new PressureMonitor(BASE);
    // 8 s high, 3 s back at 78 (below release), 8 s high again: never 10 s in a row.
    const { alerts } = run(m, series(20, (i) => (i >= 8 && i <= 10 ? 78 : 90)));
    expect(alerts).toEqual([]);
  });

  it('respects a custom threshold', () => {
    const m = new PressureMonitor(BASE, { pulseDeltaBpm: 25 });
    expect(run(m, series(30, () => 90)).alerts).toEqual([]);
    m.setPulseDelta(10);
    expect(m.thresholds().pulseOn).toBe(80);
  });
});

describe('PressureMonitor: smoothing', () => {
  it('a single low outlier does not move the smoothed pulse or trigger anything', () => {
    const m = new PressureMonitor(BASE);
    const shown: (number | null)[] = [];
    const alerts: number[] = [];
    for (const s of series(20, (i) => (i === 10 ? 45 : 72))) {
      const u = m.update(s);
      shown.push(u.pulse);
      if (u.alert || u.pulseElevated) alerts.push(s.t);
    }
    expect(shown.every((v) => v === 72)).toBe(true);
    expect(alerts).toEqual([]);
  });

  it('never alerts on single high readings, even repeated ones', () => {
    const m = new PressureMonitor(BASE);
    // A 110 bpm reading every third second for a minute: never 3 of the last 5.
    const { alerts, last } = run(m, series(60, (i) => (i % 3 === 0 ? 110 : 72)));
    expect(alerts).toEqual([]);
    expect(last?.pulseElevated).toBe(false);
  });

  it('two outliers in a row do not move the median of five', () => {
    const m = new PressureMonitor(BASE);
    const { last } = run(m, series(10, (i) => (i === 8 || i === 9 ? 120 : 72)));
    expect(last?.pulse).toBe(72);
  });

  it('reports the smoothed pulse and whether the sample brought a new stable reading', () => {
    const m = new PressureMonitor(BASE);
    expect(m.update({ t: 0, pulse: null, breathing: null }).pulse).toBeNull();
    const a = m.update({ t: 1000, pulse: { value: 70, stable: true }, breathing: null });
    expect(a).toMatchObject({ pulse: 70, pulseFresh: true });
    const b = m.update({ t: 2000, pulse: { value: 99, stable: false }, breathing: null });
    expect(b).toMatchObject({ pulse: 70, pulseFresh: false });
    const c = m.update({ t: 3000, pulse: { value: 74, stable: true }, breathing: null });
    expect(c.pulse).toBe(72);
  });
});

describe('PressureMonitor: low confidence', () => {
  it('ignores high values that come with low confidence', () => {
    const m = new PressureMonitor(BASE);
    const { alerts } = run(m, series(60, () => 110, () => 25, () => 20));
    expect(alerts).toEqual([]);
  });

  it('is not reset by a few low-confidence samples in between', () => {
    const m = new PressureMonitor(BASE);
    const samples = series(
      12,
      (i) => (i === 5 ? 60 : 92),
      () => 14,
      (i) => (i === 5 ? 10 : 80),
    );
    expect(run(m, samples).alerts).toEqual([10_000]);
  });

  it('restarts the hold timer after a long gap without good samples', () => {
    const m = new PressureMonitor(BASE);
    const samples = series(
      20,
      () => 92,
      () => 14,
      (i) => (i >= 6 && i <= 10 ? 10 : 80), // 5 s of unusable data
    );
    // Hold restarts at second 11, so the alert lands at 21 s: past the end of this run.
    expect(run(m, samples).alerts).toEqual([]);
  });
});

describe('PressureMonitor: breathing', () => {
  it('alerts when breathing stays 30% above baseline for 10 s', () => {
    const m = new PressureMonitor(BASE);
    const { alerts, last } = run(m, series(25, () => 72, (i) => (i < 5 ? 14 : 19)));
    expect(alerts).toEqual([15_000]);
    expect(last?.breathingElevated).toBe(true);
  });

  it('does not alert at +25%', () => {
    const m = new PressureMonitor(BASE);
    expect(run(m, series(40, () => 72, () => 17.5)).alerts).toEqual([]);
  });

  it('reports both reasons when both rise together', () => {
    const m = new PressureMonitor(BASE);
    let reason = null;
    for (const s of series(15, () => 92, () => 20)) {
      const u = m.update(s);
      if (u.alert) reason = u.reason;
    }
    expect(reason).toBe('both');
  });

  it('works with a pulse-only baseline', () => {
    const m = new PressureMonitor({ ...BASE, breathing: null });
    expect(run(m, series(15, () => 92, () => 30)).alerts).toEqual([10_000]);
  });
});

describe('PressureMonitor: cooldown', () => {
  it('fires at most once per 60 s and needs a fresh 10 s rise after', () => {
    const m = new PressureMonitor(BASE);
    const { alerts } = run(m, series(130, () => 95));
    // First alert at 10 s. Cooldown until 70 s, then a fresh 10 s hold: 80 s.
    expect(alerts).toEqual([10_000, 80_000]);
    expect(m.alertCount).toBe(2);
  });

  it('reports the remaining cooldown', () => {
    const m = new PressureMonitor(BASE);
    const { last } = run(m, series(21, () => 95));
    expect(last?.cooldownRemainingMs).toBe(50_000);
  });

  it('does not alert during cooldown even after a new rise', () => {
    const m = new PressureMonitor(BASE);
    const samples = series(60, (i) => (i < 12 ? 95 : i < 20 ? 71 : 95));
    expect(run(m, samples).alerts).toEqual([10_000]);
  });
});

describe('PressureMonitor: red flags', () => {
  it('two flags make a +11 bpm rise enough', () => {
    const calm = new PressureMonitor(BASE);
    expect(run(calm, series(20, () => 81)).alerts).toEqual([]);

    const flagged = new PressureMonitor(BASE);
    flagged.setFlagCount(2);
    expect(run(flagged, series(20, () => 81)).alerts).toEqual([10_000]);
  });

  it('one flag does not change the threshold', () => {
    const m = new PressureMonitor(BASE);
    m.setFlagCount(1);
    expect(run(m, series(20, () => 81)).alerts).toEqual([]);
  });

  it('never drops the effective delta below the floor', () => {
    const m = new PressureMonitor(BASE, { pulseDeltaBpm: 10, flagBoostBpm: 50 });
    m.setFlagCount(3);
    expect(m.thresholds().pulseDelta).toBe(DEFAULT_CONFIG.minPulseDeltaBpm);
  });
});
