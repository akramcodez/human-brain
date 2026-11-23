// Voxelises brain.glb into a label volume for the lesion engine and stroke territories.
// Run: pnpm assets:volume (after assets:brain).
import { writeFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import { BufferAttribute, BufferGeometry, DoubleSide, Matrix4, Ray, Vector3 } from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { encodeVolume } from '../../src/sim/volume.ts';

const VOXEL = 0.0015;
const root = new URL('../../public/assets/', import.meta.url);

await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(new URL('brain.glb', root).pathname);
await doc.transform(dequantize());

interface Part {
  id: string;
  bvh: MeshBVH;
  min: Vector3;
  max: Vector3;
  volume: number;
}

const parts: Part[] = [];
for (const node of doc.getRoot().listNodes()) {
  const mesh = node.getMesh();
  if (!mesh) continue;
  const world = new Matrix4().fromArray(node.getWorldMatrix());
  const prim = mesh.listPrimitives()[0]!;
  const src = prim.getAttribute('POSITION')!;
  const pos = new Float32Array(src.getCount() * 3);
  const v = new Vector3();
  const el: number[] = [];
  for (let i = 0; i < src.getCount(); i++) {
    src.getElement(i, el);
    v.set(el[0]!, el[1]!, el[2]!).applyMatrix4(world);
    pos.set([v.x, v.y, v.z], i * 3);
  }
  const index = Uint32Array.from(prim.getIndices()!.getArray()!);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setIndex(new BufferAttribute(index, 1));
  geo.computeBoundingBox();
  let volume = 0;
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t]! * 3;
    const b = index[t + 1]! * 3;
    const c = index[t + 2]! * 3;
    volume +=
      (pos[a]! * (pos[b + 1]! * pos[c + 2]! - pos[b + 2]! * pos[c + 1]!) -
        pos[a + 1]! * (pos[b]! * pos[c + 2]! - pos[b + 2]! * pos[c]!) +
        pos[a + 2]! * (pos[b]! * pos[c + 1]! - pos[b + 1]! * pos[c]!)) /
      6;
  }
  parts.push({
    id: node.getName(),
    bvh: new MeshBVH(geo),
    min: geo.boundingBox!.min,
    max: geo.boundingBox!.max,
    volume: Math.abs(volume),
  });
}

const min = new Vector3(Infinity, Infinity, Infinity);
const max = new Vector3(-Infinity, -Infinity, -Infinity);
for (const p of parts) {
  min.min(p.min);
  max.max(p.max);
}
min.subScalar(VOXEL);
max.addScalar(VOXEL);
const dims = [0, 1, 2].map((a) =>
  Math.ceil((max.getComponent(a) - min.getComponent(a)) / VOXEL),
) as [number, number, number];
const [nx, ny, nz] = dims;
const labels = new Uint8Array(nx * ny * nz);
const ids = parts.map((p) => p.id);

// Larger parts first so nested smaller structures overwrite them.
const order = [...parts.keys()].sort((a, b) => parts[b]!.volume - parts[a]!.volume);
const ray = new Ray();
const dir = new Vector3(1, 0, 0);
for (const pi of order) {
  const part = parts[pi]!;
  const label = pi + 1;
  const y0 = Math.max(0, Math.floor((part.min.y - min.y) / VOXEL));
  const y1 = Math.min(ny - 1, Math.ceil((part.max.y - min.y) / VOXEL));
  const z0 = Math.max(0, Math.floor((part.min.z - min.z) / VOXEL));
  const z1 = Math.min(nz - 1, Math.ceil((part.max.z - min.z) / VOXEL));
  let filled = 0;
  for (let k = z0; k <= z1; k++) {
    for (let j = y0; j <= y1; j++) {
      const y = min.y + (j + 0.5) * VOXEL;
      const z = min.z + (k + 0.5) * VOXEL;
      ray.origin.set(min.x - 0.01, y, z);
      ray.direction.copy(dir);
      const hits = part.bvh.raycast(ray, DoubleSide).map((h) => h.point.x);
      hits.sort((a, b) => a - b);
      const xs: number[] = [];
      for (const x of hits) if (!xs.length || x - xs.at(-1)! > 1e-6) xs.push(x);
      if (xs.length < 2) continue;
      for (let h = 0; h + 1 < xs.length; h += 2) {
        const i0 = Math.max(0, Math.ceil((xs[h]! - min.x) / VOXEL - 0.5));
        const i1 = Math.min(nx - 1, Math.floor((xs[h + 1]! - min.x) / VOXEL - 0.5));
        for (let i = i0; i <= i1; i++) {
          labels[i + nx * (j + ny * k)] = label;
          filled++;
        }
      }
    }
  }
  const expected = part.volume / VOXEL ** 3;
  if (filled < expected * 0.5) {
    console.warn(`${part.id}: ${filled} voxels, expected about ${Math.round(expected)}`);
  }
}

const counts = new Map<string, number>();
for (const l of labels) if (l) counts.set(ids[l - 1]!, (counts.get(ids[l - 1]!) ?? 0) + 1);
for (const id of ids) if (!counts.get(id)) console.warn(`${id}: no voxels after overlap`);

const bin = encodeVolume(labels);
writeFileSync(new URL('labels.bin', root), bin);
writeFileSync(
  new URL('labels.json', root),
  `${JSON.stringify({ version: 1, voxel: VOXEL, min: min.toArray(), dims, ids }, null, 1)}\n`,
);
console.log(
  `labels: ${dims.join('x')} voxels, ${(bin.byteLength / 1024).toFixed(1)} KB run-length`,
);
