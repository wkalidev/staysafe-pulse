import type { AlertReason, Baseline, VitalSample } from '../../core/pressure';
import { DEFAULT_CONFIG, isReliable } from '../../core/pressure';
import { signed } from '../../core/summary';
import { em, h } from '../ui/dom';
import { reducedMotion } from '../ui/motion';
import { AnimatedNumber } from '../ui/tween';

/** 4-4-6 paced breathing, three cycles. */
export const BREATH_PHASES = [
  { name: 'Breathe in', seconds: 4, scale: 1 },
  { name: 'Hold', seconds: 4, scale: 1 },
  { name: 'Breathe out', seconds: 6, scale: 0.55 },
] as const;
export const BREATH_CYCLES = 3;

export interface AlertOverlay {
  el: HTMLElement;
  onSample(sample: VitalSample): void;
  close(): void;
}

export interface AlertOptions {
  reason: AlertReason;
  baseline: Baseline;
  latestPulse: number | null;
  onHungUp(): void;
  onKeepGoing(): void;
}

export function alertOverlay(o: AlertOptions): AlertOverlay {
  const reduced = reducedMotion();
  const orb = h('div', { class: 'orb', 'aria-hidden': 'true' });
  const phase = h('div', { class: 'phase' }, 'Get ready');
  const count = h('div', { class: 'count' }, '');
  const cycle = h('p', { class: 'faint', 'aria-live': 'polite' }, `Cycle 1 of ${BREATH_CYCLES}`);
  const nowNum = h('span', { class: 'num' }, '—');
  const nowDelta = h('span', { class: 'muted' }, '');
  const now = new AnimatedNumber(nowNum, 0, 900);

  const title =
    o.reason === 'breathing' ? 'Your breathing just sped up.' : 'Your pulse just jumped.';

  const hungUp = h('button', { class: 'btn primary big', type: 'button', on: { click: () => o.onHungUp() } }, '📵 I hung up');
  const keepGoing = h(
    'button',
    { class: 'btn big', type: 'button', on: { click: () => o.onKeepGoing() } },
    'False alarm, keep going',
  );

  const panel = h(
    'section',
    {
      class: `alert${reduced ? ' reduced' : ''}`,
      role: 'alertdialog',
      'aria-modal': 'true',
      'aria-labelledby': 'alert-title',
      'aria-describedby': 'alert-why',
    },
    h(
      'div',
      {},
      h('div', { class: 'eyebrow' }, 'Pause for a moment'),
      h('h2', { id: 'alert-title', tabindex: '-1' }, title),
      h('p', { class: 'why', id: 'alert-why' }, "That's exactly what pressure calls are built to do."),
      h(
        'ul',
        { class: 'do' },
        h('li', {}, em('🔢'), "Don't read out any code."),
        h('li', {}, em('💸'), "Don't move any money."),
        h('li', {}, em('💳'), 'Hang up and call the number on the back of your card.'),
      ),
      h('div', { class: 'row' }, hungUp, keepGoing),
    ),
    h(
      'div',
      { class: 'breathe' },
      h('div', { class: 'orb-wrap' }, orb, h('div', { class: 'orb-label', 'aria-live': 'off' }, phase, count)),
      cycle,
      h(
        'div',
        { class: 'now-pulse', role: 'status', 'aria-live': 'off' },
        h('span', { class: 'muted' }, 'Your pulse now'),
        nowNum,
        h('span', { class: 'muted' }, 'bpm'),
        nowDelta,
      ),
    ),
  );

  const el = h('div', { class: 'overlay' }, panel);

  // Paced breathing loop. With reduced motion the orb stays still and the countdown leads.
  let cycleIndex = 0;
  let phaseIndex = 0;
  let left = 0;
  let timer = 0;
  const enterPhase = () => {
    const p = BREATH_PHASES[phaseIndex]!;
    left = p.seconds;
    phase.textContent = p.name;
    count.textContent = String(left);
    if (!reduced) {
      orb.style.transitionDuration = p.name === 'Hold' ? '0s' : `${p.seconds}s`;
      orb.style.transform = `scale(${p.scale})`;
    }
  };
  const step = () => {
    left -= 1;
    if (left > 0) {
      count.textContent = String(left);
      return;
    }
    phaseIndex += 1;
    if (phaseIndex >= BREATH_PHASES.length) {
      phaseIndex = 0;
      cycleIndex += 1;
      if (cycleIndex >= BREATH_CYCLES) {
        window.clearInterval(timer);
        phase.textContent = 'Nicely done';
        count.textContent = '✓';
        cycle.textContent = 'Take your time. You can hang up now.';
        if (!reduced) {
          orb.style.transitionDuration = '2s';
          orb.style.transform = 'scale(0.75)';
        }
        return;
      }
      cycle.textContent = `Cycle ${cycleIndex + 1} of ${BREATH_CYCLES}`;
    }
    enterPhase();
  };
  // Let the slide-in settle before the first inhale.
  const startTimer = window.setTimeout(() => {
    enterPhase();
    timer = window.setInterval(step, 1000);
  }, 700);

  const showPulse = (v: number | null) => {
    now.set(v);
    if (v != null && o.baseline.pulse != null) {
      nowDelta.textContent = `(${signed(Math.round(v - o.baseline.pulse))} vs calm)`;
    }
  };
  showPulse(o.latestPulse);

  // Keep keyboard focus inside the dialog.
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      o.onKeepGoing();
    } else if (e.key === 'Tab') {
      const items = [hungUp, keepGoing];
      const i = items.indexOf(document.activeElement as HTMLButtonElement);
      e.preventDefault();
      const next = e.shiftKey ? (i <= 0 ? items.length - 1 : i - 1) : (i + 1) % items.length;
      items[next]!.focus();
    }
  };
  document.addEventListener('keydown', onKey);
  queueMicrotask(() => hungUp.focus());

  return {
    el,
    onSample(s) {
      if (isReliable(s.pulse, DEFAULT_CONFIG.minPulseConfidence)) showPulse(s.pulse.value);
    },
    close() {
      window.clearTimeout(startTimer);
      window.clearInterval(timer);
      document.removeEventListener('keydown', onKey);
      el.remove();
    },
  };
}
