import { describe, expect, it } from 'vitest';
import { POST, Synapse, releaseProbability, type SynapseOptions } from '../../src/sim/synapse';

const DT = 0.01;

function run(opts: Partial<SynapseOptions>, spikes: number[], ms = 400) {
  const s = new Synapse({ transmitter: 'glutamate', pMax: 0.4, seed: 1, ...opts });
  let max = -Infinity;
  let min = Infinity;
  let k = 0;
  for (let t = 0; t < ms; t += DT) {
    while (k < spikes.length && spikes[k]! <= t) {
      s.spike();
      k++;
    }
    s.step(DT);
    max = Math.max(max, s.v);
    min = Math.min(min, s.v);
  }
  return { s, max, min };
}

const train = (n: number, hz: number) => Array.from({ length: n }, (_, i) => 5 + (i * 1000) / hz);
const seeds = Array.from({ length: 30 }, (_, i) => i + 1);

describe('synapse', () => {
  it('raises release probability steeply with calcium', () => {
    expect(releaseProbability(0, 0.4)).toBe(0);
    expect(releaseProbability(2, 0.4)).toBeGreaterThan(releaseProbability(1, 0.4) * 2);
    expect(releaseProbability(100, 0.4)).toBeCloseTo(0.4, 2);
  });

  it('keeps a single glutamate EPSP below threshold', () => {
    for (const seed of seeds) {
      expect(run({ seed }, [5]).max).toBeLessThan(POST.threshold);
    }
  });

  it('sums a fast train past threshold', () => {
    const fired = seeds.filter((seed) => run({ seed }, train(10, 200)).s.postSpikes > 0);
    expect(fired.length).toBeGreaterThanOrEqual(25);
  });

  it('hyperpolarises with GABA', () => {
    const r = run({ transmitter: 'gaba' }, train(5, 50));
    expect(r.min).toBeLessThan(POST.rest - 2);
    expect(r.s.postSpikes).toBe(0);
  });

  it('depresses as the vesicle pool runs down', () => {
    let early = 0;
    let late = 0;
    for (const seed of seeds) {
      const s = new Synapse({ transmitter: 'glutamate', pMax: 0.4, seed });
      for (let i = 0; i < 20; i++) {
        s.spike();
        for (let t = 0; t < 20; t += DT) s.step(DT);
        if (i < 5) early += s.lastRelease;
        if (i >= 15) late += s.lastRelease;
      }
    }
    expect(late).toBeLessThan(early * 0.7);
  });

  it('releases nothing when release probability is zero', () => {
    const r = run({ pMax: 0 }, train(20, 100));
    expect(r.s.totalReleased).toBe(0);
    expect(r.max).toBe(POST.rest);
  });

  it('prolongs serotonin in the cleft under an SSRI', () => {
    const base = run({ transmitter: 'serotonin' }, train(10, 20));
    const ssri = run({ transmitter: 'serotonin', ssri: true }, train(10, 20));
    expect(ssri.max).toBeGreaterThan(base.max);
  });
});
