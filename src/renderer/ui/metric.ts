import { h, em } from './dom';
import { sparkline } from './sparkline';
import { AnimatedNumber } from './tween';

export interface MetricOptions {
  label: string;
  icon: string;
  unit: string;
  color: string;
  hero?: boolean;
  extraClass?: string;
  decimals?: number;
  minSpan?: number;
}

export interface MetricCard {
  el: HTMLElement;
  setValue(value: number | null): void;
  setDelta(text: string, up: boolean): void;
  setTrend(values: readonly number[], baseline?: number | null): void;
}

export function metricCard(o: MetricOptions): MetricCard {
  const num = h('span', { class: 'num' });
  const delta = h('div', { class: 'delta', 'aria-live': 'off' }, 'Waiting for a reading…');
  const spark = sparkline(o.color, `${o.label} trend`, o.minSpan);
  const el = h(
    'section',
    { class: `card metric${o.hero ? ' hero' : ''}${o.extraClass ? ` ${o.extraClass}` : ''}`, 'aria-label': o.label },
    h('div', { class: 'label' }, em(o.icon), o.label),
    h('div', { class: 'value' }, num, h('span', { class: 'unit' }, o.unit)),
    delta,
    spark.el,
  );
  const n = new AnimatedNumber(num, o.decimals ?? 0);
  return {
    el,
    setValue: (v) => n.set(v),
    setDelta(text, up) {
      delta.textContent = text;
      delta.classList.toggle('up', up);
    },
    setTrend: (values, baseline) => spark.update(values, baseline),
  };
}
