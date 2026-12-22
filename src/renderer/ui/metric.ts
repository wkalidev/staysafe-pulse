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
  /** Dim the card and freeze it with a short note, for a metric not measured this session. */
  setOff(off: boolean, note: string): void;
  /** Keep the last value but dim it, with a short note, while no new reading arrives. */
  setStale(stale: boolean, note: string): void;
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
  let off = false;
  let stale = false;
  let freshDelta: { text: string; up: boolean } = { text: 'Waiting for a reading…', up: false };
  return {
    el,
    setValue: (v) => {
      if (!off) n.set(v);
    },
    setDelta(text, up) {
      if (off) return;
      freshDelta = { text, up };
      if (stale) return;
      delta.textContent = text;
      delta.classList.toggle('up', up);
    },
    setStale(value, note) {
      if (off || value === stale) return;
      stale = value;
      el.classList.toggle('stale', value);
      delta.textContent = value ? note : freshDelta.text;
      delta.classList.toggle('up', !value && freshDelta.up);
    },
    setOff(value, note) {
      if (value === off) return;
      if (value) {
        n.set(null);
        delta.textContent = note;
        delta.classList.remove('up');
        spark.update([]);
      } else {
        delta.textContent = 'Waiting for a reading…';
      }
      off = value;
      el.classList.toggle('off', value);
    },
    setTrend: (values, baseline) => spark.update(values, baseline),
  };
}
