import { s } from './dom';

let uid = 0;

export interface Sparkline {
  el: SVGSVGElement;
  update(values: readonly number[], baseline?: number | null): void;
}

const W = 300;
const H = 64;
const PAD = 4;

/**
 * Small SVG trend line. Draws itself in the first time it has data, then
 * updates in place. A dashed line marks the calm baseline.
 */
export function sparkline(color: string, label: string, minSpan = 10): Sparkline {
  const id = `spark-${++uid}`;
  const line = s('path', { class: 'line', stroke: color, pathLength: '1' });
  const area = s('path', { class: 'area', fill: `url(#${id})` });
  const base = s('line', { class: 'base', x1: 0, x2: W, y1: -10, y2: -10 });
  const el = s(
    'svg',
    { class: 'spark', viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', role: 'img', 'aria-label': label },
    s(
      'defs',
      {},
      s(
        'linearGradient',
        { id, x1: 0, x2: 0, y1: 0, y2: 1 },
        s('stop', { offset: '0%', 'stop-color': color, 'stop-opacity': '0.28' }),
        s('stop', { offset: '100%', 'stop-color': color, 'stop-opacity': '0' }),
      ),
    ),
    area,
    base,
    line,
  );
  let drawn = false;

  return {
    el,
    update(values, baseline) {
      if (values.length < 2) return;
      const all = baseline != null ? [...values, baseline] : [...values];
      let lo = Math.min(...all);
      let hi = Math.max(...all);
      if (hi - lo < minSpan) {
        const mid = (hi + lo) / 2;
        lo = mid - minSpan / 2;
        hi = mid + minSpan / 2;
      }
      const x = (i: number) => (i / (values.length - 1)) * W;
      const y = (v: number) => PAD + (1 - (v - lo) / (hi - lo)) * (H - PAD * 2);
      const d = values.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
      line.setAttribute('d', d);
      area.setAttribute('d', `${d} L${W},${H} L0,${H} Z`);
      if (baseline != null) {
        const by = y(baseline).toFixed(1);
        base.setAttribute('y1', by);
        base.setAttribute('y2', by);
      }
      if (!drawn) {
        drawn = true;
        line.classList.add('draw');
        el.classList.add('ready');
      }
    },
  };
}
