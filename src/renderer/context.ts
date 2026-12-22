import type { FlagState } from '../core/flags';
import type { AlertReason, Baseline, VitalSample } from '../core/pressure';
import type { Hint } from '../core/hints';
import type { Thumbnail } from '../core/preview';
import type { AppInfo } from '../shared/ipc';

/** What a screen can ask of the app shell. */
export interface Ctx {
  readonly info: AppInfo;
  readonly cameraOn: boolean;
  readonly baseline: Baseline | null;
  readonly pulseDelta: number;
  readonly telemetry: boolean;
  /** "Hide my camera image" (on by default): the self-view shows only the outline. */
  readonly hideCamera: boolean;
  /** True when this camera session measures the pulse alone (chest out of view). */
  readonly pulseOnly: boolean;
  /** Smoothed pulse for display: median of the last 5 stable readings this camera session. */
  readonly recentPulse: number | null;
  /** The stable readings behind `recentPulse`, oldest first. */
  recentPulseReadings(): readonly number[];
  startCamera(): Promise<boolean>;
  stopCamera(): Promise<void>;
  setBaseline(baseline: Baseline): void;
  goCalibration(): void;
  goCall(): void;
  endCall(record: CallRecord): void;
  openSettings(): void;
  openAlert(reason: AlertReason, call: CallRecord): void;
  announce(text: string): void;
}

/** Live screen hooks the shell calls as events arrive. */
export interface ScreenHandle {
  el: HTMLElement;
  onSample?(sample: VitalSample): void;
  onHint?(hint: Hint): void;
  onPreview?(thumb: Thumbnail): void;
  onCamera?(on: boolean): void;
  onPulseOnly?(on: boolean): void;
  onSettings?(): void;
  destroy?(): void;
}

/** In-memory record of one call. Never written to disk. */
export interface CallRecord {
  startedAt: number;
  /** Ticked red flags. The alert rule and the summary both read this. */
  flags: FlagState;
  alerts: number;
  peakPulse: number | null;
  hungUp: boolean;
  latestPulse: number | null;
}
