import { em, h } from './dom';

/** Shown when the session measures the pulse alone because the chest is out of view. */
export const PULSE_ONLY_NOTE = 'Breathing needs your chest in view – using pulse only';

export interface PulseOnlyNote {
  el: HTMLElement;
  set(on: boolean): void;
}

export function pulseOnlyNote(on: boolean): PulseOnlyNote {
  const el = h('p', { class: 'note-line' }, em('🫁'), h('span', {}, PULSE_ONLY_NOTE));
  const set = (v: boolean) => {
    el.hidden = !v;
  };
  set(on);
  return { el, set };
}
