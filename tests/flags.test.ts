import { describe, expect, it } from 'vitest';
import { FlagState } from '../src/core/flags';
import { PressureMonitor, type Baseline } from '../src/core/pressure';
import { summaryText, type SessionSummary } from '../src/core/summary';

const BASE: Baseline = { pulse: 70, breathing: null, pulseCount: 40, breathingCount: 0 };

function summaryOf(flags: FlagState): SessionSummary {
  return {
    startedAt: 0,
    endedAt: 60_000,
    baselinePulse: 70,
    baselineBreathing: null,
    peakPulse: 80,
    alerts: 0,
    flags: flags.ids(),
    hungUp: false,
  };
}

describe('FlagState', () => {
  it('ticks, unticks and ignores unknown ids', () => {
    const f = new FlagState(['code', 'nope']);
    expect(f.ids()).toEqual(['code']);
    expect(f.set('rushing', true)).toBe(true);
    expect(f.set('rushing', true)).toBe(false);
    expect(f.set('made-up', true)).toBe(false);
    expect(f.ids()).toEqual(['rushing', 'code']);
    expect(f.set('code', false)).toBe(true);
    expect(f.count).toBe(1);
  });

  it('the alert rule and the summary read the same state', () => {
    const flags = new FlagState();
    const monitor = new PressureMonitor(BASE);
    flags.onChange(() => monitor.setFlagCount(flags.count));

    flags.set('rushing', true);
    flags.set('code', true);
    expect(monitor.thresholds().boosted).toBe(true);
    expect(monitor.thresholds().pulseDelta).toBe(10);
    expect(summaryText(summaryOf(flags))).toContain("Red flags ticked: They're rushing me, They asked for a code");

    // Unticking one updates both at once.
    flags.set('code', false);
    expect(monitor.thresholds().boosted).toBe(false);
    expect(summaryText(summaryOf(flags))).toContain("Red flags ticked: They're rushing me");
    expect(summaryText(summaryOf(flags))).not.toContain('They asked for a code');
  });
});
