import type { VitalsEvent } from '../shared/ipc';

export type Emit = (event: VitalsEvent) => void;

export interface StartOptions {
  telemetry: boolean;
}

/** A producer of vital-sign events: the real SDK or the simulator. */
export interface VitalsSource {
  readonly active: boolean;
  start(options: StartOptions): Promise<void>;
  stop(): Promise<void>;
  /** Simulator only. */
  spike?(): void;
}

/** Error thrown by sources, carrying an SDK or app error code. */
export class SourceStartError extends Error {
  constructor(
    readonly code: number,
    message: string,
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = 'SourceStartError';
  }
}
