import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Mesh,
  NormalBlending,
  ShaderMaterial,
} from 'three';
import type { Theme } from '../app/state';

export interface TractInfo {
  id: string;
  source: 'hcp1065' | 'hand';
  firstLine: number;
  lines: number;
  lengthMm: number;
}

interface FibreMeta {
  min: [number, number, number];
  max: [number, number, number];
  lines: number;
  points: number;
  tracts: TractInfo[];
}

export interface TractPlay {
  start: number;
  end: number;
  reverse: boolean;
}

const vertexShader = /* glsl */ `
  attribute vec3 aTangent;
  attribute float aU;
  attribute float aSide;
  attribute float aSeed;
  uniform float uWidth;
  varying float vU;
  varying float vSide;
  varying float vSeed;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vec3 t = normalize(mat3(modelViewMatrix) * aTangent);
    vec3 n = normalize(cross(t, normalize(-mv.xyz)));
    mv.xyz += n * aSide * uWidth;
    vU = aU;
    vSide = aSide;
    vSeed = aSeed;
    gl_Position = projectionMatrix * mv;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uHot;
  uniform float uBase;
  uniform float uTime;
  uniform float uStart;
  uniform float uEnd;
  uniform float uReverse;
  uniform float uOpacity;
  varying float vU;
  varying float vSide;
  varying float vSeed;
  void main() {
    float edge = 1.0 - abs(vSide);
    float u = mix(vU, 1.0 - vU, uReverse);
    float jitter = vSeed * 3.0;
    float spread = 0.9 + 0.2 * fract(vSeed * 7.13);
    float dur = max(uEnd - uStart, 0.001) * spread;
    float head = (uTime - uStart - jitter) / dur;
    float packet = 0.0;
    float wake = 0.0;
    if (head > -0.1 && uEnd > uStart) {
      float d = (u - head) / 0.05;
      packet = exp(-d * d) * step(head, 1.15);
      float past = uTime - (uStart + jitter + dur);
      float fade = past > 0.0 ? exp(-past / max(dur * 2.0, 4.0)) : 1.0;
      wake = u < head ? exp(-(head - u) * 3.0) * 0.45 * fade : 0.0;
    }
    float glow = packet + wake;
    vec3 color = mix(uColor, uHot, clamp(glow * 1.5, 0.0, 1.0));
    float alpha = (uBase + glow * 0.9) * edge * uOpacity;
    if (alpha < 0.002) discard;
    gl_FragColor = vec4(color, alpha);
  }
`;

const TRACT_COLORS: Record<string, Record<Theme, string>> = {
  projection: { paper: '#b0703a', lab: '#ffb46b' },
  association: { paper: '#3c6fb0', lab: '#7fb2ff' },
  commissural: { paper: '#a2487a', lab: '#ff8fc8' },
  hand: { paper: '#2f8a7e', lab: '#6fe8d6' },
};
const HOT: Record<Theme, string> = { paper: '#d0402a', lab: '#fff1b8' };

const PROJECTION = /^(cst|cbt|or|ar|ml|tr_s|tr_a|f|scp)_/;

function family(t: TractInfo): string {
  if (t.source === 'hand') return 'hand';
  if (t.id === 'cc' || t.id === 'mcp') return 'commissural';
  return PROJECTION.test(t.id) ? 'projection' : 'association';
}

function hashSeed(line: number): number {
  const x = Math.sin(line * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

function ribbon(meta: FibreMeta, starts: Uint32Array, pos: Uint16Array, t: TractInfo) {
  const scale = meta.max.map((v, a) => (v - meta.min[a]!) / 65535);
  let verts = 0;
  let segs = 0;
  for (let l = t.firstLine; l < t.firstLine + t.lines; l++) {
    const n = starts[l + 1]! - starts[l]!;
    verts += n * 2;
    segs += Math.max(0, n - 1);
  }
  const position = new Float32Array(verts * 3);
  const tangent = new Float32Array(verts * 3);
  const u = new Float32Array(verts);
  const side = new Float32Array(verts);
  const seed = new Float32Array(verts);
  const index = new Uint32Array(segs * 6);
  let v = 0;
  let i = 0;
  const p = (k: number, a: number) => meta.min[a]! + pos[k * 3 + a]! * scale[a]!;
  for (let l = t.firstLine; l < t.firstLine + t.lines; l++) {
    const s = starts[l]!;
    const n = starts[l + 1]! - s;
    const lineSeed = hashSeed(l);
    for (let k = 0; k < n; k++) {
      const prev = s + Math.max(0, k - 1);
      const next = s + Math.min(n - 1, k + 1);
      for (const sd of [-1, 1]) {
        for (let a = 0; a < 3; a++) {
          position[v * 3 + a] = p(s + k, a);
          tangent[v * 3 + a] = p(next, a) - p(prev, a);
        }
        u[v] = n > 1 ? k / (n - 1) : 0;
        side[v] = sd;
        seed[v] = lineSeed;
        v++;
      }
      if (k < n - 1) {
        const b = v - 2;
        index.set([b, b + 1, b + 2, b + 1, b + 3, b + 2], i);
        i += 6;
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('aTangent', new BufferAttribute(tangent, 3));
  geometry.setAttribute('aU', new BufferAttribute(u, 1));
  geometry.setAttribute('aSide', new BufferAttribute(side, 1));
  geometry.setAttribute('aSeed', new BufferAttribute(seed, 1));
  geometry.setIndex(new BufferAttribute(index, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

export class Fibres {
  readonly root = new Group();
  readonly tracts = new Map<
    string,
    { info: TractInfo; mesh: Mesh<BufferGeometry, ShaderMaterial> }
  >();
  private readonly time = { value: 0 };
  private opacity = 0;
  private targetOpacity = 0;
  private theme: Theme = 'paper';

  static async load(baseUrl: string): Promise<Fibres> {
    const [meta, bin] = await Promise.all([
      fetch(new URL('fibres.json', baseUrl)).then((r) => {
        if (!r.ok) throw new Error(`fibres.json ${r.status}`);
        return r.json() as Promise<FibreMeta>;
      }),
      fetch(new URL('fibres.bin', baseUrl)).then((r) => {
        if (!r.ok) throw new Error(`fibres.bin ${r.status}`);
        return r.arrayBuffer();
      }),
    ]);
    return new Fibres(meta, bin);
  }

  constructor(meta: FibreMeta, bin: ArrayBuffer) {
    const starts = new Uint32Array(bin, 0, meta.lines + 1);
    const pos = new Uint16Array(bin, (meta.lines + 1) * 4, meta.points * 3);
    this.root.name = 'fibres';
    this.root.visible = false;
    for (const info of meta.tracts) {
      const material = new ShaderMaterial({
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: {
          uColor: { value: new Color() },
          uHot: { value: new Color() },
          uBase: { value: 0.1 },
          uTime: this.time,
          uStart: { value: 0 },
          uEnd: { value: 0 },
          uReverse: { value: 0 },
          uOpacity: { value: 0 },
          uWidth: { value: info.source === 'hand' ? 0.00045 : 0.00028 },
        },
      });
      const mesh = new Mesh(ribbon(meta, starts, pos, info), material);
      mesh.name = info.id;
      mesh.renderOrder = 4;
      mesh.frustumCulled = false;
      this.root.add(mesh);
      this.tracts.set(info.id, { info, mesh });
    }
  }

  lengths(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const [id, t] of this.tracts) out[id] = t.info.lengthMm;
    return out;
  }

  setShown(on: boolean): void {
    this.targetOpacity = on ? 1 : 0;
  }

  setTime(ms: number): void {
    this.time.value = ms;
  }

  play(plays: Map<string, TractPlay>, idleBase: number, activeBase: number): void {
    const hasPlay = plays.size > 0;
    for (const [id, { info, mesh }] of this.tracts) {
      const u = mesh.material.uniforms;
      const play = plays.get(id);
      const idle = info.source === 'hand' ? idleBase * 0.6 : idleBase;
      u.uBase!.value = play ? activeBase : hasPlay ? idle * 0.25 : idle;
      u.uStart!.value = play?.start ?? 0;
      u.uEnd!.value = play?.end ?? 0;
      u.uReverse!.value = play?.reverse ? 1 : 0;
    }
  }

  setTheme(theme: Theme): void {
    this.theme = theme;
    for (const { info, mesh } of this.tracts.values()) {
      const u = mesh.material.uniforms;
      (u.uColor!.value as Color).set(TRACT_COLORS[family(info)]![theme]);
      (u.uHot!.value as Color).set(HOT[theme]);
      mesh.material.blending = theme === 'lab' ? AdditiveBlending : NormalBlending;
      mesh.material.needsUpdate = true;
    }
  }

  update(dt: number): void {
    const k = 1 - Math.pow(2, -dt / (this.targetOpacity ? 0.15 : 0.06));
    this.opacity += (this.targetOpacity - this.opacity) * k;
    if (Math.abs(this.opacity - this.targetOpacity) < 0.002) this.opacity = this.targetOpacity;
    this.root.visible = this.opacity > 0.001;
    const scale = this.theme === 'lab' ? 1 : 1.4;
    for (const { mesh } of this.tracts.values())
      mesh.material.uniforms.uOpacity!.value = this.opacity * scale;
  }

  dispose(): void {
    for (const { mesh } of this.tracts.values()) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.root.removeFromParent();
  }
}
