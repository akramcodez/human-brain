import { describe, expect, it } from 'vitest';
import { Cable, DEFAULT_AXON, layout, velocity } from '../../src/sim/cable';
import { HH, drugScale, type ChannelScale } from '../../src/sim/hh';

const DT = 0.01;

function conduct(
  myelin: boolean,
  opts: { tempC?: number; amp?: number; scale?: ChannelScale } = {},
) {
  const cable = new Cable({ ...DEFAULT_AXON, myelin });
  const params = { tempC: opts.tempC ?? 6.3, scale: opts.scale ?? { na: 1, k: 1 } };
  const ia = cable.indexAt(0.25);
  const ib = cable.indexAt(0.85);
  let ta = -1;
  let tb = -1;
  for (let t = 0; t < 40; t += DT) {
    cable.step(DT, t < 1 ? (opts.amp ?? 10) : 0, params);
    if (ta < 0 && cable.v[ia]! > -20) ta = t;
    if (tb < 0 && cable.v[ib]! > -20) tb = t;
  }
  if (tb < 0) return null;
  return velocity(cable.comps[ia]!.x, ta, cable.comps[ib]!.x, tb);
}

describe('axon cable', () => {
  it('lays out nodes of Ranvier between myelinated internodes', () => {
    const comps = layout(DEFAULT_AXON);
    expect(comps[0]!.soma).toBe(true);
    expect(comps.filter((c) => c.node)).toHaveLength(DEFAULT_AXON.internodes);
    expect(comps.filter((c) => !c.active)).toHaveLength(
      DEFAULT_AXON.internodes * DEFAULT_AXON.segmentsPerInternode,
    );
    expect(layout({ ...DEFAULT_AXON, myelin: false }).every((c) => c.active)).toBe(true);
  });

  it('rests uniformly at -65 mV', () => {
    for (const myelin of [true, false]) {
      const cable = new Cable({ ...DEFAULT_AXON, myelin });
      for (let t = 0; t < 50; t += DT) cable.step(DT, 0, { tempC: 6.3, scale: { na: 1, k: 1 } });
      for (const v of cable.v) expect(Math.abs(v - HH.rest)).toBeLessThan(0.2);
    }
  });

  it('conducts slowly without myelin', () => {
    const v = conduct(false);
    expect(v).not.toBeNull();
    expect(v!).toBeGreaterThan(0.3);
    expect(v!).toBeLessThan(2);
  });

  it('conducts several times faster with myelin', () => {
    const bare = conduct(false)!;
    const myelinated = conduct(true)!;
    expect(myelinated).toBeGreaterThan(3);
    expect(myelinated / bare).toBeGreaterThan(4);
  });

  it('blocks conduction under TTX', () => {
    expect(conduct(true, { amp: 30, scale: drugScale('ttx') })).toBeNull();
    expect(conduct(false, { amp: 30, scale: drugScale('ttx') })).toBeNull();
  });

  it('conducts faster when warmer', () => {
    const cold = conduct(true, { amp: 30 })!;
    const warm = conduct(true, { amp: 30, tempC: 15 })!;
    expect(warm).toBeGreaterThan(cold * 1.1);
  });
});
