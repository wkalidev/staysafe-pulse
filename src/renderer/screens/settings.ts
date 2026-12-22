import { PULSE_DELTA_MAX, PULSE_DELTA_MIN } from '../../core/pressure';
import { h } from '../ui/dom';

export interface SettingsOptions {
  pulseDelta: number;
  telemetry: boolean;
  hideCamera: boolean;
  simulated: boolean;
  version: string;
  onPulseDelta(value: number): void;
  onTelemetry(enabled: boolean): Promise<boolean>;
  onHideCamera(hide: boolean): Promise<boolean>;
  onClose(): void;
}

export function settingsDialog(o: SettingsOptions): HTMLDialogElement {
  const deltaOut = h('output', { class: 'mono', for: 'pulse-delta' }, `+${o.pulseDelta} bpm`);
  const ruleText = h('p', { class: 'small-print' });
  const setRule = (v: number) => {
    deltaOut.textContent = `+${v} bpm`;
    ruleText.textContent = `Alert when my pulse stays ${v} bpm above my calm baseline for 10 seconds. Two or more red flags lower this by 5.`;
  };
  setRule(o.pulseDelta);

  const range = h('input', {
    id: 'pulse-delta',
    type: 'range',
    min: PULSE_DELTA_MIN,
    max: PULSE_DELTA_MAX,
    step: 1,
    value: o.pulseDelta,
    'aria-describedby': 'pulse-delta-help',
    on: {
      input: (e) => {
        const v = Number((e.target as HTMLInputElement).value);
        setRule(v);
        o.onPulseDelta(v);
      },
    },
  });
  ruleText.id = 'pulse-delta-help';

  const tele = h('input', {
    id: 'telemetry',
    type: 'checkbox',
    role: 'switch',
    class: 'switch',
    checked: o.telemetry,
    'aria-describedby': 'telemetry-help',
    on: {
      change: async (e) => {
        const box = e.target as HTMLInputElement;
        box.checked = await o.onTelemetry(box.checked);
      },
    },
  });

  const hide = h('input', {
    id: 'hide-camera',
    type: 'checkbox',
    role: 'switch',
    class: 'switch',
    checked: o.hideCamera,
    'aria-describedby': 'hide-camera-help',
    on: {
      change: async (e) => {
        const box = e.target as HTMLInputElement;
        box.checked = await o.onHideCamera(box.checked);
      },
    },
  });

  const close = h('button', { class: 'btn primary', type: 'button', on: { click: () => dlg.close() } }, 'Done');

  const dlg = h(
    'dialog',
    { 'aria-labelledby': 'settings-title' },
    h(
      'div',
      { class: 'dlg' },
      h('h2', { id: 'settings-title' }, '⚙️ Settings'),
      h(
        'div',
        { class: 'setting' },
        h('div', { class: 'top' }, h('label', { for: 'pulse-delta' }, 'Alert sensitivity'), deltaOut),
        range,
        ruleText,
      ),
      h(
        'div',
        { class: 'setting' },
        h('div', { class: 'top' }, h('label', { for: 'hide-camera' }, 'Hide my camera image'), hide),
        h(
          'p',
          { class: 'small-print', id: 'hide-camera-help' },
          'On by default. The self-view shows only the outline, never your image, so screen shares and screenshots stay private. The camera still measures as usual.',
        ),
      ),
      h(
        'div',
        { class: 'setting' },
        h('div', { class: 'top' }, h('label', { for: 'telemetry' }, 'Share SDK telemetry with Presage'), tele),
        h(
          'div',
          { class: 'small-print', id: 'telemetry-help' },
          h('p', {}, 'Off by default. If you turn it on, the SmartSpectra SDK sends Presage short technical reports:'),
          h(
            'ul',
            {},
            h('li', {}, 'SDK version, operating system, device model and processor type.'),
            h('li', {}, 'How the session ran: frame rate, timings, how often lighting or motion tips showed, error codes.'),
            h('li', {}, 'Device check reports, which can include free-text technical messages.'),
          ),
          h(
            'p',
            {},
            'It never sends video, images, or your pulse and breathing values. Reports are tied to the API key, so they are not anonymous. Takes effect the next time the camera starts.',
          ),
        ),
      ),
      h(
        'p',
        { class: 'faint' },
        `Stay Safe Pulse ${o.version}${o.simulated ? ' · simulated data' : ''} · Nothing you do here is saved to disk.`,
      ),
      h('div', { class: 'row' }, close),
    ),
  );
  dlg.addEventListener('close', () => {
    o.onClose();
    dlg.remove();
  });
  return dlg;
}
