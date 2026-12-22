import type { Hint } from '../../core/hints';
import { h } from './dom';

export interface HintLine {
  el: HTMLElement;
  set(hint: Hint): void;
}

/** Friendly tip from the SDK's validation status. Polite live region. */
export function hintLine(initial: string): HintLine {
  const icon = h('span', { 'aria-hidden': 'true' }, '⏳');
  const text = h('span', {}, initial);
  const el = h('div', { class: 'hint', role: 'status', 'aria-live': 'polite' }, icon, text);
  return {
    el,
    set(hint) {
      if (text.textContent === hint.text) return;
      icon.textContent = hint.icon;
      text.textContent = hint.text;
      el.className = `hint ${hint.tone}`;
    },
  };
}
