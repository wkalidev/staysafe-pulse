import { ValidationCode } from '../core/hints';
import { testPattern } from '../core/preview';
import { createSimulator, type Simulator } from '../core/sim';
import type { MetricsMode } from '../shared/ipc';
import type { Emit, StartOptions, VitalsSource } from './source';

const SAMPLE_EVERY_MS = 500;

/**
 * Feeds synthetic samples through the same events as the SDK source.
 * Development only: the renderer shows a "SIMULATED DATA" badge whenever it runs.
 */
export class SimSource implements VitalsSource {
  private timer: NodeJS.Timeout | null = null;
  private pending: NodeJS.Timeout[] = [];
  private sim: Simulator | null = null;
  private t0 = 0;
  private metrics: MetricsMode = 'full';

  /**
   * @param noChest Act like the real SDK with the chest out of view: while
   *   breathing is requested, report chest-not-visible and produce no samples.
   */
  constructor(
    private readonly emit: Emit,
    private readonly noChest = false,
  ) {}

  get active(): boolean {
    return this.timer != null || this.pending.length > 0;
  }

  async start({ metrics }: StartOptions): Promise<void> {
    if (this.active) return;
    this.metrics = metrics;
    // Like the real SDK: a few wild-but-stable readings, and pulse gaps once
    // call mode is under way (first at 60 s, then every 40 s, 7 s long).
    this.sim = createSimulator({
      seed: Date.now() & 0xffff,
      outlierRate: 0.06,
      gaps: { firstAtMs: 60_000, everyMs: 40_000, lengthMs: 7_000 },
    });
    this.t0 = Date.now();
    this.emit({ type: 'status', status: 'starting' });
    this.later(700, () => {
      this.emit({ type: 'status', status: 'running' });
      this.emit({ type: 'validation', code: ValidationCode.kCameraTuning, hint: 'simulated camera tuning' });
      this.later(2200, () => this.emit({ type: 'validation', code: ValidationCode.kOk, hint: '' }));
      this.timer = setInterval(() => this.tick(), SAMPLE_EVERY_MS);
    });
  }

  async stop(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    for (const p of this.pending) clearTimeout(p);
    this.timer = null;
    this.pending = [];
    this.sim = null;
  }

  spike(): void {
    this.sim?.triggerSpike(Date.now() - this.t0);
  }

  private get chestBlocked(): boolean {
    return this.noChest && this.metrics === 'full';
  }

  private tick(): void {
    if (!this.sim) return;
    const now = Date.now();
    // A synthetic test pattern stands in for the camera image (no person in it).
    this.emit({ type: 'preview', ...testPattern(224, 126, now - this.t0) });
    if (this.chestBlocked) {
      this.emit({ type: 'validation', code: ValidationCode.kChestNotVisible, hint: 'simulated chest out of view' });
      return;
    }
    const sample = this.sim.sample(now - this.t0);
    const breathing = this.metrics === 'pulse' ? null : sample.breathing;
    this.emit({ type: 'sample', sample: { ...sample, breathing, t: now } });
  }

  private later(ms: number, fn: () => void): void {
    const handle = setTimeout(() => {
      this.pending = this.pending.filter((p) => p !== handle);
      fn();
    }, ms);
    this.pending.push(handle);
  }
}
