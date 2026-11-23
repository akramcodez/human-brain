import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { atrophy, partScale, recall } from '../../src/sim/alzheimer';
import { SeizureField, isCortexNode, pinkNoise, seeded } from '../../src/sim/epilepsy';
import { blockProbability, blocked, travelTime, velocityFactor } from '../../src/sim/ms';
import { parkinson } from '../../src/sim/parkinson';
import { Volume } from '../../src/sim/volume';

const vol = new Volume(
  JSON.parse(readFileSync('public/assets/labels.json', 'utf8')),
  new Uint8Array(readFileSync('public/assets/labels.bin')),
);

describe('parkinson balance model', () => {
  const move = (loss: number, levodopa = false, dbs = false) =>
    parkinson({ loss, levodopa, dbs }).movement;

  it('keeps movement near normal until about 60% loss, then drops steeply', () => {
    expect(move(0)).toBeCloseTo(1, 3);
    expect(move(0.4)).toBeGreaterThan(0.95);
    expect(move(0.6)).toBeGreaterThan(0.8);
    expect(move(0.8)).toBeLessThan(0.3);
    expect(move(0.9)).toBeLessThan(move(0.8));
  });

  it('levodopa and DBS restore movement', () => {
    expect(move(0.8, true)).toBeGreaterThan(move(0.8) + 0.4);
    expect(move(0.8, false, true)).toBeGreaterThan(move(0.8) + 0.4);
  });

  it('tremor appears past 60% loss and DBS damps it', () => {
    const t = (loss: number, levodopa = false, dbs = false) =>
      parkinson({ loss, levodopa, dbs }).tremor;
    expect(t(0.5)).toBe(0);
    expect(t(0.9)).toBeGreaterThan(0.9);
    expect(t(0.9, false, true)).toBeLessThan(0.25);
    expect(t(0.9, true)).toBeLessThan(t(0.9));
  });
});

describe('alzheimer staging', () => {
  it('spreads in Braak order', () => {
    expect(atrophy('parahippocampal_gyrus_l', 1)).toBeGreaterThan(0);
    expect(atrophy('hippocampus_l', 1)).toBe(0);
    expect(atrophy('hippocampus_l', 3)).toBeGreaterThan(0);
    expect(atrophy('angular_gyrus_l', 4)).toBe(0);
    expect(atrophy('angular_gyrus_l', 6)).toBeGreaterThan(0);
    expect(atrophy('precentral_gyrus_l', 5)).toBe(0);
    expect(atrophy('cerebellum_l', 6)).toBe(0);
  });

  it('shrinks the hippocampus to about 70% and enlarges the ventricles to about 1.6', () => {
    expect(partScale('hippocampus_l', 'limbic', 6)).toBeCloseTo(0.7, 5);
    expect(partScale('lateral_ventricle_l', 'ventricles', 6)).toBeCloseTo(1.6, 5);
    expect(partScale('lateral_ventricle_l', 'ventricles', 0)).toBe(1);
  });

  it('recall falls with stage and with delay', () => {
    expect(recall(0, 0)).toBeCloseTo(0.9, 5);
    expect(recall(4, 0)).toBeLessThan(recall(1, 0));
    expect(recall(4, 10)).toBeLessThan(recall(4, 0));
    expect(recall(6, 10)).toBeLessThan(0.2);
  });
});

describe('seizure field', () => {
  const centroids = vol.centroids();
  const nodes = [...centroids].filter(([id]) => isCortexNode(id)).map(([id, c]) => ({ id, c }));
  const run = (generalise: boolean, seconds: number) => {
    const f = new SeizureField(nodes);
    f.setFocus('middle_temporal_gyrus_l');
    f.setGeneralise(generalise);
    f.running = true;
    for (let t = 0; t < seconds; t += 1 / 30) f.step(1 / 30);
    return f;
  };
  const side = (f: SeizureField, s: 'l' | 'r') =>
    f.recruited().filter((i) => f.nodes[i]!.id.endsWith(`_${s}`)).length;

  it('stays quiet without a seizure', () => {
    const f = new SeizureField(nodes);
    f.setFocus('middle_temporal_gyrus_l');
    for (let t = 0; t < 5; t += 1 / 30) f.step(1 / 30);
    expect(f.recruited()).toEqual([]);
  });

  it('starts at the focus and spreads to neighbours over seconds', () => {
    const early = run(false, 1);
    const late = run(false, 12);
    expect(early.recruited().map((i) => early.nodes[i]!.id)).toContain('middle_temporal_gyrus_l');
    expect(side(late, 'l')).toBeGreaterThan(side(early, 'l'));
  });

  it('crosses the corpus callosum only when generalised', () => {
    expect(side(run(false, 15), 'r')).toBe(0);
    expect(side(run(true, 15), 'r')).toBeGreaterThan(0);
  });

  it('shows larger EEG swings over the focus than over the far side', () => {
    const f = run(false, 6);
    const noise = pinkNoise(seeded(1));
    const t3: number[] = [];
    const o2: number[] = [];
    for (let k = 0; k < 90; k++) {
      f.step(1 / 90);
      const s = f.eeg(noise);
      t3.push(s[4]!);
      o2.push(s[7]!);
    }
    const range = (a: number[]) => Math.max(...a) - Math.min(...a);
    expect(range(t3)).toBeGreaterThan(range(o2) * 1.5);
  });
});

describe('multiple sclerosis conduction', () => {
  it('slows and blocks with severity, worse when warm', () => {
    expect(velocityFactor(0)).toBe(1);
    expect(velocityFactor(1)).toBeCloseTo(0.3, 5);
    expect(travelTime(100, 0)).toBeCloseTo(100, 5);
    expect(travelTime(100, 1)).toBeGreaterThan(150);
    expect(blockProbability(0.5, false)).toBeCloseTo(0.25, 5);
    expect(blockProbability(0.5, true)).toBeGreaterThan(0.25);
  });

  it('blocks about the expected share of packets', () => {
    let n = 0;
    for (let c = 0; c < 2000; c++) if (blocked(c, 'cst_l', 0.36)) n++;
    expect(n / 2000).toBeGreaterThan(0.3);
    expect(n / 2000).toBeLessThan(0.42);
  });
});
