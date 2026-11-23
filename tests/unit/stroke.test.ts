import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import symptoms from '../../src/content/symptoms.json';
import { RuleEngine, analyse, type Rule } from '../../src/sim/lesion';
import {
  MAX_CORE,
  affectedMask,
  buildArteryMap,
  coreCount,
  coreFraction,
  neuronsLost,
  territoryOrder,
  type Territory,
} from '../../src/sim/stroke';
import { decodeTractLines } from '../../src/sim/tracts';
import { Volume } from '../../src/sim/volume';

const vol = new Volume(
  JSON.parse(readFileSync('public/assets/labels.json', 'utf8')),
  new Uint8Array(readFileSync('public/assets/labels.bin')),
);
const fibreBin = readFileSync('public/assets/fibres.bin');
const tracts = decodeTractLines(
  JSON.parse(readFileSync('public/assets/fibres.json', 'utf8')),
  fibreBin.buffer.slice(fibreBin.byteOffset, fibreBin.byteOffset + fibreBin.byteLength),
);
const engine = new RuleEngine(vol, symptoms.rules as Rule[]);
const arteries = buildArteryMap(vol);

function signs(terr: Territory, minutes: number, treatedAt: number | null = null): string[] {
  const order = territoryOrder(vol, arteries, terr);
  const mask = affectedMask(vol.labels.length, order, minutes, treatedAt);
  return engine.evaluate(mask, analyse(vol, mask, tracts)).map((s) => s.id);
}

describe('stroke model', () => {
  it('grows the core along a saturating curve', () => {
    expect(coreFraction(0)).toBe(0);
    expect(coreFraction(90)).toBeCloseTo(1 - Math.exp(-1), 6);
    expect(coreFraction(600)).toBeGreaterThan(0.99);
    expect(coreCount(1000, 90, null)).toBe(Math.round(1000 * MAX_CORE * (1 - Math.exp(-1))));
  });

  it('freezes the core and the neuron count at treatment', () => {
    expect(coreCount(1000, 300, 60)).toBe(coreCount(1000, 60, null));
    expect(neuronsLost('lmca', 300, 60)).toBe(neuronsLost('lmca', 60, null));
    expect(neuronsLost('lmca', 60, null)).toBeCloseTo(1.14e8, -6);
    expect(neuronsLost('aca', 10000, null)).toBe(0.5e9);
  });

  it('gives each territory a plausible size on its own side', () => {
    const ml = (t: Territory) =>
      territoryOrder(vol, arteries, t).length * vol.meta.voxel ** 3 * 1e6;
    expect(ml('lmca')).toBeGreaterThan(150);
    expect(ml('rmca')).toBeGreaterThan(150);
    expect(ml('aca')).toBeGreaterThan(30);
    expect(ml('pca')).toBeGreaterThan(30);
    expect(ml('lmca')).toBeGreaterThan(ml('aca'));
    const at: [number, number, number] = [0, 0, 0];
    for (const v of territoryOrder(vol, arteries, 'lmca'))
      expect(vol.centre(v, at)[0]).toBeLessThan(0);
  });

  it('left MCA: right face and arm weakness with aphasia', () => {
    const ids = signs('lmca', 30);
    expect(ids).toContain('weak_r_face_arm');
    expect(ids.some((i) => ['broca', 'wernicke', 'global_aphasia'].includes(i))).toBe(true);
    expect(ids).not.toContain('weak_l_face_arm');
  });

  it('right MCA: left face and arm weakness with left neglect', () => {
    const ids = signs('rmca', 30);
    expect(ids).toContain('weak_l_face_arm');
    expect(ids).toContain('neglect_l');
    expect(ids).not.toContain('broca');
  });

  it('left ACA: right leg weakness', () => {
    const ids = signs('aca', 30);
    expect(ids).toContain('weak_r_leg');
    expect(ids).not.toContain('weak_r_face_arm');
  });

  it('left PCA: right hemianopia', () => {
    expect(signs('pca', 30)).toContain('field_r_hemi');
  });

  it('early treatment leaves fewer signs than late treatment', () => {
    expect(signs('lmca', 200, 5).length).toBeLessThanOrEqual(signs('lmca', 200, 180).length);
  });
});
