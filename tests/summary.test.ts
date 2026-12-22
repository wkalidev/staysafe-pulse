import { describe, expect, it } from 'vitest';
import { formatDuration, peakDelta, signed, summaryText } from '../src/core/summary';
import { RED_FLAGS, flagLabel } from '../src/core/flags';

describe('summary', () => {
  it('formats durations as m:ss', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(65_400)).toBe('1:05');
    expect(formatDuration(-5)).toBe('0:00');
  });

  it('computes the peak delta', () => {
    expect(peakDelta({ peakPulse: 98.4, baselinePulse: 71 })).toBe(27);
    expect(peakDelta({ peakPulse: null, baselinePulse: 71 })).toBeNull();
    expect(signed(5)).toBe('+5');
    expect(signed(-2)).toBe('-2');
  });

  it('builds a plain-text summary with flags and the checklist', () => {
    const text = summaryText({
      startedAt: 0,
      endedAt: 185_000,
      baselinePulse: 71.2,
      baselineBreathing: 14,
      peakPulse: 97,
      alerts: 1,
      flags: ['code', 'money'],
      hungUp: true,
    });
    expect(text).toContain('Duration: 3:05');
    expect(text).toContain('Highest pulse: 97 bpm (+26 bpm vs calm)');
    expect(text).toContain('They asked for a code, They want me to move money');
    expect(text).toContain('You hung up after an alert.');
    expect(text).toContain('Not a medical device.');
  });

  it('says none when no flags were ticked', () => {
    const text = summaryText({
      startedAt: 0,
      endedAt: 1000,
      baselinePulse: null,
      baselineBreathing: null,
      peakPulse: null,
      alerts: 0,
      flags: [],
      hungUp: false,
    });
    expect(text).toContain('Red flags ticked: none');
    expect(text).not.toContain('Highest pulse');
  });

  it('has labels for all red flags', () => {
    expect(RED_FLAGS).toHaveLength(5);
    expect(flagLabel('code')).toBe('They asked for a code');
    expect(flagLabel('unknown')).toBe('unknown');
  });
});
