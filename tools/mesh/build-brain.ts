import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

type Vec3 = [number, number, number];

interface Entry {
  parts?: string[];
  ellipsoid?: { mni: Vec3; radii: Vec3 };
  cylinder?: { mniTop: Vec3; mniBottom: Vec3; radiusTop: number; radiusBottom: number };
  system: string;
  region: string;
}

interface Mesh {
  positions: Float32Array;
  indices: Uint32Array;
}

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const objDir = join(root, 'tools', '.cache', 'bp3d', 'isa_BP3D_4.0_obj_99');
const outFile = join(root, 'public', 'assets', 'brain.glb');
const map = JSON.parse(readFileSync(join(here, 'fma_map.json'), 'utf8')) as Record<string, Entry>;

const TRIANGLE_BUDGET = 300_000;
const MM = 0.001;

// Anterior commissure bounds centre in BodyParts3D millimetres.
const AC_BP: Vec3 = [-0.6468, -103.2904, 1552.9233];
// MNI places the AC at roughly (0, 2, -4); BodyParts3D brain is about 5% smaller than MNI152.
const AC_MNI: Vec3 = [0, 2, -4];
const MNI_SCALE = 0.95;

function bpToThree(x: number, y: number, z: number): Vec3 {
  return [-(x - AC_BP[0]) * MM, (z - AC_BP[2]) * MM, (y - AC_BP[1]) * MM];
}

function mniToThree(p: Vec3): Vec3 {
  const s = MNI_SCALE * MM;
  return [(p[0] - AC_MNI[0]) * s, (p[2] - AC_MNI[2]) * s, -(p[1] - AC_MNI[1]) * s];
}

function parseObj(id: string): Mesh {
  const text = readFileSync(join(objDir, `${id}.obj`), 'utf8');
  const pos: number[] = [];
  const idx: number[] = [];
  for (const line of text.split('\n')) {
    if (line.startsWith('v ')) {
      const [, x, y, z] = line.trim().split(/\s+/);
      pos.push(...bpToThree(Number(x), Number(y), Number(z)));
    } else if (line.startsWith('f ')) {
      const refs = line
        .trim()
        .split(/\s+/)
        .slice(1)
        .map((r) => Number(r.split('/')[0]) - 1);
      for (let i = 1; i + 1 < refs.length; i++) idx.push(refs[0]!, refs[i]!, refs[i + 1]!);
    }
  }
  return { positions: new Float32Array(pos), indices: new Uint32Array(idx) };
}

function concat(meshes: Mesh[]): Mesh {
  const vCount = meshes.reduce((n, m) => n + m.positions.length, 0);
  const iCount = meshes.reduce((n, m) => n + m.indices.length, 0);
  const positions = new Float32Array(vCount);
  const indices = new Uint32Array(iCount);
  let vo = 0;
  let io = 0;
  for (const m of meshes) {
    positions.set(m.positions, vo);
    const base = vo / 3;
    for (let i = 0; i < m.indices.length; i++) indices[io + i] = m.indices[i]! + base;
    vo += m.positions.length;
    io += m.indices.length;
  }
  return { positions, indices };
}

function weld(m: Mesh): Mesh {
  const remap = MeshoptSimplifier.generatePositionRemap(m.positions, 3);
  const used = new Map<number, number>();
  const out: number[] = [];
  const indices = new Uint32Array(m.indices.length);
  for (let i = 0; i < m.indices.length; i++) {
    const src = remap[m.indices[i]!]!;
    let dst = used.get(src);
    if (dst === undefined) {
      dst = out.length / 3;
      used.set(src, dst);
      out.push(m.positions[src * 3]!, m.positions[src * 3 + 1]!, m.positions[src * 3 + 2]!);
    }
    indices[i] = dst;
  }
  return { positions: new Float32Array(out), indices };
}

function simplify(m: Mesh, ratio: number): Mesh {
  if (ratio >= 0.98) return m;
  const target = Math.max(3, Math.floor((m.indices.length * ratio) / 3) * 3);
  const [indices] = MeshoptSimplifier.simplify(m.indices, m.positions, 3, target, 0.01, ['Prune']);
  const [remap, unique] = MeshoptSimplifier.compactMesh(indices);
  const positions = new Float32Array(unique * 3);
  for (let v = 0; v < remap.length; v++) {
    const dst = remap[v]!;
    if (dst === 0xffffffff) continue;
    positions[dst * 3] = m.positions[v * 3]!;
    positions[dst * 3 + 1] = m.positions[v * 3 + 1]!;
    positions[dst * 3 + 2] = m.positions[v * 3 + 2]!;
  }
  return { positions, indices };
}

function normalsAndCurvature(m: Mesh): { normals: Float32Array; curvature: Float32Array } {
  const n = m.positions.length / 3;
  const normals = new Float32Array(n * 3);
  const sum = new Float32Array(n * 3);
  const count = new Float32Array(n);
  const p = m.positions;
  for (let t = 0; t < m.indices.length; t += 3) {
    const a = m.indices[t]!;
    const b = m.indices[t + 1]!;
    const c = m.indices[t + 2]!;
    const e1x = p[b * 3]! - p[a * 3]!;
    const e1y = p[b * 3 + 1]! - p[a * 3 + 1]!;
    const e1z = p[b * 3 + 2]! - p[a * 3 + 2]!;
    const e2x = p[c * 3]! - p[a * 3]!;
    const e2y = p[c * 3 + 1]! - p[a * 3 + 1]!;
    const e2z = p[c * 3 + 2]! - p[a * 3 + 2]!;
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    for (const v of [a, b, c]) {
      normals[v * 3] = normals[v * 3]! + nx;
      normals[v * 3 + 1] = normals[v * 3 + 1]! + ny;
      normals[v * 3 + 2] = normals[v * 3 + 2]! + nz;
    }
    for (const [v, w] of [
      [a, b],
      [b, c],
      [c, a],
    ] as const) {
      for (const [s, d] of [
        [v, w],
        [w, v],
      ] as const) {
        sum[s * 3] = sum[s * 3]! + p[d * 3]!;
        sum[s * 3 + 1] = sum[s * 3 + 1]! + p[d * 3 + 1]!;
        sum[s * 3 + 2] = sum[s * 3 + 2]! + p[d * 3 + 2]!;
        count[s] = count[s]! + 1;
      }
    }
  }
  const raw = new Float32Array(n);
  for (let v = 0; v < n; v++) {
    const l = Math.hypot(normals[v * 3]!, normals[v * 3 + 1]!, normals[v * 3 + 2]!) || 1;
    normals[v * 3] = normals[v * 3]! / l;
    normals[v * 3 + 1] = normals[v * 3 + 1]! / l;
    normals[v * 3 + 2] = normals[v * 3 + 2]! / l;
    const k = count[v] || 1;
    const dx = sum[v * 3]! / k - p[v * 3]!;
    const dy = sum[v * 3 + 1]! / k - p[v * 3 + 1]!;
    const dz = sum[v * 3 + 2]! / k - p[v * 3 + 2]!;
    const len = Math.hypot(dx, dy, dz) || 1e-9;
    // Positive inside sulci (neighbours above the surface), negative on gyral crowns.
    raw[v] = (dx * normals[v * 3]! + dy * normals[v * 3 + 1]! + dz * normals[v * 3 + 2]!) / len;
  }
  const curvature = new Float32Array(n);
  for (let v = 0; v < n; v++) curvature[v] = Math.min(1, Math.max(0, 0.5 + 0.5 * raw[v]!));
  return { normals, curvature };
}

function ellipsoid(centre: Vec3, radii: Vec3): Mesh {
  const c = mniToThree(centre);
  const r: Vec3 = [radii[0] * MNI_SCALE * MM, radii[2] * MNI_SCALE * MM, radii[1] * MNI_SCALE * MM];
  const rings = 14;
  const segs = 22;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const th = (i / rings) * Math.PI;
    for (let j = 0; j <= segs; j++) {
      const ph = (j / segs) * Math.PI * 2;
      pos.push(
        c[0] + r[0] * Math.sin(th) * Math.cos(ph),
        c[1] + r[1] * Math.cos(th),
        c[2] + r[2] * Math.sin(th) * Math.sin(ph),
      );
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * (segs + 1) + j;
      const b = a + segs + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return { positions: new Float32Array(pos), indices: new Uint32Array(idx) };
}

function taperedCylinder(top: Vec3, bottom: Vec3, rTop: number, rBottom: number): Mesh {
  const t = mniToThree(top);
  const b = mniToThree(bottom);
  const rows = 12;
  const segs = 24;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const f = i / rows;
    const r = (rTop + (rBottom - rTop) * f) * MNI_SCALE * MM;
    const cx = t[0] + (b[0] - t[0]) * f;
    const cy = t[1] + (b[1] - t[1]) * f;
    const cz = t[2] + (b[2] - t[2]) * f;
    for (let j = 0; j <= segs; j++) {
      const ph = (j / segs) * Math.PI * 2;
      pos.push(cx + r * Math.cos(ph), cy, cz + r * 0.8 * Math.sin(ph));
    }
  }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * (segs + 1) + j;
      const c = a + segs + 1;
      idx.push(a, c, a + 1, a + 1, c, c + 1);
    }
  }
  return { positions: new Float32Array(pos), indices: new Uint32Array(idx) };
}

await MeshoptSimplifier.ready;
await MeshoptEncoder.ready;

const loaded = new Map<string, Mesh>();
let sourceTris = 0;
for (const [id, entry] of Object.entries(map)) {
  let mesh: Mesh;
  if (entry.parts) mesh = weld(concat(entry.parts.map(parseObj)));
  else if (entry.ellipsoid) mesh = ellipsoid(entry.ellipsoid.mni, entry.ellipsoid.radii);
  else if (entry.cylinder) {
    const c = entry.cylinder;
    mesh = taperedCylinder(c.mniTop, c.mniBottom, c.radiusTop, c.radiusBottom);
  } else throw new Error(`No geometry source for ${id}`);
  sourceTris += mesh.indices.length / 3;
  loaded.set(id, mesh);
}

const ratio = Math.min(1, TRIANGLE_BUDGET / sourceTris);
const doc = new Document();
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({
  method: EXTMeshoptCompression.EncoderMethod.QUANTIZE,
});
const buffer = doc.createBuffer();
const scene = doc.createScene('brain');
const material = doc.createMaterial('tissue');
let outTris = 0;

for (const [id, src] of loaded) {
  const entry = map[id]!;
  const m = entry.parts ? simplify(src, ratio) : src;
  const { normals, curvature } = normalsAndCurvature(m);
  outTris += m.indices.length / 3;
  const prim = doc
    .createPrimitive()
    .setMaterial(material)
    .setIndices(
      doc
        .createAccessor()
        .setType('SCALAR')
        .setArray(m.indices as never)
        .setBuffer(buffer),
    )
    .setAttribute(
      'POSITION',
      doc
        .createAccessor()
        .setType('VEC3')
        .setArray(m.positions as never)
        .setBuffer(buffer),
    )
    .setAttribute(
      'NORMAL',
      doc
        .createAccessor()
        .setType('VEC3')
        .setArray(normals as never)
        .setBuffer(buffer),
    )
    .setAttribute(
      '_CURVATURE',
      doc
        .createAccessor()
        .setType('SCALAR')
        .setArray(curvature as never)
        .setBuffer(buffer),
    );
  const mesh = doc.createMesh(id).addPrimitive(prim);
  const node = doc.createNode(id).setMesh(mesh).setExtras({
    system: entry.system,
    region: entry.region,
    schematic: !entry.parts,
  });
  scene.addChild(node);
}

await doc.transform(
  reorder({ encoder: MeshoptEncoder }),
  quantize({ pattern: /^(POSITION|NORMAL)$/ }),
);

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const glb = await io.writeBinary(doc);
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, glb);
console.log(
  `brain.glb: ${loaded.size} structures, ${sourceTris} -> ${outTris} triangles, ${(glb.byteLength / 1024 / 1024).toFixed(2)} MB`,
);
