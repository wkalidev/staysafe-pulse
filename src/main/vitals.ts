import type { SourceError, StartResult, StopReason, VitalsEvent } from '../shared/ipc';
import { SourceStartError, type VitalsSource } from './source';

/**
 * Owns the one active vitals source and forwards its events to the window.
 * Every path that hides, ends or quits goes through `stop()`, so no session
 * keeps running (and spending credits) in the background.
 */
export class VitalsController {
  telemetry = false;
  private stopping: Promise<void> | null = null;

  constructor(
    private readonly source: VitalsSource,
    private readonly send: (event: VitalsEvent) => void,
  ) {}

  get active(): boolean {
    return this.source.active;
  }

  async start(): Promise<StartResult> {
    if (this.stopping) await this.stopping;
    try {
      await this.source.start({ telemetry: this.telemetry });
      return { ok: true };
    } catch (err) {
      const error: SourceError =
        err instanceof SourceStartError
          ? { code: err.code, message: err.message, retryable: err.retryable }
          : { code: 1003, message: 'The camera could not start.', retryable: true };
      this.send({ type: 'error', error });
      return { ok: false, error };
    }
  }

  async stop(reason: StopReason): Promise<void> {
    if (!this.source.active) return;
    this.stopping ??= this.source.stop().finally(() => {
      this.stopping = null;
    });
    await this.stopping;
    this.send({ type: 'status', status: 'idle', reason });
  }

  spike(): void {
    this.source.spike?.();
  }
}
