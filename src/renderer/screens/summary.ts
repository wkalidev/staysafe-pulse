import { flagLabel, RED_FLAGS } from '../../core/flags';
import { SCAM_CHECKLIST, formatDuration, peakDelta, signed, summaryText, type SessionSummary } from '../../core/summary';
import type { Ctx, ScreenHandle } from '../context';
import { em, h } from '../ui/dom';
import { icons } from '../ui/icons';

export function summaryScreen(ctx: Ctx, summary: SessionSummary): ScreenHandle {
  const d = peakDelta(summary);
  const copyLabel = h('span', {}, 'Copy summary');
  const copy = h(
    'button',
    {
      class: 'btn big',
      type: 'button',
      on: {
        click: async () => {
          await window.pulse.copyText(summaryText(summary));
          copyLabel.textContent = 'Copied ✓';
          ctx.announce('Summary copied to the clipboard.');
          window.setTimeout(() => (copyLabel.textContent = 'Copy summary'), 2200);
        },
      },
    },
    icons.copy(),
    copyLabel,
  );

  const flags = summary.flags.length
    ? h(
        'ul',
        { class: 'clean' },
        summary.flags.map((id) => h('li', {}, em(RED_FLAGS.find((f) => f.id === id)?.icon ?? '🚩'), flagLabel(id))),
      )
    : h('p', { class: 'muted' }, 'No red flags ticked.');

  const el = h(
    'div',
    { class: 'screen summary' },
    h(
      'header',
      {},
      h('div', { class: 'eyebrow' }, 'Call summary'),
      h('h1', {}, summary.hungUp ? 'You hung up. Good call. 👏' : 'Call ended.'),
      h('p', { class: 'muted' }, 'This summary lives in memory only. It is gone when you close the app. The camera is off.'),
    ),
    h(
      'div',
      { class: 'stats' },
      stat('Duration', formatDuration(summary.endedAt - summary.startedAt), 'min:sec'),
      stat('Calm pulse', summary.baselinePulse == null ? '—' : String(Math.round(summary.baselinePulse)), 'bpm'),
      stat(
        'Highest pulse',
        summary.peakPulse == null ? '—' : String(Math.round(summary.peakPulse)),
        d == null ? 'bpm' : `bpm · ${signed(d)} vs calm`,
        true,
      ),
      stat('Pressure alerts', String(summary.alerts), summary.alerts === 1 ? 'alert' : 'alerts'),
    ),
    h(
      'div',
      { class: 'two-col' },
      h('section', { class: 'card' }, h('h3', {}, em('🚩'), 'Red flags you ticked'), flags),
      h(
        'section',
        { class: 'card' },
        h('h3', {}, em('🛡️'), 'If this was a scam'),
        h(
          'ul',
          { class: 'clean' },
          SCAM_CHECKLIST.map((item) => h('li', {}, em('☑️'), item)),
        ),
      ),
    ),
    h(
      'div',
      { class: 'row' },
      copy,
      h(
        'button',
        {
          class: 'btn primary big',
          type: 'button',
          on: {
            click: async () => {
              if (await ctx.startCamera()) ctx.goCall();
            },
          },
        },
        '📞 Start another call',
      ),
      h('button', { class: 'btn big ghost', type: 'button', on: { click: () => ctx.goCalibration() } }, '↺ Recalibrate'),
    ),
  );
  queueMicrotask(() => copy.focus());
  return { el };
}

function stat(k: string, v: string, sub: string, lime = false): HTMLElement {
  return h(
    'section',
    { class: 'card stat' },
    h('div', { class: 'k' }, k),
    h('div', { class: `v${lime ? ' lime' : ''}` }, v),
    h('div', { class: 's' }, sub),
  );
}
