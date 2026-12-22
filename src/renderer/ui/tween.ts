import { reducedMotion } from './motion';

/**
 * A number that counts up or down to its new value instead of jumping.
 * Falls back to an instant update when the user prefers reduced motion.
 */
export class AnimatedNumber {
  private shown: number | null = null;
  private target: number | null = null;
  private from = 0;
  private start = 0;
  private raf = 0;

  constructor(
    private readonly el: HTMLElement,
    private readonly decimals = 0,
    private readonly durationMs = 700,
  ) {
    this.el.textContent = '—';
  }

  set(value: number | null): void {
    if (value == null || !Number.isFinite(value)) {
      cancelAnimationFrame(this.raf);
      this.shown = this.target = null;
      this.el.textContent = '—';
      return;
    }
    if (this.target === value) return;
    this.target = value;
    if (this.shown == null || reducedMotion()) {
      this.render(value);
      return;
    }
    this.from = this.shown;
    this.start = performance.now();
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.step);
  }

  private step = (now: number): void => {
    if (this.target == null) return;
    const p = Math.min(1, (now - this.start) / this.durationMs);
    const eased = 1 - Math.pow(1 - p, 3);
    this.render(this.from + (this.target - this.from) * eased);
    if (p < 1) this.raf = requestAnimationFrame(this.step);
  };

  private render(v: number): void {
    this.shown = v;
    this.el.textContent = v.toFixed(this.decimals);
  }
}
