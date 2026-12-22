import { h, s } from './dom';

export interface Ring {
  el: HTMLElement;
  center: HTMLElement;
  set(progress: number): void;
  /** Spinning "working on it" state, before progress can be counted. */
  setWaiting(on: boolean): void;
}

/** Circular progress ring, 0..1. */
export function progressRing(label: string): Ring {
  const bar = s('circle', {
    class: 'bar',
    cx: 60,
    cy: 60,
    r: 52,
    fill: 'none',
    'stroke-width': 9,
    pathLength: 100,
    'stroke-dasharray': 100,
    'stroke-dashoffset': 100,
  });
  const center = h('div', { class: 'center' });
  const el = h(
    'div',
    { class: 'ring', role: 'progressbar', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100 },
    s(
      'svg',
      { viewBox: '0 0 120 120', 'aria-hidden': 'true' },
      s('circle', { class: 'track', cx: 60, cy: 60, r: 52, fill: 'none', 'stroke-width': 9 }),
      s('circle', {
        class: 'scan',
        cx: 60,
        cy: 60,
        r: 52,
        fill: 'none',
        'stroke-width': 9,
        pathLength: 100,
        'stroke-dasharray': '14 86',
      }),
      bar,
    ),
    center,
  );
  return {
    el,
    center,
    set(progress) {
      const pct = Math.round(Math.max(0, Math.min(1, progress)) * 100);
      bar.setAttribute('stroke-dashoffset', String(100 - pct));
      el.setAttribute('aria-valuenow', String(pct));
    },
    setWaiting(on) {
      el.classList.toggle('waiting', on);
      if (on) el.removeAttribute('aria-valuenow');
    },
  };
}
