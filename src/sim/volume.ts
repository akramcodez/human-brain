export interface VolumeMeta {
  version: number;
  voxel: number;
  min: [number, number, number];
  dims: [number, number, number];
  ids: string[];
}

/** Run-length encoding as (label uint8, run uint16) triples of bytes. */
export function encodeVolume(labels: Uint8Array): Uint8Array {
  const out: number[] = [];
  let i = 0;
  while (i < labels.length) {
    const l = labels[i]!;
    let run = 1;
    while (i + run < labels.length && labels[i + run] === l && run < 65535) run++;
    out.push(l, run & 255, run >> 8);
    i += run;
  }
  return Uint8Array.from(out);
}

export function decodeVolume(bin: Uint8Array, size: number): Uint8Array {
  const labels = new Uint8Array(size);
  let at = 0;
  for (let i = 0; i + 2 < bin.length; i += 3) {
    const run = bin[i + 1]! | (bin[i + 2]! << 8);
    labels.fill(bin[i]!, at, at + run);
    at += run;
  }
  return labels;
}

/** Label volume in scene metres; label 0 is outside the brain, label n is ids[n - 1]. */
export class Volume {
  readonly labels: Uint8Array;
  readonly counts: Uint32Array;
  readonly index = new Map<string, number>();
  readonly meta: VolumeMeta;

  constructor(meta: VolumeMeta, bin: Uint8Array) {
    this.meta = meta;
    const [nx, ny, nz] = meta.dims;
    this.labels = decodeVolume(bin, nx * ny * nz);
    this.counts = new Uint32Array(meta.ids.length + 1);
    for (const l of this.labels) this.counts[l]!++;
    meta.ids.forEach((id, i) => this.index.set(id, i + 1));
  }

  voxelOf(x: number, y: number, z: number): number {
    const { min, voxel, dims } = this.meta;
    const i = Math.floor((x - min[0]) / voxel);
    const j = Math.floor((y - min[1]) / voxel);
    const k = Math.floor((z - min[2]) / voxel);
    if (i < 0 || j < 0 || k < 0 || i >= dims[0] || j >= dims[1] || k >= dims[2]) return -1;
    return i + dims[0] * (j + dims[1] * k);
  }

  labelAt(x: number, y: number, z: number): string | null {
    const v = this.voxelOf(x, y, z);
    const l = v < 0 ? 0 : this.labels[v]!;
    return l ? this.meta.ids[l - 1]! : null;
  }

  centre(v: number, out: [number, number, number] = [0, 0, 0]): [number, number, number] {
    const { min, voxel, dims } = this.meta;
    const i = v % dims[0];
    const j = Math.floor(v / dims[0]) % dims[1];
    const k = Math.floor(v / (dims[0] * dims[1]));
    out[0] = min[0] + (i + 0.5) * voxel;
    out[1] = min[1] + (j + 0.5) * voxel;
    out[2] = min[2] + (k + 0.5) * voxel;
    return out;
  }

  /** Mean voxel centre of every structure, keyed by id. */
  centroids(): Map<string, [number, number, number]> {
    const sum = new Float64Array((this.meta.ids.length + 1) * 3);
    const at: [number, number, number] = [0, 0, 0];
    for (let v = 0; v < this.labels.length; v++) {
      const l = this.labels[v]!;
      if (!l) continue;
      this.centre(v, at);
      sum[l * 3]! += at[0];
      sum[l * 3 + 1]! += at[1];
      sum[l * 3 + 2]! += at[2];
    }
    const out = new Map<string, [number, number, number]>();
    this.meta.ids.forEach((id, i) => {
      const n = this.counts[i + 1]! || 1;
      const l = i + 1;
      out.set(id, [sum[l * 3]! / n, sum[l * 3 + 1]! / n, sum[l * 3 + 2]! / n]);
    });
    return out;
  }

  /** Voxel indices inside a sphere (centre and radius in metres) that belong to the brain. */
  sphere(c: readonly [number, number, number], r: number, out: number[] = []): number[] {
    const { min, voxel, dims } = this.meta;
    const lo = c.map((v, a) => Math.max(0, Math.floor((v - r - min[a]!) / voxel)));
    const hi = c.map((v, a) => Math.min(dims[a]! - 1, Math.floor((v + r - min[a]!) / voxel)));
    const r2 = r * r;
    for (let k = lo[2]!; k <= hi[2]!; k++) {
      const z = min[2] + (k + 0.5) * voxel - c[2];
      for (let j = lo[1]!; j <= hi[1]!; j++) {
        const y = min[1] + (j + 0.5) * voxel - c[1];
        for (let i = lo[0]!; i <= hi[0]!; i++) {
          const x = min[0] + (i + 0.5) * voxel - c[0];
          if (x * x + y * y + z * z > r2) continue;
          const v = i + dims[0] * (j + dims[1] * k);
          if (this.labels[v]) out.push(v);
        }
      }
    }
    return out;
  }
}
