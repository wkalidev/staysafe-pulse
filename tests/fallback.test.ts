import { describe, expect, it } from 'vitest';
import { BREATHING_FALLBACK_MS, BreathingFallback, faceIsFine } from '../src/core/fallback';
import { ValidationCode } from '../src/core/hints';

const noBreath = { breathing: null };

describe('breathing fallback', () => {
  it('switches after 20 s of running with no breathing while the face is fine', () => {
    const f = new BreathingFallback();
    f.onRunning(1000);
    f.onValidation(ValidationCode.kChestNotVisible);
    expect(f.shouldSwitch(1000 + BREATHING_FALLBACK_MS - 1)).toBe(false);
    expect(f.shouldSwitch(1000 + BREATHING_FALLBACK_MS)).toBe(true);
  });

  it('fires only once until reset', () => {
    const f = new BreathingFallback(100);
    f.onRunning(0);
    f.onValidation(ValidationCode.kOk);
    expect(f.shouldSwitch(200)).toBe(true);
    expect(f.shouldSwitch(300)).toBe(false);
    f.reset();
    f.onRunning(400);
    f.onValidation(ValidationCode.kOk);
    expect(f.shouldSwitch(600)).toBe(true);
  });

  it('never switches once any breathing reading arrived, even a low-confidence one', () => {
    const f = new BreathingFallback(100);
    f.onRunning(0);
    f.onValidation(ValidationCode.kOk);
    f.onSample({ breathing: { value: 7, confidence: 0, stable: false } });
    expect(f.shouldSwitch(10_000)).toBe(false);
  });

  it('ignores samples that carry only pulse', () => {
    const f = new BreathingFallback(100);
    f.onRunning(0);
    f.onSample(noBreath);
    f.onValidation(ValidationCode.kOk);
    expect(f.shouldSwitch(100)).toBe(true);
  });

  it('waits while the face itself is not fine, then switches when it is', () => {
    const f = new BreathingFallback(100);
    f.onRunning(0);
    f.onValidation(ValidationCode.kNoFaceFound);
    expect(f.shouldSwitch(500)).toBe(false);
    f.onValidation(ValidationCode.kTooDark);
    expect(f.shouldSwitch(600)).toBe(false);
    f.onValidation(ValidationCode.kChestNotVisible);
    expect(f.shouldSwitch(700)).toBe(true);
  });

  it('does not start the clock before the SDK runs, and keeps the first running time', () => {
    const f = new BreathingFallback(100);
    f.onValidation(ValidationCode.kOk);
    expect(f.shouldSwitch(10_000)).toBe(false);
    f.onRunning(10_000);
    f.onRunning(10_090);
    expect(f.shouldSwitch(10_099)).toBe(false);
    expect(f.shouldSwitch(10_100)).toBe(true);
  });

  it('needs a validation report before it judges the face', () => {
    const f = new BreathingFallback(100);
    f.onRunning(0);
    expect(f.shouldSwitch(1000)).toBe(false);
  });

  it('treats only OK and chest-not-visible as a fine face', () => {
    expect(faceIsFine(ValidationCode.kOk)).toBe(true);
    expect(faceIsFine(ValidationCode.kChestNotVisible)).toBe(true);
    for (const code of [1, 2, 3, 4, 5, 6, 10, 11, 12, 13, 14, 15, 16, 17]) expect(faceIsFine(code)).toBe(false);
    expect(faceIsFine(null)).toBe(false);
  });
});
