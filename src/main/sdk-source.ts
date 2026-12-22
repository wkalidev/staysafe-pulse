import type * as SdkModule from '@smartspectra/node-sdk';
import type { SmartSpectraSDK } from '@smartspectra/node-sdk';
import type * as SdkMessages from '@smartspectra/node-sdk/messages';
import { AppErrorCode, errorMessage } from '../core/errors';
import { extractSample, type DecodedMetricsLike } from '../core/metrics';
import { downscaleFrame } from '../core/preview';
import type { SourceStatus } from '../shared/ipc';
import { SourceStartError, type Emit, type StartOptions, type VitalsSource } from './source';

const PREVIEW_EVERY_MS = 120;
const PREVIEW_WIDTH = 224;

// ProcessingStatus values from the SDK (stable across versions). The SDK's own
// idle is left out: the controller reports idle, with a reason, once a stop is done.
const STATUS: Record<number, SourceStatus> = { 2: 'starting', 3: 'running', 4: 'stopping' };

// Opt-in diagnostics: PULSE_DEBUG_METRICS=1 logs which fields each metrics packet carries.
const DEBUG_METRICS = process.env.PULSE_DEBUG_METRICS === '1';

/**
 * Real measurement through the SmartSpectra Node SDK, in the main process.
 *
 * The SDK opens the default camera natively here (useCamera), so the API key
 * never leaves this process and the window never gets camera access.
 */
export class SdkSource implements VitalsSource {
  private sdk: SmartSpectraSDK | null = null;
  private lastPreview = 0;

  constructor(
    private readonly apiKey: string,
    private readonly emit: Emit,
  ) {}

  get active(): boolean {
    return this.sdk != null;
  }

  async start({ telemetry, metrics }: StartOptions): Promise<void> {
    if (this.sdk) return;
    if (!this.apiKey) {
      throw new SourceStartError(AppErrorCode.missingApiKey, errorMessage(AppErrorCode.missingApiKey), false);
    }

    let mod: typeof SdkModule;
    let messages: typeof SdkMessages;
    try {
      mod = await import('@smartspectra/node-sdk');
      messages = await import('@smartspectra/node-sdk/messages');
    } catch (err) {
      console.error('[sdk] failed to load', err);
      throw new SourceStartError(AppErrorCode.sdkUnavailable, errorMessage(AppErrorCode.sdkUnavailable), false);
    }

    const requestedMetrics =
      metrics === 'pulse' ? [...mod.cardioMetrics] : [...mod.breathingMetrics, ...mod.cardioMetrics];
    if (DEBUG_METRICS) console.info(`[sdk] start mode=${metrics} requestedMetrics=${requestedMetrics.join(',')}`);
    const sdk = new mod.SmartSpectraSDK({
      apiKey: this.apiKey,
      requestedMetrics,
      enableTelemetry: telemetry,
      logLevel: mod.SmartSpectraLogLevel.kWarning,
    });

    sdk.on('metrics', (buf) => {
      let decoded: unknown;
      try {
        decoded = messages.decodeMetrics(buf);
      } catch (err) {
        console.warn('[sdk] could not decode metrics', err);
        return;
      }
      if (DEBUG_METRICS) console.info(`[sdk] metrics ${describeShape(decoded)}`);
      const sample = extractSample(decoded as DecodedMetricsLike, Date.now());
      if (sample) this.emit({ type: 'sample', sample });
    });
    sdk.on('validationStatus', (code, _ts, hint) => this.emit({ type: 'validation', code, hint }));
    sdk.on('processingStatus', (status) => {
      const mapped = STATUS[status];
      if (mapped) this.emit({ type: 'status', status: mapped });
    });
    sdk.on('error', (code, message, retryable) =>
      this.emit({ type: 'error', error: { code, message: errorMessage(code, message), retryable } }),
    );
    sdk.on('videoOutput', (buf, width, height, stride, pixelFormat) => {
      const now = Date.now();
      if (now - this.lastPreview < PREVIEW_EVERY_MS) return;
      this.lastPreview = now;
      const thumb = downscaleFrame(buf, width, height, stride, pixelFormat, PREVIEW_WIDTH);
      if (thumb) this.emit({ type: 'preview', ...thumb });
    });

    this.sdk = sdk;
    try {
      sdk.useCamera(mod.CameraSelection.default, { width: 1280, height: 720 });
      sdk.start();
    } catch (err) {
      this.sdk = null;
      await safeDestroy(sdk);
      const e = err as { code?: number; message?: string; retryable?: boolean };
      const code = typeof e.code === 'number' ? e.code : AppErrorCode.startFailed;
      throw new SourceStartError(code, errorMessage(code, e.message), e.retryable ?? true);
    }
  }

  /** Stop and tear down. Always safe to call; this is what keeps credits from burning. */
  async stop(): Promise<void> {
    const sdk = this.sdk;
    this.sdk = null;
    if (!sdk) return;
    try {
      await sdk.stopAsync();
    } catch (err) {
      console.warn('[sdk] stop failed', err);
    }
    await safeDestroy(sdk);
  }
}

/** Field names and list lengths of a decoded packet, for diagnostics. No values. */
function describeShape(decoded: unknown): string {
  if (!decoded || typeof decoded !== 'object') return String(decoded);
  return Object.entries(decoded as Record<string, unknown>)
    .map(([key, group]) => {
      if (!group || typeof group !== 'object') return key;
      const parts = Object.entries(group as Record<string, unknown>).map(([k, v]) =>
        Array.isArray(v) ? `${k}[${v.length}]` : k,
      );
      return `${key}{${parts.join(' ')}}`;
    })
    .join(' ');
}

async function safeDestroy(sdk: SmartSpectraSDK): Promise<void> {
  try {
    await sdk.destroy();
  } catch (err) {
    console.warn('[sdk] destroy failed', err);
  }
}
