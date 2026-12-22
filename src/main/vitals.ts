import { BreathingFallback } from '../core/fallback';
import type { MetricsMode, SourceError, StartResult, StopReason, VitalsEvent } from '../shared/ipc';
import { SourceStartError, type Emit, type VitalsSource } from './source';

const FALLBACK_CHECK_MS = 1000;

/**
 * Owns the one active vitals source and forwards its events to the window.
 * Every path that hides, ends or quits goes through `stop()`, so no session
 * keeps running (and spending credits) in the background.
 *
 * It also falls back to pulse-only measurement when breathing cannot be read
 * (chest out of view) but the face is fine: the source is restarted with cardio
 * metrics only, quietly, so the window sees one continuous session.
 */
export class VitalsController {
  telemetry = false;
  private readonly source: VitalsSource;
  private stopping: Promise<void> | null = null;
  private mode: MetricsMode = 'full';
  private readonly fallback: BreathingFallback;
  private poll: NodeJS.Timeout | null = null;
  private switching: Promise<void> | null = null;
  /** From the start of a mode switch until the new session reports running. */
  private quiet = false;
  /** Bumped by every start and stop, so a pending switch knows it was overtaken. */
  private generation = 0;

  constructor(
    makeSource: (emit: Emit) => VitalsSource,
    private readonly send: Emit,
    options: { fallbackAfterMs?: number } = {},
  ) {
    this.source = makeSource((event) => this.onSourceEvent(event));
    this.fallback = new BreathingFallback(options.fallbackAfterMs);
  }

  get active(): boolean {
    return this.source.active || this.switching != null;
  }

  async start(): Promise<StartResult> {
    if (this.stopping) await this.stopping;
    if (this.source.active) return { ok: true };
    this.generation++;
    this.mode = 'full';
    this.fallback.reset();
    try {
      await this.source.start({ telemetry: this.telemetry, metrics: this.mode });
      this.startPolling();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: this.reportStartError(err) };
    }
  }

  async stop(reason: StopReason): Promise<void> {
    const hadSession = this.active;
    this.generation++;
    this.quiet = false;
    this.stopPolling();
    if (this.switching) await this.switching;
    if (this.source.active) {
      this.stopping ??= this.source.stop().finally(() => {
        this.stopping = null;
      });
      await this.stopping;
    }
    if (hadSession) this.send({ type: 'status', status: 'idle', reason });
  }

  spike(): void {
    this.source.spike?.();
  }

  private onSourceEvent(event: VitalsEvent): void {
    if (event.type === 'status') {
      // The controller reports idle itself, with a reason, once a stop is done.
      if (event.status === 'idle') return;
      // While switching modes, hide the stop/start in between: same session for the window.
      if (this.quiet) {
        if (event.status !== 'running') return;
        this.quiet = false;
      }
      if (event.status === 'running') this.fallback.onRunning(Date.now());
    } else if (event.type === 'validation') {
      this.fallback.onValidation(event.code);
    } else if (event.type === 'sample') {
      this.fallback.onSample(event.sample);
    }
    this.send(event);
    this.checkFallback();
  }

  private checkFallback(): void {
    if (this.mode !== 'full' || this.quiet || this.switching || !this.source.active) return;
    if (this.fallback.shouldSwitch(Date.now())) {
      this.switching = this.switchToPulseOnly().finally(() => {
        this.switching = null;
      });
    }
  }

  private async switchToPulseOnly(): Promise<void> {
    const gen = this.generation;
    this.quiet = true;
    this.mode = 'pulse';
    this.stopPolling();
    this.send({ type: 'mode', mode: 'pulse' });
    await this.source.stop();
    if (gen !== this.generation) return; // stopped while switching: stay stopped
    try {
      await this.source.start({ telemetry: this.telemetry, metrics: 'pulse' });
    } catch (err) {
      this.quiet = false;
      this.reportStartError(err);
      this.send({ type: 'status', status: 'idle', reason: 'error' });
    }
  }

  private reportStartError(err: unknown): SourceError {
    const error: SourceError =
      err instanceof SourceStartError
        ? { code: err.code, message: err.message, retryable: err.retryable }
        : { code: 1003, message: 'The camera could not start.', retryable: true };
    this.send({ type: 'error', error });
    return error;
  }

  // Validation events can go quiet, so also check on a timer while full mode runs.
  private startPolling(): void {
    this.stopPolling();
    this.poll = setInterval(() => this.checkFallback(), FALLBACK_CHECK_MS);
  }

  private stopPolling(): void {
    if (this.poll) clearInterval(this.poll);
    this.poll = null;
  }
}
