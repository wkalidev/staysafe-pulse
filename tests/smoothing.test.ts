import { describe, expect, it } from 'vitest';
import { RollingMedian, median } from '../src/core/smoothing';

describe('RollingMedian', () => {
  it('is null before the first value and keeps only the last N', () => {
    const r = new RollingMedian(5);
    expect(r.value).toBeNull();
    for (const v of [70, 71, 72, 73, 74, 90, 91, 92]) r.push(v);
    expect(r.count).toBe(5);
    expect(r.value).toBe(90); // median of 73, 74, 90, 91, 92
  });

  it('ignores one outlier in five', () => {
    const r = new RollingMedian(5);
    for (const v of [72, 72, 40, 72, 72]) r.push(v);
    expect(r.value).toBe(72);
  });

  it('uses what it has while filling up, and resets', () => {
    const r = new RollingMedian(5);
    expect(r.push(70)).toBe(70);
    expect(r.push(80)).toBe(75);
    r.reset();
    expect(r.value).toBeNull();
  });

  it('median handles odd, even and empty input', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNull();
  });
});
