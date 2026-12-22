import type { Ctx, ScreenHandle } from '../context';
import { clear, em, h } from '../ui/dom';
import { icons } from '../ui/icons';

export function consentScreen(ctx: Ctx): ScreenHandle {
  const actions = h('div', { class: 'actions' });
  const teleState = h('span', { class: 'tele-state' });
  const teleText = h('p', { class: 'small-print' });

  const renderTelemetry = () => {
    teleState.textContent = ctx.telemetry ? 'ON' : 'OFF';
    teleState.classList.toggle('on', ctx.telemetry);
    teleText.textContent = ctx.telemetry
      ? 'Telemetry is on. The SDK sends Presage technical reports about how the measurement ran. Never video, images, or your pulse and breathing values.'
      : 'Telemetry is off. Turning it on would let the SDK send Presage technical reports about how the measurement ran (device, SDK version, frame rate, error codes). Never video, images, or your pulse and breathing values.';
  };

  const startButton = h(
    'button',
    {
      class: 'btn primary big',
      type: 'button',
      on: {
        click: async () => {
          startButton.setAttribute('disabled', '');
          const ok = await ctx.startCamera();
          startButton.removeAttribute('disabled');
          if (ok) ctx.goCalibration();
        },
      },
    },
    icons.camera(),
    'Start camera',
  );

  const showChoice = () => {
    clear(actions);
    actions.append(
      h(
        'div',
        { class: 'row' },
        startButton,
        h('button', { class: 'btn big ghost', type: 'button', on: { click: showDeclined } }, 'Not now'),
      ),
      h(
        'p',
        { class: 'faint note' },
        ctx.info.simulated
          ? 'Simulated mode: no camera is opened and the numbers are made up.'
          : 'The camera opens only after you press Start camera. You can stop it at any time.',
      ),
    );
  };

  const showDeclined = () => {
    clear(actions);
    const back = h('button', { class: 'btn big', type: 'button', on: { click: showChoice } }, "I'm ready now");
    actions.append(
      h(
        'div',
        { class: 'card', role: 'status' },
        h('h3', {}, em('👌'), 'No problem. Your camera stays off.'),
        h('p', { class: 'muted' }, 'Come back to this screen whenever a call feels off.'),
        h('div', { class: 'row' }, back),
      ),
    );
    back.focus();
  };

  const el = h(
    'div',
    { class: 'screen consent' },
    h(
      'section',
      {},
      h('div', { class: 'eyebrow' }, 'Before we start'),
      h('h1', {}, 'Your pulse knows a pressure call before you do.'),
      h(
        'p',
        { class: 'lead' },
        'Stay Safe Pulse sits on your screen during a suspicious call. With your OK, it watches your own pulse and breathing through your webcam and taps you on the shoulder when they jump, before you read out a code or move money.',
      ),
      actions,
    ),
    h(
      'div',
      { class: 'stack' },
      h(
        'section',
        { class: 'card' },
        h('h3', {}, em('✅'), 'What it measures'),
        h(
          'ul',
          { class: 'clean' },
          h('li', {}, em('💓'), 'Your pulse rate, from your own camera, in real time.'),
          h('li', {}, em('🌬️'), 'Your breathing rate, the same way.'),
          h('li', {}, em('🧍'), 'Only you: the person in front of the camera who said yes.'),
        ),
      ),
      h(
        'section',
        { class: 'card' },
        h('h3', {}, em('🚫'), 'What it never does'),
        h(
          'ul',
          { class: 'clean' },
          h('li', {}, em('🎥'), 'No recording. No video or images are saved or sent.'),
          h('li', {}, em('📤'), 'Your pulse and breathing values are never sent anywhere.'),
          h('li', {}, em('🩺'), 'No medical diagnosis. It only notices changes.'),
          h('li', {}, em('🙅'), 'Not for watching other people. One person, with consent.'),
        ),
      ),
      h(
        'section',
        { class: 'card' },
        h('h3', {}, em('📡'), 'SDK telemetry', teleState),
        teleText,
        h(
          'button',
          { class: 'btn small', type: 'button', on: { click: () => ctx.openSettings() } },
          icons.gear(),
          'Telemetry settings',
        ),
      ),
    ),
  );

  renderTelemetry();
  showChoice();
  queueMicrotask(() => startButton.focus());

  return { el, onSettings: renderTelemetry };
}
