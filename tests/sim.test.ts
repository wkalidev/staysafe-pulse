import { describe, expect, it } from 'vitest';
import { createSimulator, prng, spikeEnvelope } from '../src/core/sim';
import { PressureMonitor, computeBaseline, type VitalSample } from '../src/core/pressure';

function collect(sim: ReturnType<typeof createSimulator>, fromMs: number, toMs: number, step = 500): VitalSample[] {
  const out: VitalSample[] = [];
  for (let t = fromMs; t < toMs; t += step) out.push(sim.sample(t));
  return out;
}

describe('simulator', () => {
  it('is deterministic for a seed', () => {
    const a = collect(createSimulator({ seed: 7 }), 0, 5000);
    const b = collect(createSimulator({ seed: 7 }), 0, 5000);
    expect(a).toEqual(b);
    expect(prng(1)()).not.toBe(prng(2)());
  });

  it('produces a calm baseline near the configured values', () => {
    const b = computeBaseline(collect(createSimulator({ seed: 3 }), 0, 45_000));
    expect(b.pulse).toBeGreaterThan(68);
    expect(b.pulse).toBeLessThan(76);
    expect(b.breathing).toBeGreaterThan(12.5);
    expect(b.breathing).toBeLessThan(15.5);
  });

  it('spike envelope rises, holds and settles', () => {
    expect(spikeEnvelope(-1)).toBe(0);
    expect(spikeEnvelope(3000)).toBeCloseTo(0.5);
    expect(spikeEnvelope(20_000)).toBe(1);
    expect(spikeEnvelope(34_000 + 45_000)).toBeLessThan(0.06);
    expect(spikeEnvelope(10 * 60_000)).toBe(0);
  });

  it('a simulated pressure moment triggers exactly one alert, through the real monitor', () => {
    const sim = createSimulator({ seed: 11 });
    const baseline = computeBaseline(collect(sim, 0, 45_000));
    const monitor = new PressureMonitor(baseline);
    sim.triggerSpike(60_000);
    let alerts = 0;
    let firstAlertAt: number | null = null;
    for (const s of collect(sim, 45_000, 180_000)) {
      const u = monitor.update(s);
      if (u.alert) {
        alerts += 1;
        firstAlertAt ??= s.t;
      }
    }
    expect(alerts).toBe(1);
    expect(firstAlertAt).toBeGreaterThan(60_000 + 10_000);
    expect(firstAlertAt).toBeLessThan(60_000 + 25_000);
  });

  it('adds stable outliers and pulse gaps when asked, and the monitor rides through them', () => {
    const sim = createSimulator({
      seed: 5,
      outlierRate: 0.08,
      gaps: { firstAtMs: 60_000, everyMs: 40_000, lengthMs: 7_000 },
    });
    const calib = collect(sim, 0, 45_000, 1000);
    const baseline = computeBaseline(calib);
    expect(baseline.pulse).toBeGreaterThan(68);
    expect(baseline.pulse).toBeLessThan(76);
    const call = collect(sim, 45_000, 165_000, 1000);
    const outliers = [...calib, ...call].filter((s) => s.pulse?.stable && Math.abs(s.pulse.value - 72) > 15);
    expect(outliers.length).toBeGreaterThan(3);
    const gapped = call.filter((s) => s.pulse == null).map((s) => s.t);
    expect(gapped).toContain(60_000);
    expect(gapped).toContain(106_000);
    expect(gapped).not.toContain(67_000);
    const monitor = new PressureMonitor(baseline);
    const alerts = call.filter((s) => monitor.update(s).alert);
    expect(alerts).toEqual([]);
  });

  it('keeps outliers and gaps off by default', () => {
    const all = collect(createSimulator({ seed: 9 }), 0, 120_000, 1000);
    expect(all.every((s) => s.pulse != null)).toBe(true);
  });
});
