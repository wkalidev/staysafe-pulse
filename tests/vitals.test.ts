import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ValidationCode } from '../src/core/hints';
import type { Emit, StartOptions, VitalsSource } from '../src/main/source';
import { VitalsController } from '../src/main/vitals';
import type { VitalsEvent } from '../src/shared/ipc';

/** Stand-in for the SDK: records starts and lets the test emit events. */
class FakeSource implements VitalsSource {
  starts: StartOptions[] = [];
  stops = 0;
  active = false;
  constructor(readonly emit: Emit) {}
  async start(o: StartOptions) {
    this.starts.push(o);
    this.active = true;
    this.emit({ type: 'status', status: 'starting' });
  }
  async stop() {
    this.stops++;
    this.active = false;
    this.emit({ type: 'status', status: 'stopping' });
    this.emit({ type: 'status', status: 'idle' });
  }
}

function setup() {
  const sent: VitalsEvent[] = [];
  let src!: FakeSource;
  const c = new VitalsController((emit) => (src = new FakeSource(emit)), (e) => sent.push(e), { fallbackAfterMs: 20_000 });
  return { c, sent, src: () => src };
}

describe('VitalsController pulse-only fallback', () => {
  beforeEach(() => vi.useFakeTimers({ now: 0 }));
  afterEach(() => vi.useRealTimers());

  it('restarts with cardio metrics only after 20 s without breathing, as one quiet session', async () => {
    const { c, sent, src } = setup();
    await c.start();
    expect(src().starts).toEqual([{ telemetry: false, metrics: 'full' }]);
    src().emit({ type: 'status', status: 'running' });
    src().emit({ type: 'validation', code: ValidationCode.kChestNotVisible, hint: '' });
    await vi.advanceTimersByTimeAsync(19_000);
    expect(src().starts).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1_500);
    expect(src().stops).toBe(1);
    expect(src().starts.at(-1)).toEqual({ telemetry: false, metrics: 'pulse' });
    const tail = sent.slice(sent.findIndex((e) => e.type === 'mode'));
    expect(tail[0]).toEqual({ type: 'mode', mode: 'pulse' });
    // The stop and restart in between are hidden from the window...
    expect(tail.filter((e) => e.type === 'status')).toEqual([]);
    // ...until the new session runs.
    src().emit({ type: 'status', status: 'starting' });
    src().emit({ type: 'status', status: 'running' });
    expect(sent.at(-1)).toEqual({ type: 'status', status: 'running' });
  });

  it('does not fall back once breathing arrived', async () => {
    const { c, src } = setup();
    await c.start();
    src().emit({ type: 'status', status: 'running' });
    src().emit({ type: 'validation', code: ValidationCode.kOk, hint: '' });
    src().emit({ type: 'sample', sample: { t: 1, pulse: null, breathing: { value: 9, confidence: 10 }, hrv: null } });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(src().starts).toHaveLength(1);
  });

  it('never forwards the source idle; reports its own idle with a reason on stop', async () => {
    const { c, sent } = setup();
    await c.start();
    await c.stop('user');
    const idles = sent.filter((e) => e.type === 'status' && e.status === 'idle');
    expect(idles).toEqual([{ type: 'status', status: 'idle', reason: 'user' }]);
  });

  it('stays stopped when stopped during a switch, and stops polling', async () => {
    const { c, sent, src } = setup();
    await c.start();
    src().emit({ type: 'status', status: 'running' });
    src().emit({ type: 'validation', code: ValidationCode.kOk, hint: '' });
    vi.setSystemTime(25_000);
    src().emit({ type: 'validation', code: ValidationCode.kOk, hint: '' }); // triggers the switch
    await c.stop('ended');
    expect(src().active).toBe(false);
    expect(src().starts).toHaveLength(1);
    expect(sent.at(-1)).toEqual({ type: 'status', status: 'idle', reason: 'ended' });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(src().starts).toHaveLength(1);
  });

  it('starts again in full mode after a pulse-only session', async () => {
    const { c, src } = setup();
    await c.start();
    src().emit({ type: 'status', status: 'running' });
    src().emit({ type: 'validation', code: ValidationCode.kOk, hint: '' });
    await vi.advanceTimersByTimeAsync(21_000);
    expect(src().starts.at(-1)?.metrics).toBe('pulse');
    await c.stop('user');
    await c.start();
    expect(src().starts.at(-1)?.metrics).toBe('full');
  });
});
