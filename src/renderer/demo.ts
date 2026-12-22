import { computeBaseline, type VitalSample } from '../core/pressure';
import { createSimulator } from '../core/sim';
import type { DemoScene } from '../shared/ipc';
import type { App } from './app';

/**
 * Fixed demo states for `npm run screenshots`. Simulated values only; the
 * header still shows the SIMULATED DATA badge.
 */
export function runDemo(app: App, scene: DemoScene): void {
  const sim = createSimulator({ seed: 2026, lowConfidenceRate: 0 });
  const now = Date.now();
  const series = (fromMs: number, toMs: number): VitalSample[] => {
    const out: VitalSample[] = [];
    for (let t = fromMs; t < toMs; t += 1000) out.push({ ...sim.sample(t), t: now - (toMs - t) });
    return out;
  };

  if (scene === 'consent') {
    app.start();
    return;
  }

  const calm = series(0, 45_000);
  const baseline = computeBaseline(calm);
  app.setBaseline(baseline);
  if (scene !== 'summary') void app.startCamera();

  if (scene === 'calibration') {
    app.goCalibration({ samples: calm.slice(0, 29), elapsedMs: 29_000 });
    return;
  }

  if (scene === 'summary') {
    app.showSummary({
      startedAt: now - 252_000,
      endedAt: now,
      baselinePulse: baseline.pulse,
      baselineBreathing: baseline.breathing,
      peakPulse: (baseline.pulse ?? 72) + 27,
      alerts: 1,
      flags: ['rushing', 'code', 'bank-id'],
      hungUp: true,
    });
    return;
  }

  // Call mode: a few calm minutes, then the start of a rise.
  sim.triggerSpike(scene === 'alert' ? 90_000 : 104_000);
  const history = series(45_000, scene === 'alert' ? 118_000 : 110_000);
  app.goCall({ history, flags: ['rushing', 'code'], startedAt: now - 98_000 });
  if (scene === 'alert') {
    const last = history.at(-1);
    const call = app.currentCall();
    if (call) {
      call.alerts = 1;
      call.latestPulse = last?.pulse?.value ?? null;
      app.openAlert('pulse', call);
    }
  }
}
