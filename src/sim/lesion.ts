import type { Volume } from './volume';

export type Vec3 = readonly [number, number, number];

export interface Sphere {
  /** Centre in scene metres. */
  c: Vec3;
  /** Radius in metres. */
  r: number;
}

/** Streamlines of one tract, each a flat xyz array in scene metres. */
export interface TractLines {
  id: string;
  lines: Float32Array[];
}

export interface Zone {
  /** Absolute x range in mm (distance from the midline). */
  ax?: [number, number];
  /** Superior range in mm. */
  y?: [number, number];
  /** Posterior range in mm. */
  z?: [number, number];
}

export interface Condition extends Zone {
  /** Structure id. */
  s?: string;
  /** Tract id. */
  t?: string;
  /** Minimum fraction hit (0 to 1). */
  f?: number;
  /** Minimum volume hit in mL (structures only). */
  ml?: number;
}

export type PovTag =
  | 'field_l_hemi'
  | 'field_r_hemi'
  | 'field_bitemporal'
  | 'eye_l_blind'
  | 'eye_r_blind'
  | 'weak_l'
  | 'weak_r'
  | 'ataxia_l'
  | 'ataxia_r'
  | 'broca'
  | 'wernicke'
  | 'conduction'
  | 'global_aphasia'
  | 'neglect_l'
  | 'amnesia'
  | 'parkinsonism';

export interface Rule {
  id: string;
  label: string;
  body: string;
  all?: Condition[];
  any?: Condition[];
  none?: Condition[];
  suppresses?: string[];
  pov?: PovTag[];
}

export interface Symptom {
  id: string;
  label: string;
  body: string;
  pov: PovTag[];
}

export interface LesionResult {
  voxels: number;
  ml: number;
  /** Fraction of each structure hit, keyed by id; only structures with at least one voxel. */
  structures: Map<string, number>;
  structureMl: Map<string, number>;
  tracts: Map<string, number>;
}

/** Brain voxels inside any of the spheres, as a flag per voxel. */
export function rasterSpheres(vol: Volume, spheres: readonly Sphere[]): Uint8Array {
  const mask = new Uint8Array(vol.labels.length);
  const list: number[] = [];
  for (const s of spheres) {
    list.length = 0;
    for (const v of vol.sphere(s.c, s.r, list)) mask[v] = 1;
  }
  return mask;
}

function tractFraction(vol: Volume, mask: Uint8Array, tract: TractLines): number {
  if (!tract.lines.length) return 0;
  const step = vol.meta.voxel * 0.5;
  let hit = 0;
  for (const line of tract.lines) {
    let crossed = false;
    for (let k = 0; k + 3 < line.length && !crossed; k += 3) {
      const dx = line[k + 3]! - line[k]!;
      const dy = line[k + 4]! - line[k + 1]!;
      const dz = line[k + 5]! - line[k + 2]!;
      const n = Math.max(1, Math.ceil(Math.hypot(dx, dy, dz) / step));
      for (let i = 0; i <= n; i++) {
        const v = vol.voxelOf(
          line[k]! + (dx * i) / n,
          line[k + 1]! + (dy * i) / n,
          line[k + 2]! + (dz * i) / n,
        );
        if (v >= 0 && mask[v]) {
          crossed = true;
          break;
        }
      }
    }
    if (crossed) hit++;
  }
  return hit / tract.lines.length;
}

export function analyse(
  vol: Volume,
  mask: Uint8Array,
  tracts: readonly TractLines[],
): LesionResult {
  const hits = new Uint32Array(vol.counts.length);
  let voxels = 0;
  for (let v = 0; v < mask.length; v++) {
    if (!mask[v]) continue;
    const l = vol.labels[v]!;
    if (!l) continue;
    hits[l]!++;
    voxels++;
  }
  const mlPer = vol.meta.voxel ** 3 * 1e6;
  const structures = new Map<string, number>();
  const structureMl = new Map<string, number>();
  vol.meta.ids.forEach((id, i) => {
    const n = hits[i + 1]!;
    if (!n) return;
    structures.set(id, n / vol.counts[i + 1]!);
    structureMl.set(id, n * mlPer);
  });
  const tractHits = new Map<string, number>();
  if (voxels) {
    for (const t of tracts) {
      const f = tractFraction(vol, mask, t);
      if (f > 0) tractHits.set(t.id, f);
    }
  }
  return { voxels, ml: voxels * mlPer, structures, structureMl, tracts: tractHits };
}

function inRange(v: number, range: [number, number] | undefined): boolean {
  return !range || (v >= range[0] && v <= range[1]);
}

function zoneKey(c: Condition): string {
  return `${c.s}|${c.ax ?? ''}|${c.y ?? ''}|${c.z ?? ''}`;
}

/** Evaluates symptom rules against a lesion. Zone conditions count voxels of a structure within mm bounds. */
export class RuleEngine {
  private readonly zoneTotals = new Map<string, number>();
  private readonly vol: Volume;
  readonly rules: readonly Rule[];

  constructor(vol: Volume, rules: readonly Rule[]) {
    this.vol = vol;
    this.rules = rules;
    for (const r of rules) {
      for (const c of [...(r.all ?? []), ...(r.any ?? []), ...(r.none ?? [])]) {
        if (c.s && (c.ax || c.y || c.z)) this.zoneTotals.set(zoneKey(c), -1);
      }
    }
  }

  private inZone(v: number, c: Condition, at: [number, number, number]): boolean {
    this.vol.centre(v, at);
    return (
      inRange(Math.abs(at[0]) * 1000, c.ax) &&
      inRange(at[1] * 1000, c.y) &&
      inRange(at[2] * 1000, c.z)
    );
  }

  private zoneTotal(c: Condition): number {
    const key = zoneKey(c);
    let total = this.zoneTotals.get(key) ?? -1;
    if (total >= 0) return total;
    const label = this.vol.index.get(c.s!) ?? -1;
    const at: [number, number, number] = [0, 0, 0];
    total = 0;
    for (let v = 0; v < this.vol.labels.length; v++) {
      if (this.vol.labels[v] === label && this.inZone(v, c, at)) total++;
    }
    this.zoneTotals.set(key, total);
    return total;
  }

  private holds(c: Condition, mask: Uint8Array, res: LesionResult): boolean {
    const f = c.f ?? 0;
    if (c.t) return (res.tracts.get(c.t) ?? 0) >= Math.max(f, 1e-9);
    if (!c.s) return false;
    if (c.ax || c.y || c.z) {
      const label = this.vol.index.get(c.s) ?? -1;
      const at: [number, number, number] = [0, 0, 0];
      let n = 0;
      for (let v = 0; v < mask.length; v++) {
        if (mask[v] && this.vol.labels[v] === label && this.inZone(v, c, at)) n++;
      }
      if (!n) return false;
      const total = this.zoneTotal(c);
      const ml = n * this.vol.meta.voxel ** 3 * 1e6;
      return (total ? n / total : 0) >= f && ml >= (c.ml ?? 0);
    }
    const frac = res.structures.get(c.s) ?? 0;
    const ml = res.structureMl.get(c.s) ?? 0;
    return frac > 0 && frac >= f && ml >= (c.ml ?? 0);
  }

  evaluate(mask: Uint8Array, res: LesionResult): Symptom[] {
    if (!res.voxels) return [];
    const fired = this.rules.filter((r) => {
      if (r.all && !r.all.every((c) => this.holds(c, mask, res))) return false;
      if (r.any && !r.any.some((c) => this.holds(c, mask, res))) return false;
      if (r.none && r.none.some((c) => this.holds(c, mask, res))) return false;
      return !!(r.all?.length || r.any?.length);
    });
    const suppressed = new Set(fired.flatMap((r) => r.suppresses ?? []));
    return fired
      .filter((r) => !suppressed.has(r.id))
      .map((r) => ({ id: r.id, label: r.label, body: r.body, pov: r.pov ?? [] }));
  }
}
