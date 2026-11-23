import type { Volume } from './volume';

export const TERRITORIES = ['lmca', 'rmca', 'aca', 'pca'] as const;
export type Territory = (typeof TERRITORIES)[number];

export const TERRITORY_LABELS: Record<Territory, string> = {
  lmca: 'Left middle cerebral',
  rmca: 'Right middle cerebral',
  aca: 'Left anterior cerebral',
  pca: 'Left posterior cerebral',
};

type Artery = 'aca' | 'mca' | 'pca';
const ARTERY_CODE: Record<Artery, number> = { aca: 1, mca: 2, pca: 3 };

const TERRITORY_DEF: Record<Territory, { artery: Artery; side: -1 | 1; origin: string[] }> = {
  lmca: { artery: 'mca', side: -1, origin: ['putamen', 'insula'] },
  rmca: { artery: 'mca', side: 1, origin: ['putamen', 'insula'] },
  aca: { artery: 'aca', side: -1, origin: ['cingulate_gyrus'] },
  pca: { artery: 'pca', side: -1, origin: ['occipital_lobe'] },
};

export const TAU_MIN = 90;
/** Share of the territory that eventually infarcts without treatment; collaterals save the rest. */
export const MAX_CORE = 0.6;
/** Saver 2006: about 1.9 million neurons per minute in a typical large-vessel stroke. */
export const NEURONS_PER_MIN = 1.9e6;
const NEURON_CAP: Record<Territory, number> = {
  lmca: 1.2e9,
  rmca: 1.2e9,
  aca: 0.5e9,
  pca: 0.6e9,
};
export const TIME_MAX = 360;

const MEDIAL_MM = 18;

function base(id: string): string {
  return id.replace(/_[lr]$/, '');
}

/** Which artery feeds a voxel of a structure, from its name and position (mm, x signed). */
function arteryFor(id: string, ax: number, z: number): Artery | null {
  switch (base(id)) {
    case 'superior_frontal_gyrus':
    case 'cingulate_gyrus':
      return 'aca';
    case 'corpus_callosum':
      return z > 45 ? 'pca' : null;
    case 'orbital_gyri':
      return ax < 15 ? 'aca' : 'mca';
    case 'precentral_gyrus':
    case 'postcentral_gyrus':
      return ax < MEDIAL_MM ? 'aca' : 'mca';
    case 'superior_parietal_lobule':
      return ax < 15 ? 'aca' : 'mca';
    case 'middle_frontal_gyrus':
    case 'inferior_frontal_gyrus':
    case 'insula':
    case 'supramarginal_gyrus':
    case 'angular_gyrus':
    case 'superior_temporal_gyrus':
    case 'wernicke_area':
    case 'posterior_superior_temporal_gyrus':
    case 'middle_temporal_gyrus':
    case 'putamen':
    case 'globus_pallidus':
    case 'caudate':
      return 'mca';
    case 'inferior_temporal_gyrus':
      return z < 15 ? 'mca' : 'pca';
    case 'fusiform_gyrus':
    case 'parahippocampal_gyrus':
    case 'occipital_lobe':
    case 'hippocampus':
    case 'thalamus':
    case 'lgn':
    case 'mgn':
      return 'pca';
    default:
      return null;
  }
}

/**
 * Artery code per voxel (1 ACA, 2 MCA, 3 PCA, 0 none). Named structures are assigned by rule;
 * hemisphere white matter takes the artery of the nearest assigned voxel.
 */
export function buildArteryMap(vol: Volume): Uint8Array {
  const { ids, dims } = vol.meta;
  const [nx, ny] = dims;
  const out = new Uint8Array(vol.labels.length);
  const wm = new Uint8Array(ids.length + 1);
  ids.forEach((id, i) => {
    if (base(id) === 'white_matter') wm[i + 1] = 1;
  });
  const at: [number, number, number] = [0, 0, 0];
  const queue = new Int32Array(vol.labels.length);
  let tail = 0;
  for (let v = 0; v < vol.labels.length; v++) {
    const l = vol.labels[v]!;
    if (!l || wm[l]) continue;
    vol.centre(v, at);
    const a = arteryFor(ids[l - 1]!, Math.abs(at[0]) * 1000, at[2] * 1000);
    if (!a) continue;
    out[v] = ARTERY_CODE[a];
    if (base(ids[l - 1]!) !== 'corpus_callosum') queue[tail++] = v;
  }
  const steps = [1, -1, nx, -nx, nx * ny, -nx * ny];
  for (let head = 0; head < tail; head++) {
    const v = queue[head]!;
    for (const s of steps) {
      const n = v + s;
      if (n < 0 || n >= out.length || out[n] || !wm[vol.labels[n]!]) continue;
      out[n] = out[v]!;
      queue[tail++] = n;
    }
  }
  return out;
}

/** Territory voxels ordered by how early they infarct: nearest the origin structures first. */
export function territoryOrder(vol: Volume, arteries: Uint8Array, terr: Territory): Int32Array {
  const def = TERRITORY_DEF[terr];
  const code = ARTERY_CODE[def.artery];
  const { dims, voxel, min, ids } = vol.meta;
  const [nx, ny] = dims;
  const inTerr = new Uint8Array(arteries.length);
  const origin = new Set(def.origin);
  const queue = new Int32Array(arteries.length);
  let tail = 0;
  let count = 0;
  for (let v = 0; v < arteries.length; v++) {
    if (arteries[v] !== code) continue;
    const i = v % nx;
    const x = min[0] + (i + 0.5) * voxel;
    if (Math.sign(x) !== def.side) continue;
    inTerr[v] = 1;
    count++;
    const l = vol.labels[v]!;
    if (l && origin.has(base(ids[l - 1]!))) {
      inTerr[v] = 2;
      queue[tail++] = v;
    }
  }
  const steps = [1, -1, nx, -nx, nx * ny, -nx * ny];
  for (let head = 0; head < tail; head++) {
    const v = queue[head]!;
    for (const s of steps) {
      const n = v + s;
      if (n < 0 || n >= inTerr.length || inTerr[n] !== 1) continue;
      inTerr[n] = 2;
      queue[tail++] = n;
    }
  }
  if (tail < count) {
    for (let v = 0; v < inTerr.length; v++) if (inTerr[v] === 1) queue[tail++] = v;
  }
  return queue.slice(0, tail);
}

export function coreFraction(minutes: number, tau = TAU_MIN): number {
  return minutes <= 0 ? 0 : 1 - Math.exp(-minutes / tau);
}

/** Minutes of ischaemia that count: time stops at treatment. */
export function effectiveMinutes(minutes: number, treatedAt: number | null): number {
  return treatedAt === null ? minutes : Math.min(minutes, treatedAt);
}

export function coreCount(total: number, minutes: number, treatedAt: number | null): number {
  return Math.round(total * MAX_CORE * coreFraction(effectiveMinutes(minutes, treatedAt)));
}

export function neuronsLost(terr: Territory, minutes: number, treatedAt: number | null): number {
  return Math.min(
    NEURON_CAP[terr],
    NEURONS_PER_MIN * Math.max(0, effectiveMinutes(minutes, treatedAt)),
  );
}

/** Tissue that is not working: the whole territory until treated, then the core only. */
export function affectedMask(
  size: number,
  order: Int32Array,
  minutes: number,
  treatedAt: number | null,
): Uint8Array {
  const mask = new Uint8Array(size);
  const n = treatedAt === null ? order.length : coreCount(order.length, minutes, treatedAt);
  for (let i = 0; i < n; i++) mask[order[i]!] = 1;
  return mask;
}
