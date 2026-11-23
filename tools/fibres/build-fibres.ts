import { execFileSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

type Vec3 = [number, number, number];
type Line = Vec3[];

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const zipFile = join(root, 'tools', '.cache', 'dl', 'hcp_trk.zip');
const glbFile = join(root, 'public', 'assets', 'brain.glb');
const outBin = join(root, 'public', 'assets', 'fibres.bin');
const outJson = join(root, 'public', 'assets', 'fibres.json');

// Must match tools/mesh/build-brain.ts so fibres and meshes share one frame.
const AC_MNI: Vec3 = [0, 2, -4];
const MNI_SCALE = 0.95;
const MM = 0.001;
const SPACING_MM = 2;
const MAX_PARSE = 4000;

function mniToThree(p: Vec3): Vec3 {
  const s = MNI_SCALE * MM;
  return [(p[0] - AC_MNI[0]) * s, (p[2] - AC_MNI[2]) * s, -(p[1] - AC_MNI[1]) * s];
}

type StartRule = 'top' | 'bottom' | 'anterior' | 'posterior' | 'medial' | 'left';

interface AtlasTract {
  file: string;
  id: string;
  start: StartRule;
  keep: number;
}

const LATERAL: Array<[string, string, StartRule, number]> = [
  ['projection/CST', 'cst', 'top', 44],
  ['projection/CBT', 'cbt', 'top', 24],
  ['projection/OR', 'or', 'anterior', 40],
  ['projection/AR', 'ar', 'medial', 28],
  ['projection/ML', 'ml', 'bottom', 28],
  ['projection/TR_S', 'tr_s', 'bottom', 32],
  ['projection/TR_A', 'tr_a', 'posterior', 24],
  ['projection/F', 'f', 'posterior', 24],
  ['association/AF', 'af', 'posterior', 40],
  ['association/ILF', 'ilf', 'posterior', 36],
  ['association/IFOF', 'ifof', 'posterior', 28],
  ['association/UF', 'uf', 'bottom', 20],
  ['association/SLF2', 'slf2', 'posterior', 24],
  ['association/C_FP', 'c_fp', 'anterior', 24],
  ['association/C_PH', 'c_ph', 'top', 20],
];

const ATLAS: AtlasTract[] = [
  ...LATERAL.flatMap(([file, id, start, keep]) => [
    { file: `${file}_L.trk.gz`, id: `${id}_l`, start, keep },
    { file: `${file}_R.trk.gz`, id: `${id}_r`, start, keep },
  ]),
  { file: 'commissural/CC.trk.gz', id: 'cc', start: 'left', keep: 90 },
  { file: 'cerebellum/MCP.trk.gz', id: 'mcp', start: 'left', keep: 36 },
  { file: 'cerebellum/SCP.trk.gz', id: 'scp', start: 'bottom', keep: 20 },
];

function readTrk(entry: string): Line[] {
  const gz = execFileSync('unzip', ['-p', zipFile, entry], { maxBuffer: 1 << 30 });
  const b = gunzipSync(gz);
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const f32 = (o: number) => dv.getFloat32(o, true);
  if (b.subarray(0, 5).toString() !== 'TRACK') throw new Error(`${entry}: not a TRK file`);
  const vs: Vec3 = [f32(12), f32(16), f32(20)];
  const nScalars = dv.getInt16(36, true);
  const nProps = dv.getInt16(238, true);
  const m: number[] = [];
  for (let k = 0; k < 16; k++) m.push(f32(440 + 4 * k));
  const count = dv.getInt32(988, true);
  const stride = Math.max(1, Math.floor(count / MAX_PARSE));
  const lines: Line[] = [];
  let o = 1000;
  for (let n = 0; o < b.length; n++) {
    const pts = dv.getInt32(o, true);
    o += 4;
    if (n % stride === 0) {
      const line: Line = [];
      for (let p = 0; p < pts; p++) {
        const q = o + p * 4 * (3 + nScalars);
        const v = [f32(q) / vs[0] - 0.5, f32(q + 4) / vs[1] - 0.5, f32(q + 8) / vs[2] - 0.5];
        line.push([
          m[0]! * v[0]! + m[1]! * v[1]! + m[2]! * v[2]! + m[3]!,
          m[4]! * v[0]! + m[5]! * v[1]! + m[6]! * v[2]! + m[7]!,
          m[8]! * v[0]! + m[9]! * v[1]! + m[10]! * v[2]! + m[11]!,
        ]);
      }
      lines.push(line);
    }
    o += pts * 4 * (3 + nScalars) + nProps * 4;
  }
  return lines;
}

const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function lengthOf(line: Line): number {
  let sum = 0;
  for (let i = 1; i < line.length; i++) sum += dist(line[i - 1]!, line[i]!);
  return sum;
}

function resample(line: Line, spacing: number): Line {
  const total = lengthOf(line);
  const n = Math.max(6, Math.round(total / spacing) + 1);
  return resampleCount(line, n);
}

function resampleCount(line: Line, n: number): Line {
  const cum = [0];
  for (let i = 1; i < line.length; i++) cum.push(cum[i - 1]! + dist(line[i - 1]!, line[i]!));
  const total = cum[cum.length - 1]!;
  const out: Line = [];
  let j = 0;
  for (let k = 0; k < n; k++) {
    const s = (k / (n - 1)) * total;
    while (j < cum.length - 2 && cum[j + 1]! < s) j++;
    const a = line[j]!;
    const b = line[j + 1] ?? a;
    const span = cum[j + 1]! - cum[j]! || 1;
    const t = Math.min(1, Math.max(0, (s - cum[j]!) / span));
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
  }
  return out;
}

function startScore(p: Vec3, rule: StartRule): number {
  switch (rule) {
    case 'top':
      return p[2];
    case 'bottom':
      return -p[2];
    case 'anterior':
      return p[1];
    case 'posterior':
      return -p[1];
    case 'medial':
      return -Math.abs(p[0]);
    case 'left':
      return -p[0];
  }
}

function orient(line: Line, rule: StartRule): Line {
  const a = line[0]!;
  const b = line[line.length - 1]!;
  return startScore(a, rule) >= startScore(b, rule) ? line : [...line].reverse();
}

function descriptor(line: Line): number[] {
  return resampleCount(line, 12).flat();
}

function sqDist(a: number[], b: number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += (a[i]! - b[i]!) ** 2;
  return s;
}

function selectLines(lines: Line[], keep: number): Line[] {
  if (lines.length <= keep) return lines;
  const desc = lines.map(descriptor);
  const mean = desc[0]!.map((_, i) => desc.reduce((s, d) => s + d[i]!, 0) / desc.length);
  let first = 0;
  for (let i = 1; i < desc.length; i++) {
    if (sqDist(desc[i]!, mean) < sqDist(desc[first]!, mean)) first = i;
  }
  const seeds = [first];
  const near = desc.map((d) => sqDist(d, desc[first]!));
  const pool = keep * 2;
  while (seeds.length < Math.min(pool, desc.length)) {
    let best = 0;
    for (let i = 1; i < near.length; i++) if (near[i]! > near[best]!) best = i;
    seeds.push(best);
    for (let i = 0; i < near.length; i++)
      near[i] = Math.min(near[i]!, sqDist(desc[i]!, desc[best]!));
  }
  const members = seeds.map(() => [] as number[]);
  for (let i = 0; i < desc.length; i++) {
    let bestSeed = 0;
    let bestD = Infinity;
    for (let s = 0; s < seeds.length; s++) {
      const d = sqDist(desc[i]!, desc[seeds[s]!]!);
      if (d < bestD) {
        bestD = d;
        bestSeed = s;
      }
    }
    members[bestSeed]!.push(i);
  }
  const clusters = members
    .filter((m) => m.length > 0)
    .sort((a, b) => b.length - a.length)
    .slice(0, keep);
  return clusters.map((m) => {
    const c = desc[m[0]!]!.map((_, k) => m.reduce((s, i) => s + desc[i]![k]!, 0) / m.length);
    let best = m[0]!;
    for (const i of m) if (sqDist(desc[i]!, c) < sqDist(desc[best]!, c)) best = i;
    return lines[best]!;
  });
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 0;
}

interface PartBox {
  min: Vec3;
  max: Vec3;
  c: Vec3;
}

async function partBoxes(): Promise<Map<string, PartBox>> {
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.read(glbFile);
  const out = new Map<string, PartBox>();
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const m = node.getWorldMatrix();
    const min: Vec3 = [Infinity, Infinity, Infinity];
    const max: Vec3 = [-Infinity, -Infinity, -Infinity];
    const sum: Vec3 = [0, 0, 0];
    let n = 0;
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION');
      if (!pos) continue;
      const v = [0, 0, 0];
      for (let i = 0; i < pos.getCount(); i++) {
        pos.getElement(i, v);
        const w: Vec3 = [
          m[0] * v[0]! + m[4] * v[1]! + m[8] * v[2]! + m[12],
          m[1] * v[0]! + m[5] * v[1]! + m[9] * v[2]! + m[13],
          m[2] * v[0]! + m[6] * v[1]! + m[10] * v[2]! + m[14],
        ];
        for (let a = 0; a < 3; a++) {
          min[a] = Math.min(min[a]!, w[a]!);
          max[a] = Math.max(max[a]!, w[a]!);
          sum[a] = sum[a]! + w[a]!;
        }
        n++;
      }
    }
    out.set(mesh.getName() || node.getName(), {
      min,
      max,
      c: [sum[0] / n, sum[1] / n, sum[2] / n],
    });
  }
  return out;
}

type At = 'c' | 'top' | 'bottom' | 'front' | 'back' | 'lat' | 'med';

interface Waypoint {
  p: string;
  at?: At;
  off?: Vec3;
}

interface HandTract {
  id: string;
  points: Waypoint[];
  lines?: number;
  spread?: number;
}

const HAND: HandTract[] = [
  {
    id: 'vis_t_{s}',
    points: [
      { p: 'retina_{s}', at: 'back' },
      { p: 'optic_nerve_{s}' },
      { p: 'optic_chiasm', off: [3, 0, 0] },
      { p: 'optic_tract_{s}' },
      { p: 'lgn_{s}' },
    ],
  },
  {
    id: 'vis_n_{s}',
    points: [
      { p: 'retina_{s}', at: 'back' },
      { p: 'optic_nerve_{s}' },
      { p: 'optic_chiasm' },
      { p: 'optic_tract_{o}' },
      { p: 'lgn_{o}' },
    ],
  },
  {
    id: 'dors_{s}',
    points: [
      { p: 'occipital_lobe_{s}', off: [0, 0, 6] },
      { p: 'angular_gyrus_{s}', off: [-6, 0, 4] },
      { p: 'superior_parietal_lobule_{s}' },
    ],
  },
  {
    id: 'pmm_{s}',
    points: [{ p: 'middle_frontal_gyrus_{s}', at: 'back' }, { p: 'precentral_gyrus_{s}' }],
  },
  {
    id: 'lcst_{s}',
    points: [
      { p: 'medulla', at: 'top', off: [-3, 3, 0] },
      { p: 'medulla', at: 'bottom', off: [0, 2, 2] },
      { p: 'spinal_cord', off: [3, 0, 0] },
      { p: 'spinal_cord', at: 'bottom', off: [3, 0, 0] },
    ],
  },
  {
    id: 'acst_{s}',
    points: [
      { p: 'medulla', at: 'top', off: [3, 3, 0] },
      { p: 'medulla', at: 'bottom', off: [2, 3, 0] },
      { p: 'spinal_cord', at: 'bottom', off: [1.5, 3, 0] },
    ],
    lines: 4,
  },
  {
    id: 'dc_{s}',
    points: [
      { p: 'spinal_cord', at: 'bottom', off: [1.5, -3, 0] },
      { p: 'spinal_cord', off: [1.5, -3, 0] },
      { p: 'medulla', at: 'bottom', off: [2, -3, 2] },
      { p: 'medulla', off: [2.5, -3, 0] },
    ],
  },
  {
    id: 'ia_{s}',
    points: [
      { p: 'medulla', off: [2.5, -3, 0] },
      { p: 'medulla', off: [0, 0, 3] },
      { p: 'medulla', at: 'top', off: [-3, 0, 0] },
    ],
  },
  {
    id: 'cn8_{s}',
    points: [
      { p: 'pons', at: 'lat', off: [22, -6, -6] },
      { p: 'pons', at: 'lat', off: [8, -4, -4] },
      { p: 'pons', off: [6, -4, -4] },
    ],
  },
  {
    id: 'tb',
    points: [
      { p: 'pons', off: [-6, -2, -6] },
      { p: 'pons', off: [0, -1, -7] },
      { p: 'pons', off: [6, -2, -6] },
    ],
  },
  {
    id: 'll_{s}',
    points: [
      { p: 'pons', off: [6, -4, -4] },
      { p: 'pons', off: [8, -5, 6] },
      { p: 'inferior_colliculi', off: [3, 0, 0] },
      { p: 'mgn_{s}' },
    ],
  },
  {
    id: 'tham_{s}',
    points: [
      { p: 'mgn_{s}' },
      { p: 'thalamus_{s}', at: 'bottom', off: [4, 0, -2] },
      { p: 'amygdala_{s}' },
    ],
  },
  {
    id: 'cxam_{s}',
    points: [
      { p: 'superior_temporal_gyrus_{s}' },
      { p: 'superior_temporal_gyrus_{s}', at: 'front', off: [-6, 0, -6] },
      { p: 'amygdala_{s}' },
    ],
  },
  {
    id: 'amout_{s}',
    points: [{ p: 'amygdala_{s}' }, { p: 'hypothalamus' }, { p: 'midbrain', off: [0, -2, 0] }],
  },
  {
    id: 'mesl_{s}',
    points: [{ p: 'vta' }, { p: 'hypothalamus', off: [3, 0, 0] }, { p: 'nucleus_accumbens_{s}' }],
  },
  {
    id: 'mesc_{s}',
    points: [
      { p: 'vta' },
      { p: 'nucleus_accumbens_{s}', off: [0, 4, 2] },
      { p: 'orbital_gyri_{s}', off: [0, 0, 10] },
      { p: 'superior_frontal_gyrus_{s}', at: 'front', off: [0, -10, -10] },
    ],
  },
  {
    id: 'nigs_{s}',
    points: [
      { p: 'substantia_nigra_{s}' },
      { p: 'internal_capsule_{s}', off: [0, 0, -4] },
      { p: 'putamen_{s}' },
    ],
  },
  {
    id: 'pp_{s}',
    points: [{ p: 'parahippocampal_gyrus_{s}' }, { p: 'hippocampus_{s}' }],
  },
  {
    id: 'mtt_{s}',
    points: [
      { p: 'mammillary_bodies', off: [2, 0, 0] },
      { p: 'thalamus_{s}', at: 'front' },
    ],
  },
  {
    id: 'atc_{s}',
    points: [{ p: 'thalamus_{s}', at: 'front' }, { p: 'cingulate_gyrus_{s}' }],
  },
  {
    id: 'ia_aff_{s}',
    points: [
      { p: 'spinal_cord', at: 'bottom', off: [30, 10, -40] },
      { p: 'spinal_cord', at: 'bottom', off: [12, -4, -8] },
      { p: 'spinal_cord', at: 'bottom', off: [2, -2, 0] },
    ],
  },
  {
    id: 'ia_eff_{s}',
    points: [
      { p: 'spinal_cord', at: 'bottom', off: [2, 2, 0] },
      { p: 'spinal_cord', at: 'bottom', off: [12, 6, -8] },
      { p: 'spinal_cord', at: 'bottom', off: [30, 14, -40] },
    ],
  },
];

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function catmull(points: Vec3[], perSeg: number): Vec3[] {
  const out: Vec3[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[i + 2] ?? p2;
    for (let k = 0; k < perSeg; k++) {
      const t = k / perSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push(
        [0, 1, 2].map(
          (a) =>
            0.5 *
            (2 * p1[a]! +
              (-p0[a]! + p2[a]!) * t +
              (2 * p0[a]! - 5 * p1[a]! + 4 * p2[a]! - p3[a]!) * t2 +
              (-p0[a]! + 3 * p1[a]! - 3 * p2[a]! + p3[a]!) * t3),
        ) as Vec3,
      );
    }
  }
  out.push(points[points.length - 1]!);
  return out;
}

function handLines(tract: HandTract, side: 'l' | 'r', boxes: Map<string, PartBox>): Line[] {
  const other = side === 'l' ? 'r' : 'l';
  const lat = side === 'l' ? -1 : 1;
  const way = tract.points.map((w): Vec3 => {
    const id = w.p.replace('{s}', side).replace('{o}', other);
    const box = boxes.get(id);
    if (!box) throw new Error(`hand tract ${tract.id}: missing part ${id}`);
    const p: Vec3 = [...box.c];
    const sideX = lat < 0 ? box.min[0] : box.max[0];
    switch (w.at) {
      case 'top':
        p[1] = box.max[1];
        break;
      case 'bottom':
        p[1] = box.min[1];
        break;
      case 'front':
        p[2] = box.min[2];
        break;
      case 'back':
        p[2] = box.max[2];
        break;
      case 'lat':
        p[0] = sideX;
        break;
      case 'med':
        p[0] = lat < 0 ? box.max[0] : box.min[0];
        break;
      default:
        break;
    }
    const off = w.off ?? [0, 0, 0];
    return [p[0] + lat * off[0] * MM, p[1] + off[2] * MM, p[2] - off[1] * MM];
  });
  const rand = rng(tract.id.length * 97 + (side === 'l' ? 1 : 2));
  const n = tract.lines ?? 10;
  const spread = (tract.spread ?? 1.2) * MM;
  const lines: Line[] = [];
  for (let k = 0; k < n; k++) {
    const jittered = way.map((p) => p.map((v) => v + (rand() - 0.5) * 2 * spread) as Vec3);
    const curve = catmull(jittered, 12).map((p) => p.map((v) => v / MM) as Vec3);
    lines.push(resample(curve, SPACING_MM).map((p) => p.map((v) => v * MM) as Vec3));
  }
  return lines;
}

interface Packed {
  id: string;
  source: 'hcp1065' | 'hand';
  lines: Line[];
  lengthMm: number;
}

async function main() {
  if (!existsSync(zipFile)) throw new Error(`missing ${zipFile}`);
  const packed: Packed[] = [];
  for (const t of ATLAS) {
    const raw = readTrk(t.file);
    const lens = raw.map(lengthOf);
    const med = median(lens);
    const long = raw.filter((_, i) => lens[i]! >= 0.6 * med);
    const chosen = selectLines(long, t.keep).map((l) => orient(resample(l, SPACING_MM), t.start));
    const lines = chosen.map((l) => l.map(mniToThree));
    const lengthMm = median(lines.map((l) => lengthOf(l) / (MM * MNI_SCALE)));
    packed.push({ id: t.id, source: 'hcp1065', lines, lengthMm });
    console.log(
      `${t.id.padEnd(8)} ${String(raw.length).padStart(5)} read, ${lines.length} kept, ${lengthMm.toFixed(0)} mm`,
    );
  }
  const boxes = await partBoxes();
  for (const h of HAND) {
    const sides: Array<'l' | 'r'> = h.id.includes('{s}') ? ['l', 'r'] : ['l'];
    for (const side of sides) {
      const lines = handLines(h, side, boxes);
      const id = h.id.replace('{s}', side);
      const lengthMm = median(lines.map((l) => lengthOf(l) / (MM * MNI_SCALE)));
      packed.push({ id, source: 'hand', lines, lengthMm });
    }
  }

  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const t of packed)
    for (const l of t.lines)
      for (const p of l)
        for (let a = 0; a < 3; a++) {
          min[a] = Math.min(min[a]!, p[a]!);
          max[a] = Math.max(max[a]!, p[a]!);
        }
  const totalLines = packed.reduce((s, t) => s + t.lines.length, 0);
  const totalPoints = packed.reduce((s, t) => s + t.lines.reduce((q, l) => q + l.length, 0), 0);
  const starts = new Uint32Array(totalLines + 1);
  const pos = new Uint16Array(totalPoints * 3);
  let line = 0;
  let point = 0;
  const tracts = packed.map((t) => {
    const firstLine = line;
    for (const l of t.lines) {
      starts[line++] = point;
      for (const p of l) {
        for (let a = 0; a < 3; a++) {
          pos[point * 3 + a] = Math.round(((p[a]! - min[a]!) / (max[a]! - min[a]!)) * 65535);
        }
        point++;
      }
    }
    return {
      id: t.id,
      source: t.source,
      firstLine,
      lines: t.lines.length,
      lengthMm: Math.round(t.lengthMm * 10) / 10,
    };
  });
  starts[line] = point;
  const bin = Buffer.concat([Buffer.from(starts.buffer), Buffer.from(pos.buffer)]);
  writeFileSync(outBin, bin);
  writeFileSync(
    outJson,
    `${JSON.stringify(
      {
        version: 1,
        licence:
          'Streamlines derived from the HCP1065 tractography atlas (Yeh 2022), CC BY-SA 4.0. Hand-authored tracts are original.',
        min,
        max,
        lines: totalLines,
        points: totalPoints,
        tracts,
      },
      null,
      1,
    )}\n`,
  );
  console.log(
    `${tracts.length} tracts, ${totalLines} lines, ${totalPoints} points, ${(bin.length / 1024).toFixed(0)} KB`,
  );
}

await main();
