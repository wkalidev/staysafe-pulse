import { FlagState, RED_FLAGS } from '../../core/flags';
import { hintFor, ValidationCode } from '../../core/hints';
import { DEFAULT_CONFIG, PressureMonitor, isReliable, type Baseline, type VitalSample } from '../../core/pressure';
import { formatDuration, signed } from '../../core/summary';
import type { CallRecord, Ctx, ScreenHandle } from '../context';
import { em, h } from '../ui/dom';
import { hintLine } from '../ui/hint';
import { icons } from '../ui/icons';
import { metricCard } from '../ui/metric';
import { pulseOnlyNote } from '../ui/pulse-only';
import { selfView } from '../ui/selfview';

const HISTORY = 120;
/** After this long without a new steady pulse reading, the shown value is marked as updating. */
export const PULSE_STALE_MS = 5_000;
export const STALE_NOTE = 'updating…';

export interface CallSeed {
  history: VitalSample[];
  flags?: string[];
  startedAt?: number;
}

export interface CallScreen extends ScreenHandle {
  record: CallRecord;
}

export function callScreen(ctx: Ctx, baseline: Baseline, seed?: CallSeed): CallScreen {
  const record: CallRecord = {
    startedAt: seed?.startedAt ?? Date.now(),
    flags: new FlagState(seed?.flags ?? []),
    alerts: 0,
    peakPulse: null,
    hungUp: false,
    latestPulse: null,
  };
  const monitor = new PressureMonitor(baseline, { pulseDeltaBpm: ctx.pulseDelta });
  // The alert rule follows the same flag state the summary reads.
  monitor.setFlagCount(record.flags.count);
  record.flags.onChange(() => {
    monitor.setFlagCount(record.flags.count);
    renderRule();
  });
  // Carry the smoothing over from calibration, so the first call reading is not a lone one.
  if (!seed) monitor.seedPulse(ctx.recentPulseReadings());

  const pulse = metricCard({ label: 'Pulse', icon: '💓', unit: 'bpm', color: '#D6F048', hero: true, minSpan: 16 });
  const breath = metricCard({
    label: 'Breathing',
    icon: '🌬️',
    unit: 'breaths/min',
    color: '#8FD3FF',
    hero: true,
    extraClass: 'breath',
    minSpan: 8,
  });
  const watch = h('span', { class: 'watch' }, h('span', { class: 'pulse-dot', 'aria-hidden': 'true' }), 'Calm. Watching for a sudden jump.');
  const rule = h('span', { class: 'faint' });
  const timer = h('span', { class: 'mono faint' }, '0:00');
  const hint = hintLine('Keep your face in view during the call.');
  const note = pulseOnlyNote(ctx.pulseOnly);
  breath.setOff(ctx.pulseOnly, 'Not measured');
  const sens = h('p', { class: 'sens' });
  const hrv = h('div', { class: 'v' });
  // Hidden until the SDK sends a real HRV value: an empty "—" box only raises questions.
  const hrvBox = h('div', { class: 'mini', hidden: true }, h('div', { class: 'k' }, 'HRV (RMSSD)'), hrv);
  let lastPulseAt: number | null = null;
  const calm = h('div', { class: 'v' }, `${Math.round(baseline.pulse ?? 0)}`);
  const view = selfView({ simulated: ctx.info.simulated, hidden: () => ctx.hideCamera });

  const pulses: number[] = [];
  const breaths: number[] = [];

  const renderRule = () => {
    const th = monitor.thresholds();
    rule.textContent = `Alert at +${th.pulseDelta} bpm for 10 s`;
    sens.textContent = th.boosted
      ? `🔔 ${record.flags.count} red flags ticked: alerts are more sensitive now (+${th.pulseDelta} bpm).`
      : 'Tick two or more and alerts get more sensitive.';
    sens.classList.toggle('boosted', th.boosted);
  };

  const flagList = h(
    'div',
    { class: 'flags', role: 'group', 'aria-label': 'Red flags during this call' },
    RED_FLAGS.map((f) => {
      // A pointer click leaves focus on the checkbox, so a stray Space later
      // (say, while talking on the phone) would untick it without the user noticing.
      // After a pointer click we drop focus. Keyboard users keep normal Tab + Space.
      let byPointer = false;
      const input = h('input', {
        type: 'checkbox',
        value: f.id,
        checked: record.flags.has(f.id),
        on: {
          change: (e) => {
            const box = e.target as HTMLInputElement;
            record.flags.set(f.id, box.checked);
            if (byPointer) box.blur();
            byPointer = false;
          },
          keydown: (e) => {
            // Enter never toggles a flag; only an explicit Space on a focused box does.
            if ((e as KeyboardEvent).key === 'Enter') e.preventDefault();
          },
        },
      });
      return h(
        'label',
        { class: 'flag', on: { pointerdown: () => (byPointer = true) } },
        input,
        em(f.icon),
        h('span', {}, f.label),
      );
    }),
  );

  const apply = (s: VitalSample, live: boolean) => {
    const b = s.breathing;
    const goodBreath = isReliable(b, DEFAULT_CONFIG.minBreathingConfidence);
    // Everything shown and the alerts use the smoothed pulse (median of the last 5 steady readings).
    const update = monitor.update(s);
    const smooth = update.pulse;
    if (update.pulseFresh && smooth != null) {
      pulses.push(smooth);
      if (pulses.length > HISTORY) pulses.shift();
      record.latestPulse = smooth;
      record.peakPulse = record.peakPulse == null ? smooth : Math.max(record.peakPulse, smooth);
      lastPulseAt = performance.now();
    }
    if (goodBreath) {
      breaths.push(b.value);
      if (breaths.length > HISTORY) breaths.shift();
    }
    if (s.hrv != null && s.hrv > 0) {
      hrv.textContent = `${Math.round(s.hrv)} ms`;
      hrvBox.hidden = false;
    }

    if (!live) return update;

    if (update.pulseFresh && smooth != null && baseline.pulse != null) {
      const d = Math.round(smooth - baseline.pulse);
      pulse.setStale(false, STALE_NOTE);
      pulse.setValue(smooth);
      pulse.setDelta(`${signed(d)} bpm vs your calm baseline`, d >= 8);
    }
    if (goodBreath && baseline.breathing != null) {
      const pct = Math.round(((b.value - baseline.breathing) / baseline.breathing) * 100);
      breath.setValue(b.value);
      breath.setDelta(`${signed(pct)}% vs your calm baseline`, pct >= 15);
    } else if (goodBreath) {
      breath.setValue(b.value);
      breath.setDelta('No breathing baseline this time', false);
    }
    pulse.setTrend(pulses, baseline.pulse);
    breath.setTrend(breaths, baseline.breathing);

    const up = update.pulseElevated || update.breathingElevated;
    watch.classList.toggle('up', up);
    watch.lastChild!.textContent = update.pulseElevated
      ? 'Your pulse is up. Watching closely.'
      : update.breathingElevated
        ? 'Your breathing sped up. Watching closely.'
        : 'Calm. Watching for a sudden jump.';
    return update;
  };

  if (seed) {
    for (const s of seed.history) apply(s, false);
    const last = seed.history.at(-1);
    if (last) apply(last, true);
    hint.set(hintFor(ValidationCode.kOk));
  }

  // Before the first call reading, show the smoothed value carried over from calibration.
  if (!seed) {
    const carried = ctx.recentPulse;
    if (carried != null && baseline.pulse != null) {
      const d = Math.round(carried - baseline.pulse);
      pulse.setValue(carried);
      pulse.setDelta(`${signed(d)} bpm vs your calm baseline`, d >= 8);
      record.latestPulse = carried;
      lastPulseAt = performance.now();
    }
  }

  const clock = window.setInterval(() => {
    timer.textContent = formatDuration(Date.now() - record.startedAt);
    // A gap in readings keeps the last value, dimmed, never an empty number.
    if (lastPulseAt != null) pulse.setStale(performance.now() - lastPulseAt > PULSE_STALE_MS, STALE_NOTE);
  }, 500);

  const el = h(
    'div',
    { class: 'screen call' },
    h(
      'div',
      { class: 'metrics' },
      h(
        'div',
        { class: 'status-line' },
        h('div', { class: 'eyebrow' }, 'Call mode'),
        watch,
        h('span', { class: 'spacer' }),
        rule,
        h('span', { class: 'faint', 'aria-hidden': 'true' }, '·'),
        timer,
      ),
      pulse.el,
      breath.el,
      h(
        'div',
        { class: 'foot' },
        h(
          'div',
          { class: 'stack' },
          note.el,
          hint.el,
          h(
            'div',
            { class: 'row' },
            h(
              'button',
              { class: 'btn primary big', type: 'button', on: { click: () => end() } },
              icons.phoneOff(),
              'End call',
            ),
            ctx.info.simulated
              ? h(
                  'button',
                  { class: 'btn dashed', type: 'button', on: { click: () => window.pulse.simulateSpike() } },
                  icons.bolt(),
                  'Simulate pulse jump',
                )
              : null,
          ),
        ),
        view.el,
      ),
    ),
    h(
      'aside',
      {},
      h('section', { class: 'card' }, h('h3', {}, em('🚩'), 'Red flags'), flagList, sens),
      h(
        'div',
        { class: 'mini-stats' },
        h('div', { class: 'mini' }, h('div', { class: 'k' }, 'Calm pulse'), calm),
        hrvBox,
      ),
    ),
  );

  const end = () => ctx.endCall(record);

  renderRule();

  return {
    el,
    record,
    onSample(s) {
      const u = apply(s, true);
      if (u.alert && u.reason) {
        record.alerts += 1;
        ctx.openAlert(u.reason, record);
      }
    },
    onHint: (hnt) => hint.set(hnt),
    onPreview: (t) => view.draw(t),
    onPulseOnly(on) {
      note.set(on);
      breath.setOff(on, 'Not measured');
    },
    onSettings() {
      monitor.setPulseDelta(ctx.pulseDelta);
      renderRule();
    },
    destroy: () => window.clearInterval(clock),
  };
}
