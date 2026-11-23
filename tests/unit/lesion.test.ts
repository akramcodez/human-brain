import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import symptoms from '../../src/content/symptoms.json';
import { RuleEngine, analyse, rasterSpheres, type Rule, type Sphere } from '../../src/sim/lesion';
import { decodeTractLines, tractMidpoint } from '../../src/sim/tracts';
import { Volume } from '../../src/sim/volume';

const meta = JSON.parse(readFileSync('public/assets/labels.json', 'utf8'));
const vol = new Volume(meta, new Uint8Array(readFileSync('public/assets/labels.bin')));
const fibreMeta = JSON.parse(readFileSync('public/assets/fibres.json', 'utf8'));
const fibreBin = readFileSync('public/assets/fibres.bin');
const tracts = decodeTractLines(
  fibreMeta,
  fibreBin.buffer.slice(fibreBin.byteOffset, fibreBin.byteOffset + fibreBin.byteLength),
);
const engine = new RuleEngine(vol, symptoms.rules as Rule[]);

type V3 = [number, number, number];
const mm = (v: number) => v / 1000;

function voxelsOf(id: string, keep: (c: V3) => boolean = () => true): V3[] {
  const label = vol.index.get(id)!;
  const out: V3[] = [];
  for (let v = 0; v < vol.labels.length; v++) {
    if (vol.labels[v] !== label) continue;
    const c = vol.centre(v);
    if (keep(c)) out.push(c);
  }
  return out;
}

function mean(points: V3[]): V3 {
  const s: V3 = [0, 0, 0];
  for (const p of points) for (let a = 0; a < 3; a++) s[a]! += p[a]!;
  return s.map((v) => v / points.length) as V3;
}

/** Voxel of the structure nearest its centroid, so the lesion centre is inside it. */
function inside(id: string, keep?: (c: V3) => boolean): V3 {
  const pts = voxelsOf(id, keep);
  const m = mean(pts);
  let best = pts[0]!;
  let d = Infinity;
  for (const p of pts) {
    const dd = (p[0] - m[0]) ** 2 + (p[1] - m[1]) ** 2 + (p[2] - m[2]) ** 2;
    if (dd < d) {
      d = dd;
      best = p;
    }
  }
  return best;
}

function tract(id: string, at = 0.5): V3 {
  return tractMidpoint(
    tracts.find((t) => t.id === id)!,
    at,
  );
}

function run(spheres: Sphere[]) {
  const mask = rasterSpheres(vol, spheres);
  const res = analyse(vol, mask, tracts);
  return { res, ids: engine.evaluate(mask, res).map((s) => s.id) };
}

function explain(spheres: Sphere[]): string {
  const { res, ids } = run(spheres);
  const top = (m: Map<string, number>) =>
    [...m]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([k, v]) => `${k} ${v.toFixed(2)}`)
      .join(', ');
  return `fired [${ids}] structures {${top(res.structures)}} tracts {${top(res.tracts)}}`;
}

function occipitalPole(id: string): V3 {
  const pts = voxelsOf(id).sort((a, b) => b[2] - a[2]);
  const pole = mean(pts.slice(0, Math.ceil(pts.length * 0.03)));
  return [pole[0], pole[1], pole[2] - mm(8)];
}

function deepWhiteMatter(id: string, keep: (c: V3) => boolean, clear: number): V3 {
  const label = vol.index.get(id)!;
  for (const c of voxelsOf(id, keep)) {
    const near = vol.sphere(c, mm(clear));
    if (near.every((v) => vol.labels[v] === label)) {
      const t = run([{ c, r: mm(3) }]);
      if (!t.res.tracts.size || Math.max(...t.res.tracts.values()) < 0.2) return c;
    }
  }
  throw new Error('no clear white matter');
}

interface Case {
  name: string;
  spheres: () => Sphere[];
  expect: string[];
  not?: string[];
}

const CASES: Case[] = [
  {
    name: '1 left posterior limb of internal capsule, 5 mm',
    spheres: () => [{ c: inside('internal_capsule_l', (c) => c[2] > mm(13)), r: mm(5) }],
    expect: ['weak_r_full'],
    not: ['weak_l_full', 'broca'],
  },
  {
    name: '2 optic chiasm, 4 mm',
    spheres: () => [{ c: inside('optic_chiasm'), r: mm(4) }],
    expect: ['field_bitemporal'],
    not: ['field_l_hemi', 'field_r_hemi', 'eye_l_blind', 'eye_r_blind'],
  },
  {
    name: '3 right optic radiation, 8 mm',
    spheres: () => [{ c: tract('or_r', 0.6), r: mm(8) }],
    expect: ['field_l_hemi'],
    not: ['field_r_hemi'],
  },
  {
    name: '4 left inferior frontal gyrus, 10 mm',
    spheres: () => [{ c: inside('inferior_frontal_gyrus_l'), r: mm(10) }],
    expect: ['broca'],
    not: ['wernicke', 'global_aphasia'],
  },
  {
    name: '5 left posterior superior temporal, 10 mm',
    spheres: () => [{ c: inside('wernicke_area_l'), r: mm(10) }],
    expect: ['wernicke'],
    not: ['broca', 'global_aphasia'],
  },
  {
    name: '6 right inferior parietal, 15 mm',
    spheres: () => {
      const a = mean(voxelsOf('supramarginal_gyrus_r'));
      const b = mean(voxelsOf('angular_gyrus_r'));
      return [{ c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], r: mm(15) }];
    },
    expect: ['neglect_l'],
  },
  {
    name: '7 right cerebellar hemisphere, 12 mm',
    spheres: () => [{ c: inside('cerebellum_r'), r: mm(12) }],
    expect: ['ataxia_r'],
    not: ['ataxia_l'],
  },
  {
    name: '8 both hippocampi, 8 mm each',
    spheres: () => [
      { c: inside('hippocampus_l'), r: mm(8) },
      { c: inside('hippocampus_r'), r: mm(8) },
    ],
    expect: ['amnesia'],
    not: ['memory_verbal', 'memory_spatial'],
  },
  {
    name: '9 left arcuate fasciculus, 6 mm',
    spheres: () => [{ c: tract('af_l'), r: mm(6) }],
    expect: ['conduction'],
    not: ['broca', 'wernicke'],
  },
  {
    name: '10 left occipital pole, 10 mm',
    spheres: () => [{ c: occipitalPole('occipital_lobe_l'), r: mm(10) }],
    expect: ['field_r_hemi'],
    not: ['field_l_hemi'],
  },
  {
    name: '11 left motor strip near the midline (leg area), 8 mm',
    spheres: () => [{ c: inside('precentral_gyrus_l', (c) => Math.abs(c[0]) < mm(14)), r: mm(8) }],
    expect: ['weak_r_leg'],
    not: ['weak_r_face_arm', 'weak_r_full'],
  },
  {
    name: '12 left motor strip, outer side (face and arm), 8 mm',
    spheres: () => [{ c: inside('precentral_gyrus_l', (c) => Math.abs(c[0]) > mm(40)), r: mm(8) }],
    expect: ['weak_r_face_arm'],
    not: ['weak_r_leg', 'weak_r_full'],
  },
  {
    name: '13 left thalamus, 6 mm',
    spheres: () => [{ c: inside('thalamus_l'), r: mm(6) }],
    expect: ['numb_r'],
    not: ['numb_l'],
  },
  {
    name: '14 left optic nerve, 3 mm',
    spheres: () => [{ c: inside('optic_nerve_l'), r: mm(3) }],
    expect: ['eye_l_blind'],
    not: ['field_r_hemi', 'field_l_hemi', 'field_bitemporal'],
  },
  {
    name: '15 left substantia nigra, 4 mm',
    spheres: () => [{ c: inside('substantia_nigra_l'), r: mm(4) }],
    expect: ['parkinsonism_r'],
    not: ['parkinsonism_l'],
  },
  {
    name: '16 body of the corpus callosum, 8 mm',
    spheres: () => [{ c: inside('corpus_callosum', (c) => c[1] > mm(22)), r: mm(8) }],
    expect: ['disconnection'],
  },
  {
    name: '17 left hippocampus only, 8 mm',
    spheres: () => [{ c: inside('hippocampus_l'), r: mm(8) }],
    expect: ['memory_verbal'],
    not: ['amnesia'],
  },
  {
    name: '18 pons, 8 mm',
    spheres: () => [{ c: inside('pons'), r: mm(8) }],
    expect: ['brainstem_pons'],
    not: ['weak_r_full', 'weak_l_full'],
  },
  {
    name: '19 left angular gyrus, 10 mm',
    spheres: () => [{ c: inside('angular_gyrus_l'), r: mm(10) }],
    expect: ['gerstmann'],
    not: ['neglect_l'],
  },
  {
    name: '20 small spot of right frontal white matter, 3 mm',
    spheres: () => [
      { c: deepWhiteMatter('white_matter_r', (c) => c[2] < mm(0) && c[1] > mm(10), 6), r: mm(3) },
    ],
    expect: [],
  },
];

describe('lesion engine', () => {
  it('reports structure fractions and volume', () => {
    const c = inside('thalamus_l');
    const { res } = run([{ c, r: mm(6) }]);
    expect(res.ml).toBeGreaterThan(0.6);
    expect(res.ml).toBeLessThan(1.0);
    expect(res.structures.get('thalamus_l')).toBeGreaterThan(0.05);
  });

  it('finds nothing for a lesion outside the brain', () => {
    const { res, ids } = run([{ c: [0, 0, 0.5], r: mm(10) }]);
    expect(res.voxels).toBe(0);
    expect(ids).toEqual([]);
  });

  for (const k of CASES) {
    it(k.name, () => {
      const spheres = k.spheres();
      const { ids } = run(spheres);
      const why = explain(spheres);
      for (const id of k.expect) expect(ids, why).toContain(id);
      for (const id of k.not ?? []) expect(ids, why).not.toContain(id);
      if (!k.expect.length) expect(ids, why).toEqual([]);
    });
  }
});
