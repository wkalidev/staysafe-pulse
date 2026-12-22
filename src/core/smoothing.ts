/** Median of a list; null when empty. */
export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid] ?? null;
  const lo = sorted[mid - 1];
  const hi = sorted[mid];
  return lo === undefined || hi === undefined ? null : (lo + hi) / 2;
}

/** How many stable pulse readings the displayed and alerting pulse is based on. */
export const PULSE_SMOOTHING_WINDOW = 5;

/**
 * Rolling median of the last `size` values. Camera pulse readings jump around
 * even when the SDK marks them stable, and a median ignores a single outlier.
 */
export class RollingMedian {
  private readonly values_: number[] = [];

  constructor(readonly size: number = PULSE_SMOOTHING_WINDOW) {}

  push(value: number): number {
    this.values_.push(value);
    if (this.values_.length > this.size) this.values_.shift();
    return this.value as number;
  }

  /** Current median, or null before the first value. */
  get value(): number | null {
    return median(this.values_);
  }

  /** The values in the window, oldest first. */
  get values(): readonly number[] {
    return [...this.values_];
  }

  get count(): number {
    return this.values_.length;
  }

  reset(): void {
    this.values_.length = 0;
  }
}
