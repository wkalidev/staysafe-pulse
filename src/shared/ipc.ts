import type { VitalSample } from '../core/pressure';

/** IPC channel names shared by main, preload and renderer. */
export const IPC = {
  info: 'app:info',
  start: 'vitals:start',
  stop: 'vitals:stop',
  telemetry: 'settings:telemetry',
  hideCamera: 'settings:hide-camera',
  copy: 'clipboard:write',
  simSpike: 'sim:spike',
  event: 'vitals:event',
} as const;

export const DEMO_SCENES = ['consent', 'calibration', 'call', 'alert', 'summary'] as const;
export type DemoScene = (typeof DEMO_SCENES)[number];

export interface AppInfo {
  simulated: boolean;
  demo: DemoScene | null;
  hasApiKey: boolean;
  platform: string;
  appVersion: string;
  telemetry: boolean;
  /** "Hide my camera image": the self-view shows only the outline. On by default. */
  hideCamera: boolean;
}

export type SourceStatus = 'idle' | 'starting' | 'running' | 'stopping';
/** What the session measures: pulse and breathing, or pulse only when the chest is out of view. */
export type MetricsMode = 'full' | 'pulse';
export type StopReason = 'user' | 'hidden' | 'ended' | 'error';

export interface SourceError {
  code: number;
  message: string;
  retryable: boolean;
}

export type VitalsEvent =
  | { type: 'sample'; sample: VitalSample }
  | { type: 'validation'; code: number; hint: string }
  | { type: 'status'; status: SourceStatus; reason?: StopReason }
  | { type: 'mode'; mode: MetricsMode }
  | { type: 'error'; error: SourceError }
  | { type: 'preview'; width: number; height: number; data: Uint8ClampedArray };

export type StartResult = { ok: true } | { ok: false; error: SourceError };

/** The whole surface the window gets. Nothing else crosses the bridge. */
export interface PulseApi {
  info(): Promise<AppInfo>;
  start(): Promise<StartResult>;
  stop(): Promise<void>;
  setTelemetry(enabled: boolean): Promise<boolean>;
  setHideCamera(hide: boolean): Promise<boolean>;
  copyText(text: string): Promise<void>;
  simulateSpike(): void;
  onEvent(listener: (event: VitalsEvent) => void): () => void;
}
