import { hintFor, ValidationCode } from '../../core/hints';
import { DEFAULT_CONFIG, computeBaseline, isReliable, type VitalSample } from '../../core/pressure';
import { median, PULSE_SMOOTHING_WINDOW } from '../../core/smoothing';
import type { Ctx, ScreenHandle } from '../context';
import { clear, em, h } from '../ui/dom';
import { hintLine } from '../ui/hint';
import { metricCard } from '../ui/metric';
import { pulseOnlyNote, PULSE_ONLY_NOTE } from '../ui/pulse-only';
import { progressRing } from '../ui/ring';
import { selfView } from '../ui/selfview';

export const CALIBRATION_MS = 45_000;

export const WAITING_STATUS = 'Reading your pulse, this takes about 20 seconds.';
export const WAITING_DETAIL = 'The 45-second countdown starts with the first steady reading.';
export const SWITCHING_STATUS = 'Switching to pulse only. This takes about 20 more seconds.';

export interface CalibrationSeed {
  samples: VitalSample[];
  elapsedMs: number;
}

export function calibrationScreen(ctx: Ctx, seed?: CalibrationSeed): ScreenHandle {
  const ring = progressRing('Calibration progress');
  const ringNum = h('div', { class: 'num' }, '45');
  const ringSub = h('div', { class: 'faint' }, 'seconds left');
  ring.center.append(ringNum, ringSub);
  const status = h('p', { class: 'muted', 'aria-live': 'polite' }, WAITING_STATUS);
  const detail = h('p', { class: 'faint small' }, WAITING_DETAIL);

  const pulse = metricCard({ label: 'Pulse', icon: '💓', unit: 'bpm', color: '#D6F048', minSpan: 12 });
  const breath = metricCard({ label: 'Breathing', icon: '🌬️', unit: '/min', color: '#8FD3FF', decimals: 0, minSpan: 6 });
  const hint = hintLine('Look at the camera and breathe normally.');
  const note = pulseOnlyNote(ctx.pulseOnly);
  breath.setOff(ctx.pulseOnly, 'Not measured');
  const view = selfView({ simulated: ctx.info.simulated, hidden: () => ctx.hideCamera });
  const side = h('div', { class: 'side' });
  const left = h('section', { class: 'card ring-card' });

  let samples: VitalSample[] = seed ? [...seed.samples] : [];
  let startedAt: number | null = seed ? performance.now() - seed.elapsedMs : null;
  let timer = 0;
  let done = false;

  const live = h('div', { class: 'live' }, pulse.el, breath.el);
  const restart = h('button', { class: 'btn', type: 'button', on: { click: () => reset() } }, '↺ Start over');

  const buildMeasuring = () => {
    clear(left);
    left.append(
      h('div', { class: 'eyebrow' }, 'Step 1 · Calibration'),
      ring.el,
      h('h2', {}, 'Finding your calm baseline'),
      h('p', { class: 'muted' }, 'Sit comfortably, look at the camera, breathe normally.'),
      status,
      detail,
    );
    clear(side);
    side.append(view.el, live, note.el, hint.el, h('div', { class: 'row' }, restart));
  };

  const reset = () => {
    samples = [];
    startedAt = null;
    done = false;
    ring.set(0);
    buildMeasuring();
    renderWaiting();
    ctx.announce('Calibration restarted.');
  };

  const trend = (key: 'pulse' | 'breathing', min: number) =>
    samples
      .map((s) => s[key])
      .filter((r) => isReliable(r, min))
      .map((r) => r!.value)
      .slice(-90);

  /** Before the first steady pulse reading: a calm "working on it" ring, no countdown yet. */
  const renderWaiting = () => {
    ring.setWaiting(true);
    ringNum.textContent = '';
    ringNum.append(em('💓'));
    ringNum.classList.add('beat');
    ringSub.textContent = 'reading your pulse';
    status.textContent = WAITING_STATUS;
    detail.textContent = WAITING_DETAIL;
    detail.hidden = false;
  };

  const startCountdown = () => {
    ring.setWaiting(false);
    ringNum.classList.remove('beat');
    ringNum.textContent = '45';
    ringSub.textContent = 'seconds left';
    status.textContent = 'Got a steady reading. Measuring, stay relaxed.';
    detail.hidden = true;
    ctx.announce('Got a steady reading. The 45 second calibration has started.');
  };

  const renderLive = (s: VitalSample | undefined) => {
    if (!s) return;
    // Show the median of the last 5 steady readings, never a lone reading.
    const shown = median(trend('pulse', DEFAULT_CONFIG.minPulseConfidence).slice(-PULSE_SMOOTHING_WINDOW));
    if (shown != null) pulse.setValue(shown);
    if (isReliable(s.breathing, DEFAULT_CONFIG.minBreathingConfidence)) breath.setValue(s.breathing.value);
    pulse.setDelta('Collecting your calm level', false);
    breath.setDelta('Collecting your calm level', false);
    pulse.setTrend(trend('pulse', DEFAULT_CONFIG.minPulseConfidence));
    breath.setTrend(trend('breathing', DEFAULT_CONFIG.minBreathingConfidence));
  };

  const finish = () => {
    done = true;
    const baseline = computeBaseline(samples);
    clear(left);
    clear(side);
    if (baseline.pulse == null) {
      left.append(
        h('div', { class: 'eyebrow' }, 'Step 1 · Calibration'),
        h('h2', {}, em('🌥️'), " We couldn't get a steady reading"),
        h('p', { class: 'muted' }, 'This usually comes down to light or movement.'),
      );
      side.append(
        h(
          'section',
          { class: 'card' },
          h('h3', {}, em('💡'), 'Quick fixes'),
          h(
            'ul',
            { class: 'clean' },
            h('li', {}, em('🪟'), 'Face a window or a lamp, with no bright light behind you.'),
            h('li', {}, em('🧘'), 'Keep your head still and your face in the middle.'),
            h('li', {}, em('↔️'), 'Sit about an arm’s length from the camera.'),
          ),
        ),
        h('div', { class: 'row' }, h('button', { class: 'btn primary big', type: 'button', on: { click: reset } }, 'Try again')),
      );
      ctx.announce("We couldn't get a steady reading. Check the tips and try again.");
      return;
    }
    ctx.setBaseline(baseline);
    const go = h('button', { class: 'btn primary big', type: 'button', on: { click: () => ctx.goCall() } }, '📞 Start call mode');
    left.append(
      h('div', { class: 'eyebrow' }, 'Step 1 · Done'),
      ring.el,
      h('h2', {}, 'Baseline saved for this session'),
      h('p', { class: 'muted' }, 'Kept in memory only. It is gone when you close the app.'),
    );
    ring.set(1);
    ringNum.textContent = '✓';
    ringSub.textContent = 'ready';
    side.append(
      h(
        'section',
        { class: 'card result' },
        h('h3', {}, em('🧘'), 'Your calm baseline'),
        h(
          'div',
          { class: 'values' },
          stat('Pulse', `${Math.round(baseline.pulse)}`, 'bpm'),
          stat('Breathing', baseline.breathing == null ? '—' : `${Math.round(baseline.breathing)}`, '/min'),
        ),
        baseline.breathing == null
          ? h(
              'p',
              { class: 'faint' },
              ctx.pulseOnly
                ? `${PULSE_ONLY_NOTE}. Alerts will use your pulse.`
                : 'Breathing was hard to read, so alerts will use your pulse only.',
            )
          : null,
        h('p', { class: 'muted' }, 'Next: keep this window next to your call. We will tell you if your pulse jumps.'),
      ),
      h(
        'div',
        { class: 'row' },
        go,
        h('button', { class: 'btn big', type: 'button', on: { click: reset } }, '↺ Redo calibration'),
      ),
    );
    ctx.announce(`Calibration done. Your calm pulse is ${Math.round(baseline.pulse)} beats per minute.`);
    go.focus();
  };

  const tick = () => {
    if (done || startedAt == null) return;
    const elapsed = performance.now() - startedAt;
    ring.set(elapsed / CALIBRATION_MS);
    ringNum.textContent = String(Math.max(0, Math.ceil((CALIBRATION_MS - elapsed) / 1000)));
    if (elapsed >= CALIBRATION_MS) finish();
  };

  buildMeasuring();
  if (startedAt == null) renderWaiting();
  else {
    ring.setWaiting(false);
    status.textContent = 'Measuring. Stay relaxed.';
    detail.hidden = true;
  }
  renderLive(samples.at(-1));
  if (seed) hint.set(hintFor(ValidationCode.kOk));
  timer = window.setInterval(tick, 250);
  tick();

  const el = h('div', { class: 'screen calib' }, left, side);

  return {
    el,
    onSample(s) {
      if (done) return;
      // The countdown starts with the first steady pulse reading, not just any packet.
      if (startedAt == null) {
        if (!isReliable(s.pulse, DEFAULT_CONFIG.minPulseConfidence)) return;
        startedAt = performance.now();
        startCountdown();
      }
      samples.push(s);
      renderLive(s);
    },
    onHint: (hnt) => hint.set(hnt),
    onPreview: (t) => view.draw(t),
    onPulseOnly(on) {
      note.set(on);
      breath.setOff(on, 'Not measured');
      // The camera session restarts for pulse only, so the first reading takes a little longer.
      if (on && startedAt == null && !done) status.textContent = SWITCHING_STATUS;
    },
    onCamera(on) {
      // A pause mid-calibration would skew the baseline, so start the window again.
      if (!on && !done) reset();
    },
    destroy: () => window.clearInterval(timer),
  };
}

function stat(label: string, value: string, unit: string): HTMLElement {
  return h(
    'div',
    { class: 'metric' },
    h('div', { class: 'label' }, label),
    h('div', { class: 'value' }, h('span', { class: 'num' }, value), h('span', { class: 'unit' }, unit)),
  );
}
