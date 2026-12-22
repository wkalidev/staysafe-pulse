import { ValidationCode, hintFor } from '../core/hints';
import { RollingMedian } from '../core/smoothing';
import { DEFAULT_CONFIG, clampPulseDelta, isReliable, type AlertReason, type Baseline } from '../core/pressure';
import type { SessionSummary } from '../core/summary';
import type { AppInfo, SourceError, StopReason, VitalsEvent } from '../shared/ipc';
import type { CallRecord, Ctx, ScreenHandle } from './context';
import { alertOverlay, type AlertOverlay } from './screens/alert';
import { calibrationScreen, type CalibrationSeed } from './screens/calibration';
import { callScreen, type CallSeed } from './screens/call';
import { consentScreen } from './screens/consent';
import { settingsDialog } from './screens/settings';
import { summaryScreen } from './screens/summary';
import { clear, em, h } from './ui/dom';
import { brandMark, icons } from './ui/icons';
import { PULSE_ONLY_NOTE } from './ui/pulse-only';

type ScreenName = 'consent' | 'calibration' | 'call' | 'summary';

/** App shell: header, banners, footer, and routing of SDK events to the active screen. */
export class App implements Ctx {
  cameraOn = false;
  baseline: Baseline | null = null;
  pulseDelta: number = DEFAULT_CONFIG.pulseDeltaBpm;
  telemetry: boolean;
  hideCamera: boolean;

  private screen: ScreenHandle | null = null;
  private screenName: ScreenName = 'consent';
  private overlay: AlertOverlay | null = null;
  private call: CallRecord | null = null;
  private starting = false;
  /** Camera session state as the SDK reports it, and whether any sample arrived yet. */
  private cameraState: 'on' | 'off' | 'starting' = 'off';
  private hasSample = false;
  /** This camera session measures the pulse alone. Reset when the camera stops. */
  pulseOnly = false;
  /** Display smoothing, continuous from calibration into call mode. Reset when the camera stops. */
  private readonly pulseMedian = new RollingMedian();

  private readonly main = h('main', { class: 'main', id: 'main' });
  private readonly banner = h('div', { 'aria-live': 'assertive' });
  private readonly live = h('div', { class: 'sr-only', 'aria-live': 'polite' });
  private readonly cameraBadge = h('span', { class: 'badge', role: 'status' }, h('span', { class: 'dot' }), 'Camera off');
  private readonly stopBtn = h(
    'button',
    { class: 'btn small stop', type: 'button', hidden: true, on: { click: () => void this.stopCamera() } },
    icons.cameraOff(),
    'Stop camera',
  );

  constructor(
    readonly info: AppInfo,
    private readonly root: HTMLElement,
  ) {
    this.telemetry = info.telemetry;
    this.hideCamera = info.hideCamera !== false;
    document.body.classList.add(`platform-${info.platform}`);
    this.root.append(this.header(), this.main, this.footer(), this.live);
    window.pulse.onEvent((e) => this.onEvent(e));
  }

  // ───────────── Ctx ─────────────

  async startCamera(): Promise<boolean> {
    if (this.cameraOn || this.starting) return true;
    this.starting = true;
    this.clearBanner();
    this.setCamera('starting');
    const res = await window.pulse.start();
    this.starting = false;
    if (!res.ok) {
      this.setCamera('off');
      return false;
    }
    if (this.info.demo) {
      // Demo scenes are static screenshots seeded with readings: show them as measuring.
      this.hasSample = true;
      this.setCamera('on');
    }
    return true;
  }

  async stopCamera(): Promise<void> {
    await window.pulse.stop();
    this.setCamera('off');
  }

  setBaseline(baseline: Baseline): void {
    this.baseline = baseline;
  }

  goCalibration(seed?: CalibrationSeed): void {
    this.closeAlert();
    if (!this.cameraOn && !this.info.demo) {
      void this.startCamera().then((ok) => ok && this.show('calibration', calibrationScreen(this)));
      return;
    }
    this.show('calibration', calibrationScreen(this, seed));
  }

  goCall(seed?: CallSeed): void {
    if (!this.baseline) {
      this.goCalibration();
      return;
    }
    const screen = callScreen(this, this.baseline, seed);
    this.show('call', screen);
    this.call = screen.record;
  }

  /** The live call record, if call mode is showing. */
  currentCall(): CallRecord | null {
    return this.screenName === 'call' ? this.call : null;
  }

  endCall(record: CallRecord): void {
    this.closeAlert();
    void this.stopCamera();
    this.showSummary({
      startedAt: record.startedAt,
      endedAt: Date.now(),
      baselinePulse: this.baseline?.pulse ?? null,
      baselineBreathing: this.baseline?.breathing ?? null,
      peakPulse: record.peakPulse,
      alerts: record.alerts,
      flags: record.flags.ids(),
      hungUp: record.hungUp,
    });
  }

  showSummary(summary: SessionSummary): void {
    this.show('summary', summaryScreen(this, summary));
  }

  openSettings(): void {
    const dlg = settingsDialog({
      pulseDelta: this.pulseDelta,
      telemetry: this.telemetry,
      hideCamera: this.hideCamera,
      simulated: this.info.simulated,
      version: this.info.appVersion,
      onPulseDelta: (v) => {
        this.pulseDelta = clampPulseDelta(v);
        this.screen?.onSettings?.();
      },
      onTelemetry: async (enabled) => {
        this.telemetry = await window.pulse.setTelemetry(enabled);
        this.screen?.onSettings?.();
        this.announce(this.telemetry ? 'Telemetry turned on.' : 'Telemetry turned off.');
        return this.telemetry;
      },
      onHideCamera: async (hide) => {
        this.hideCamera = await window.pulse.setHideCamera(hide);
        this.announce(this.hideCamera ? 'Camera image hidden.' : 'Camera image shown.');
        return this.hideCamera;
      },
      onClose: () => this.screen?.onSettings?.(),
    });
    document.body.append(dlg);
    dlg.showModal();
  }

  openAlert(reason: AlertReason, record: CallRecord): void {
    if (this.overlay || !this.baseline) return;
    this.overlay = alertOverlay({
      reason,
      baseline: this.baseline,
      latestPulse: record.latestPulse,
      onHungUp: () => {
        record.hungUp = true;
        this.endCall(record);
      },
      onKeepGoing: () => {
        this.closeAlert();
        this.announce('Back to call mode.');
      },
    });
    document.body.append(this.overlay.el);
    this.announceNow(
      "Your pulse just jumped. That's exactly what pressure calls are built to do. Don't read out any code. Don't move any money. Hang up and call the number on the back of your card.",
    );
  }

  announce(text: string): void {
    this.live.textContent = '';
    window.setTimeout(() => (this.live.textContent = text), 60);
  }

  // ───────────── Internals ─────────────

  show(name: ScreenName, handle: ScreenHandle): void {
    this.screen?.destroy?.();
    this.screenName = name;
    this.screen = handle;
    clear(this.main);
    this.main.append(this.banner, handle.el);
    this.main.scrollTop = 0;
  }

  private announceNow(text: string): void {
    this.banner.setAttribute('aria-live', 'assertive');
    const msg = h('p', { class: 'sr-only', role: 'alert' }, text);
    document.body.append(msg);
    window.setTimeout(() => msg.remove(), 8000);
  }

  private closeAlert(): void {
    this.overlay?.close();
    this.overlay = null;
  }

  private onEvent(e: VitalsEvent): void {
    switch (e.type) {
      case 'status':
        if (e.status === 'running') this.setCamera('on');
        else if (e.status === 'starting') this.setCamera('starting');
        else if (e.status === 'idle') this.onStopped(e.reason);
        break;
      case 'sample': {
        if (!this.hasSample) {
          this.hasSample = true;
          this.renderCameraBadge();
        }
        const reading = e.sample.pulse;
        const fresh = isReliable(reading, DEFAULT_CONFIG.minPulseConfidence);
        if (fresh) this.pulseMedian.push(reading.value);
        this.screen?.onSample?.(e.sample);
        if (fresh) this.overlay?.onPulse(this.pulseMedian.value);
        break;
      }
      case 'validation':
        // In pulse-only mode the chest no longer matters, so don't ask to lean back.
        this.screen?.onHint?.(
          hintFor(this.pulseOnly && e.code === ValidationCode.kChestNotVisible ? ValidationCode.kOk : e.code),
        );
        break;
      case 'mode':
        this.setPulseOnly(e.mode === 'pulse');
        if (this.pulseOnly) this.announce(`${PULSE_ONLY_NOTE}.`);
        break;
      case 'preview':
        this.screen?.onPreview?.(e);
        break;
      case 'error':
        this.onError(e.error);
        break;
    }
  }

  private onStopped(reason?: StopReason): void {
    const wasOn = this.cameraOn;
    this.setCamera('off');
    if (!wasOn) return;
    if (this.screenName === 'calibration' || this.screenName === 'call') {
      this.showBanner(
        'info',
        reason === 'hidden'
          ? 'Camera paused because the window was hidden. Nothing runs in the background.'
          : 'Camera is off. Nothing is being measured.',
        'Resume camera',
      );
    }
  }

  private onError(err: SourceError): void {
    // Always tear the session down on an error so nothing keeps running.
    void window.pulse.stop();
    this.setCamera('off');
    this.showBanner('error', err.message, err.retryable ? 'Try again' : null);
  }

  private setCamera(state: 'on' | 'off' | 'starting'): void {
    const on = state === 'on';
    const changed = on !== this.cameraOn;
    this.cameraOn = on;
    this.cameraState = state;
    if (state === 'off') {
      this.hasSample = false;
      this.pulseMedian.reset();
      this.setPulseOnly(false);
    }
    this.renderCameraBadge();
    this.stopBtn.hidden = state === 'off';
    if (on) this.clearBanner();
    if (changed) this.screen?.onCamera?.(on);
  }

  get recentPulse(): number | null {
    return this.pulseMedian.value;
  }

  recentPulseReadings(): readonly number[] {
    return this.pulseMedian.values;
  }

  private setPulseOnly(on: boolean): void {
    if (on === this.pulseOnly) return;
    this.pulseOnly = on;
    this.screen?.onPulseOnly?.(on);
  }

  /**
   * The camera can be open while the SDK still has no reading, for example when
   * the chest is out of frame. Until the first sample, say what it waits for.
   */
  private renderCameraBadge(): void {
    const measuring = this.cameraState === 'on' && this.hasSample;
    const waiting = this.cameraState !== 'off' && !measuring;
    this.cameraBadge.className = `badge${measuring ? ' on' : waiting ? ' waiting' : ''}`;
    this.cameraBadge.lastChild!.textContent = measuring
      ? this.info.simulated
        ? 'Simulated camera on'
        : 'Camera on'
      : waiting
        ? 'Waiting for a clear view of you'
        : 'Camera off';
  }

  private showBanner(kind: 'error' | 'info', text: string, action: string | null): void {
    clear(this.banner);
    const btn = action
      ? h(
          'button',
          {
            class: 'btn small primary',
            type: 'button',
            on: {
              click: async () => {
                const ok = await this.startCamera();
                if (ok && this.screenName === 'consent') this.goCalibration();
              },
            },
          },
          action,
        )
      : null;
    this.banner.append(
      h(
        'div',
        { class: `banner ${kind}`, role: kind === 'error' ? 'alert' : 'status' },
        em(kind === 'error' ? '⚠️' : '⏸️'),
        h('p', {}, text),
        btn,
        h('button', { class: 'btn small ghost', type: 'button', on: { click: () => this.clearBanner() } }, 'Dismiss'),
      ),
    );
  }

  private clearBanner(): void {
    clear(this.banner);
  }

  private header(): HTMLElement {
    return h(
      'header',
      { class: 'header' },
      h(
        'div',
        { class: 'brand' },
        brandMark(),
        h('span', {}, 'Stay Safe Pulse'),
        h('span', { class: 'sig', 'aria-hidden': 'true' }, '{wk}'),
      ),
      h('span', { class: 'spacer' }),
      this.info.simulated
        ? h('span', { class: 'badge sim', title: 'Numbers are synthetic. Never used for the demo.' }, 'SIMULATED DATA')
        : null,
      this.cameraBadge,
      this.stopBtn,
      h(
        'button',
        { class: 'icon-btn', type: 'button', 'aria-label': 'Settings', title: 'Settings', on: { click: () => this.openSettings() } },
        icons.gear(),
      ),
    );
  }

  private footer(): HTMLElement {
    return h(
      'footer',
      { class: 'footer' },
      h('span', {}, h('strong', {}, 'Not a medical device.'), ' Camera-based estimates for awareness only.'),
      h('span', { 'aria-hidden': 'true' }, '·'),
      h('span', {}, 'Nothing is recorded or saved.'),
    );
  }

  start(): void {
    this.show('consent', consentScreen(this));
  }
}
