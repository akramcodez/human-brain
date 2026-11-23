import { describe, expect, it } from 'vitest';
import {
  HH,
  drugScale,
  phaseOf,
  phi,
  restingCell,
  stepCell,
  type ChannelScale,
} from '../../src/sim/hh';

const DT = 0.01;

function run(
  ms: number,
  stim: (t: number) => number,
  opts: { tempC?: number; scale?: ChannelScale } = {},
) {
  const c = restingCell();
  let max = -Infinity;
  let spikes = 0;
  let above = false;
  for (let t = 0; t < ms; t += DT) {
    stepCell(c, stim(t), DT, opts.tempC, opts.scale);
    max = Math.max(max, c.v);
    if (!above && c.v > 0) spikes++;
    above = c.v > 0;
  }
  return { c, max, spikes };
}

describe('Hodgkin-Huxley cell', () => {
  it('rests at -65 mV', () => {
    const { c } = run(50, () => 0);
    expect(c.v).toBeGreaterThan(-65.5);
    expect(c.v).toBeLessThan(-64.5);
  });

  it('fires one spike for a 10 uA/cm2, 1 ms pulse', () => {
    const r = run(30, (t) => (t < 1 ? 10 : 0));
    expect(r.spikes).toBe(1);
    expect(r.max).toBeGreaterThan(30);
    expect(r.max).toBeLessThan(45);
  });

  it('stays subthreshold for a 2 uA/cm2, 1 ms pulse', () => {
    expect(run(30, (t) => (t < 1 ? 2 : 0)).spikes).toBe(0);
  });

  it('fires repetitively under a steady drive', () => {
    const r = run(500, () => 10);
    const hz = (r.spikes / 500) * 1000;
    expect(hz).toBeGreaterThan(50);
    expect(hz).toBeLessThan(90);
  });

  it('cannot spike under TTX', () => {
    const r = run(100, () => 50, { scale: drugScale('ttx') });
    expect(r.spikes).toBe(0);
    expect(r.max).toBeLessThan(0);
  });

  it('broadens the spike under TEA', () => {
    const width = (scale: ChannelScale) => {
      const c = restingCell();
      let ms = 0;
      for (let t = 0; t < 40; t += DT) {
        stepCell(c, t < 1 ? 10 : 0, DT, 6.3, scale);
        if (c.v > -20) ms += DT;
      }
      return ms;
    };
    expect(width(drugScale('tea'))).toBeGreaterThan(width(drugScale('none')) * 1.5);
  });

  it('reduces sodium more with use under lidocaine', () => {
    expect(drugScale('lidocaine', 1).na).toBeLessThan(drugScale('lidocaine', 0).na);
    expect(drugScale('lidocaine', 0).na).toBeCloseTo(0.35);
  });

  it('scales kinetics with temperature', () => {
    expect(phi(6.3)).toBeCloseTo(1);
    expect(phi(16.3)).toBeCloseTo(3);
  });

  it('labels phases', () => {
    expect(phaseOf(-30, 5, 0)).toBe('depolarisation');
    expect(phaseOf(0, -5, 1)).toBe('repolarisation');
    expect(phaseOf(-72, 0.1, 6)).toBe('hyperpolarisation');
    expect(phaseOf(HH.rest, 0, 100)).toBe('rest');
  });
});
