import { ValidationCode } from '../core/hints';
import { createSimulator, type Simulator } from '../core/sim';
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

  constructor(private readonly emit: Emit) {}

  get active(): boolean {
    return this.timer != null || this.pending.length > 0;
  }

  async start(_options: StartOptions): Promise<void> {
    if (this.active) return;
    this.sim = createSimulator({ seed: Date.now() & 0xffff });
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

  private tick(): void {
    if (!this.sim) return;
    const now = Date.now();
    const sample = this.sim.sample(now - this.t0);
    this.emit({ type: 'sample', sample: { ...sample, t: now } });
  }

  private later(ms: number, fn: () => void): void {
    const handle = setTimeout(() => {
      this.pending = this.pending.filter((p) => p !== handle);
      fn();
    }, ms);
    this.pending.push(handle);
  }
}
