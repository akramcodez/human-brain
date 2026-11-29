import { effect, untracked } from '@preact/signals';
import {
  BoxGeometry,
  BufferAttribute,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DataTexture,
  DynamicDrawUsage,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  LinearFilter,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  RedFormat,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';
import { sim } from '../app/neuron-state';
import { mode, neuronScene, transmitter, type NeuronScene, type Theme } from '../app/state';
import { DEFAULT_AXON, layout } from '../sim/cable';
import { mulberry32, SYNAPSE, type Transmitter } from '../sim/synapse';
import type { Brain } from './brain';
import type { CameraPose } from './director';
import type { Engine } from './engine';

type Pair = Record<Theme, string>;

const COLORS = {
  cell: { paper: '#d9c7b4', lab: '#4a5878' },
  hot: { paper: '#d0402a', lab: '#fff1b8' },
  myelin: { paper: '#f4efe4', lab: '#cfd8f0' },
  lipid: { paper: '#e6cfa8', lab: '#56608a' },
  na: { paper: '#d9822b', lab: '#ffb46b' },
  k: { paper: '#3c6fb0', lab: '#7fb2ff' },
  pump: { paper: '#8a5aa8', lab: '#c79bff' },
  bouton: { paper: '#c9b39c', lab: '#6a7aa8' },
  vesicle: { paper: '#f2e6cf', lab: '#e8ecff' },
  receptor: { paper: '#5a8a6a', lab: '#7fe0b0' },
} satisfies Record<string, Pair>;

const TX_COLORS: Record<Transmitter, Pair> = {
  glutamate: { paper: '#3d9a4a', lab: '#8cff9c' },
  gaba: { paper: '#7a4ab0', lab: '#c49bff' },
  dopamine: { paper: '#c98a12', lab: '#ffd36b' },
  serotonin: { paper: '#c0487a', lab: '#ff8fc8' },
};

const POSES: Record<NeuronScene, CameraPose> = {
  neuron: { yaw: -0.3, pitch: 0.28, distance: 0.42, target: [0, 0, 0.015] },
  membrane: { yaw: -0.5, pitch: 0.35, distance: 0.36, target: [0, 0, 0.015] },
  synapse: { yaw: -0.25, pitch: 0.12, distance: 0.38, target: [0, 0.02, 0.015] },
};

const SUBJECT_ASPECT: Record<NeuronScene, number> = { neuron: 1.6, membrane: 1.6, synapse: 1.6 };

const CENTER = new Vector3(0, 0, 0.015);
const TEX = 256;
const AXON_R = 0.0017;
const ZOOM_MS = 700;

const dummy = new Object3D();
const identity = new Quaternion();

function voltageMaterial(
  volt: DataTexture,
  hot: Color,
  opts: ConstructorParameters<typeof MeshStandardMaterial>[0],
) {
  const material = new MeshStandardMaterial(opts);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uVolt = { value: volt };
    shader.uniforms.uHot = { value: hot };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aU;\nvarying float vU;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvU = aU;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D uVolt;\nuniform vec3 uHot;\nvarying float vU;',
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float heat = smoothstep(0.22, 0.75, texture2D(uVolt, vec2(vU, 0.5)).r);
        diffuseColor.rgb = mix(diffuseColor.rgb, uHot, heat * 0.7);
        totalEmissiveRadiance += uHot * heat * 1.4;`,
      );
  };
  return material;
}

function withU(geometry: BufferGeometry, u: (i: number) => number): BufferGeometry {
  const count = geometry.getAttribute('position').count;
  const data = new Float32Array(count);
  for (let i = 0; i < count; i++) data[i] = u(i);
  geometry.setAttribute('aU', new BufferAttribute(data, 1));
  return geometry;
}

function tube(curve: CatmullRomCurve3, radius: number, segs: number, u0 = 0, u1 = 0) {
  const g = new TubeGeometry(curve, segs, radius, 10, false);
  return withU(g, (i) => u0 + (u1 - u0) * (Math.floor(i / 11) / segs));
}

function subCurve(curve: CatmullRomCurve3, a: number, b: number): CatmullRomCurve3 {
  const pts: Vector3[] = [];
  for (let i = 0; i <= 8; i++) pts.push(curve.getPointAt(a + ((b - a) * i) / 8));
  return new CatmullRomCurve3(pts);
}

function setInstance(mesh: InstancedMesh, i: number, pos: Vector3, scale: number, q?: Quaternion) {
  dummy.position.copy(pos);
  dummy.quaternion.copy(q ?? identity);
  dummy.scale.setScalar(scale);
  dummy.updateMatrix();
  mesh.setMatrixAt(i, dummy.matrix);
}

function hash(i: number): number {
  const x = Math.sin(i * 91.345 + 7.1) * 43758.5453;
  return x - Math.floor(x);
}

/** Procedural pyramidal-style neuron, membrane patch and synapse, driven by the shared model. */
export function installNeuron(engine: Engine, brain: Brain) {
  const stops: Array<() => void> = [];
  const root = new Group();
  root.name = 'neuron';
  root.visible = false;
  root.position.copy(CENTER);
  const materials: Material[] = [];
  const track = <M extends Material>(m: M): M => {
    materials.push(m);
    return m;
  };
  const themed: Array<[MeshStandardMaterial | Color, Pair, 'color' | 'emissive' | 'self']> = [];

  const voltBytes = new Uint8Array(TEX);
  const volt = new DataTexture(voltBytes, TEX, 1, RedFormat);
  volt.magFilter = LinearFilter;
  volt.minFilter = LinearFilter;
  volt.needsUpdate = true;
  const hot = new Color();
  themed.push([hot, COLORS.hot, 'self']);

  // Cell scene
  const cell = new Group();
  root.add(cell);
  const rand = mulberry32(11);
  const cellMat = track(voltageMaterial(volt, hot, { roughness: 0.55, metalness: 0 }));
  themed.push([cellMat, COLORS.cell, 'color']);

  const soma = new Mesh(
    withU(new IcosahedronGeometry(0.011, 4), () => 0),
    cellMat,
  );
  soma.scale.set(1, 1.25, 1);
  soma.position.set(-0.1, 0, 0);
  cell.add(soma);

  const dendrites: CatmullRomCurve3[] = [];
  const grow = (from: Vector3, dir: Vector3, length: number, depth: number) => {
    const pts = [from.clone()];
    const d = dir.clone().normalize();
    for (let i = 1; i <= 4; i++) {
      d.add(new Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.5)).normalize();
      pts.push(pts[i - 1]!.clone().addScaledVector(d, length / 4));
    }
    const curve = new CatmullRomCurve3(pts);
    dendrites.push(curve);
    cell.add(new Mesh(tube(curve, depth === 0 ? 0.0016 : 0.001, 24), cellMat));
    if (depth === 0) {
      for (let b = 0; b < 2; b++) {
        const t = 0.45 + rand() * 0.35;
        const twist = new Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5);
        grow(curve.getPointAt(t), curve.getTangentAt(t).add(twist), length * 0.6, 1);
      }
    }
  };
  const apical = new Vector3(0.1, 1, 0.05);
  grow(soma.position.clone().add(new Vector3(0, 0.012, 0)), apical, 0.1, 0);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + rand() * 0.4;
    const dir = new Vector3(-0.6 + Math.cos(a) * 0.4, -0.5 + Math.sin(a) * 0.6, Math.sin(a * 1.7));
    grow(soma.position.clone().addScaledVector(dir.clone().normalize(), 0.009), dir, 0.06, 0);
  }

  const spineCount = 260;
  const spineMat = track(new MeshStandardMaterial({ roughness: 0.6 }));
  themed.push([spineMat, COLORS.cell, 'color']);
  const spines = new InstancedMesh(new SphereGeometry(0.0008, 6, 4), spineMat, spineCount);
  for (let i = 0; i < spineCount; i++) {
    const curve = dendrites[Math.floor(rand() * dendrites.length)]!;
    const t = 0.15 + rand() * 0.85;
    const p = curve.getPointAt(t);
    const n = new Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize();
    setInstance(spines, i, p.addScaledVector(n, 0.0016), 1);
  }
  cell.add(spines);

  const axonCurve = new CatmullRomCurve3([
    new Vector3(-0.092, -0.004, 0),
    new Vector3(-0.06, -0.012, 0.01),
    new Vector3(-0.01, -0.004, 0.018),
    new Vector3(0.04, -0.016, 0.008),
    new Vector3(0.085, -0.008, -0.004),
    new Vector3(0.11, -0.014, -0.006),
  ]);
  const axonMesh = new Mesh(tube(axonCurve, AXON_R, 360, 0, 1), cellMat);
  cell.add(axonMesh);

  const myelinGroup = new Group();
  const myelinMat = track(new MeshStandardMaterial({ roughness: 0.35, metalness: 0 }));
  themed.push([myelinMat, COLORS.myelin, 'color']);
  const myelinLayout = layout({ ...DEFAULT_AXON, myelin: true });
  const total = myelinLayout.at(-1)!.x + myelinLayout.at(-1)!.lengthUm / 2;
  {
    let start = -1;
    for (const comp of myelinLayout) {
      const a = (comp.x - comp.lengthUm / 2) / total;
      if (!comp.active && start < 0) start = a;
      if (comp.node && start >= 0) {
        const end = a;
        const g = new TubeGeometry(
          subCurve(axonCurve, start + 0.002, end - 0.002),
          24,
          AXON_R * 2,
          12,
        );
        myelinGroup.add(new Mesh(g, myelinMat));
        start = -1;
      }
    }
  }
  cell.add(myelinGroup);

  const boutonMat = track(new MeshStandardMaterial({ roughness: 0.5 }));
  themed.push([boutonMat, COLORS.bouton, 'color']);
  const boutonGlow = new Color();
  const end = axonCurve.getPointAt(1);
  const endDir = axonCurve.getTangentAt(1);
  for (let i = 0; i < 4; i++) {
    const dir = endDir
      .clone()
      .add(new Vector3(0, (i - 1.5) * 0.5, (rand() - 0.5) * 0.8))
      .normalize();
    const tip = end.clone().addScaledVector(dir, 0.016 + rand() * 0.006);
    const curve = new CatmullRomCurve3([end.clone(), end.clone().lerp(tip, 0.5), tip]);
    cell.add(new Mesh(tube(curve, 0.0009, 12, 1, 1), cellMat));
    const bouton = new Mesh(new SphereGeometry(0.0034, 16, 12), boutonMat);
    bouton.position.copy(tip);
    cell.add(bouton);
  }

  // Membrane scene
  const membrane = new Group();
  membrane.visible = false;
  root.add(membrane);
  const lipidMat = track(new MeshStandardMaterial({ roughness: 0.8 }));
  themed.push([lipidMat, COLORS.lipid, 'color']);
  const bilayer = new Group();
  for (const y of [-0.0055, 0.0055]) {
    const leaf = new Mesh(new BoxGeometry(0.28, 0.008, 0.17), lipidMat);
    leaf.position.y = y;
    bilayer.add(leaf);
  }
  membrane.add(bilayer);
  const CH = 12;
  const channelGeo = new CylinderGeometry(0.0055, 0.0055, 0.026, 14, 1, true);
  const capGeo = new CylinderGeometry(0.0062, 0.0062, 0.004, 14);
  const naMat = track(new MeshStandardMaterial({ roughness: 0.4 }));
  const kMat = track(new MeshStandardMaterial({ roughness: 0.4 }));
  themed.push([naMat, COLORS.na, 'color'], [kMat, COLORS.k, 'color']);
  const naBody = new InstancedMesh(channelGeo, naMat, CH);
  const kBody = new InstancedMesh(channelGeo, kMat, CH);
  const naCap = new InstancedMesh(capGeo, naMat, CH);
  const kCap = new InstancedMesh(capGeo, kMat, CH);
  const naPos: Vector3[] = [];
  const kPos: Vector3[] = [];
  for (let i = 0; i < CH * 2; i++) {
    const col = i % 6;
    const row = Math.floor(i / 6);
    const p = new Vector3(-0.105 + col * 0.042 + (row % 2) * 0.021, 0, -0.06 + row * 0.04);
    if (i % 2 === 0) naPos.push(p);
    else kPos.push(p);
  }
  naPos.forEach((p, i) => setInstance(naBody, i, p, 1));
  kPos.forEach((p, i) => setInstance(kBody, i, p, 1));
  membrane.add(naBody, kBody, naCap, kCap);
  const pumpMat = track(new MeshStandardMaterial({ roughness: 0.5 }));
  themed.push([pumpMat, COLORS.pump, 'color']);
  const pump = new Mesh(new BoxGeometry(0.016, 0.03, 0.016), pumpMat);
  pump.position.set(0.11, 0, 0.065);
  membrane.add(pump);

  const ION = 140;
  const ionGeo = new SphereGeometry(0.0022, 8, 6);
  const naIons = new InstancedMesh(ionGeo, naMat, ION);
  const kIons = new InstancedMesh(ionGeo, kMat, ION);
  const ionSeed = Array.from({ length: ION }, (_, i) => [hash(i), hash(i + 300), hash(i + 600)]);
  membrane.add(naIons, kIons);
  const flux: Array<{ kind: 'na' | 'k'; at: Vector3; age: number }> = [];
  const FLUX = 60;
  const naFlux = new InstancedMesh(ionGeo, naMat, FLUX);
  const kFlux = new InstancedMesh(ionGeo, kMat, FLUX);
  membrane.add(naFlux, kFlux);

  // Synapse scene
  const synapse = new Group();
  synapse.visible = false;
  root.add(synapse);
  const boutonBig = new Mesh(
    new SphereGeometry(0.06, 40, 24),
    track(
      new MeshStandardMaterial({
        roughness: 0.6,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      }),
    ),
  );
  themed.push([boutonBig.material as MeshStandardMaterial, COLORS.bouton, 'color']);
  boutonBig.scale.set(1.25, 0.7, 1);
  boutonBig.position.y = 0.068;
  synapse.add(boutonBig);
  const postMat = track(new MeshStandardMaterial({ roughness: 0.7 }));
  themed.push([postMat, COLORS.lipid, 'color']);
  const post = new Mesh(new BoxGeometry(0.26, 0.012, 0.16), postMat);
  post.position.y = -0.008;
  synapse.add(post);
  const vesMat = track(new MeshStandardMaterial({ roughness: 0.3 }));
  themed.push([vesMat, COLORS.vesicle, 'color']);
  const vesicles = new InstancedMesh(new SphereGeometry(0.0075, 16, 12), vesMat, SYNAPSE.pool);
  const vesHome = Array.from({ length: SYNAPSE.pool }, (_, i) => {
    const a = (i / SYNAPSE.pool) * Math.PI * 2;
    const r = 0.018 + (i % 3) * 0.011;
    return new Vector3(Math.cos(a) * r, 0.05 + (i % 2) * 0.016, Math.sin(a) * r * 0.7);
  });
  synapse.add(vesicles);
  const recMat = track(new MeshStandardMaterial({ roughness: 0.4 }));
  themed.push([recMat, COLORS.receptor, 'color']);
  const REC = 9;
  const receptors = new InstancedMesh(new CylinderGeometry(0.004, 0.005, 0.01, 10), recMat, REC);
  for (let i = 0; i < REC; i++) {
    setInstance(
      receptors,
      i,
      new Vector3(-0.04 + (i % 5) * 0.02, 0.002, -0.012 + Math.floor(i / 5) * 0.024),
      1,
    );
  }
  synapse.add(receptors);
  const txMat = track(new MeshStandardMaterial({ roughness: 0.3 }));
  const TXN = 160;
  const txParticles = new InstancedMesh(new SphereGeometry(0.0016, 6, 4), txMat, TXN);
  const txSeed = Array.from({ length: TXN }, (_, i) => [
    hash(i + 900),
    hash(i + 1200),
    hash(i + 1500),
  ]);
  synapse.add(txParticles);
  const fusing: Array<{ slot: number; age: number }> = [];

  for (const mesh of [naCap, kCap, naIons, kIons, naFlux, kFlux, vesicles, txParticles]) {
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
  }

  // State
  const groups: Record<NeuronScene, Group> = { neuron: cell, membrane, synapse };
  const fade: Record<NeuronScene, number> = { neuron: 0, membrane: 0, synapse: 0 };
  let shown = 0;
  let wantShown = 0;
  let lastReleased = sim.synapse.totalReleased;
  let compIndex = new Int32Array(TEX);
  let mapped: unknown = null;
  let txColor: Pair = TX_COLORS.glutamate;
  let currentTheme: Theme = 'paper';

  const remap = () => {
    const comps = sim.cable.comps;
    const len = sim.cable.lengthUm;
    compIndex = new Int32Array(TEX);
    let j = 0;
    for (let i = 0; i < TEX; i++) {
      const x = (i / (TEX - 1)) * len;
      while (j < comps.length - 1 && comps[j + 1]!.x <= x) j++;
      compIndex[i] = j;
    }
    mapped = sim.cable;
  };

  const applyTheme = (t: Theme) => {
    currentTheme = t;
    for (const [target, pair, slot] of themed) {
      if (target instanceof Color) target.set(pair[t]);
      else target[slot === 'emissive' ? 'emissive' : 'color'].set(pair[t]);
    }
    txMat.color.set(txColor[t]);
    txMat.emissive.set(txColor[t]);
    txMat.emissiveIntensity = t === 'lab' ? 0.9 : 0.25;
  };

  stops.push(
    effect(() => {
      txColor = TX_COLORS[transmitter.value];
      applyTheme(currentTheme);
    }),
  );

  const parts = [...brain.parts.values()];
  let entered = false;
  stops.push(
    effect(() => {
      if (mode.value !== 'neuron') {
        wantShown = 0;
        if (entered) {
          for (const p of parts) p.target.glow = 0;
          engine.director.setSubjectAspect();
        }
        entered = false;
        return;
      }
      entered = true;
      let timer: ReturnType<typeof setTimeout> | undefined;
      untracked(() => {
        engine.setOutlined([]);
        const gyrus = brain.parts.get('precentral_gyrus_l');
        for (const p of parts) {
          p.target.glow = p === gyrus ? 0.5 : 0;
          p.target.dim = p === gyrus ? 0 : 0.4;
          p.target.glass = 0;
          p.target.lobe = 0;
          p.target.offset.set(0, 0, 0);
        }
        const reveal = () => {
          for (const p of parts) p.target.visible = 0;
          wantShown = 1;
          engine.director.setSubjectAspect(SUBJECT_ASPECT[neuronScene.peek()]);
          engine.director.glideTo(POSES[neuronScene.peek()]);
        };
        if (gyrus && !engine.director.reducedMotion) {
          const c = gyrus.centroid;
          engine.director.glideTo({ target: [c.x, c.y, c.z], distance: 0.2 });
          timer = setTimeout(reveal, ZOOM_MS);
        } else {
          reveal();
        }
      });
      return () => clearTimeout(timer);
    }),
  );

  stops.push(
    effect(() => {
      const scene = neuronScene.value;
      if (mode.value === 'neuron' && wantShown)
        untracked(() => {
          engine.director.setSubjectAspect(SUBJECT_ASPECT[scene]);
          engine.director.glideTo(POSES[scene]);
        });
    }),
  );

  const tmp = new Vector3();
  const removeLayer = engine.addLayer(
    {
      update(dt, time) {
        const reduced = engine.director.reducedMotion;
        const k = 1 - Math.pow(2, -dt / (reduced ? 0.0001 : 0.15));
        if (wantShown) {
          // The brain and the cell are both opaque, so the cell waits for the brain to dissolve.
          let brainShown = 0;
          for (const p of parts) brainShown = Math.max(brainShown, p.state.visible);
          if (brainShown < 0.08 || reduced) shown += (1 - shown) * k;
        } else if (shown > 0) {
          shown -= dt / (reduced ? 0.0001 : 0.28);
          if (shown < 0.02) shown = 0;
          for (const p of parts) {
            p.state.visible = 0;
            p.mesh.visible = false;
          }
        }
        if (shown > 0.998) shown = 1;
        root.visible = shown > 0;
        if (!root.visible) return;
        root.scale.setScalar(0.3 + 0.7 * shown);
        const scene = neuronScene.peek();
        for (const name of Object.keys(groups) as NeuronScene[]) {
          const target = name === scene ? 1 : 0;
          fade[name] += (target - fade[name]) * k;
          if (Math.abs(fade[name] - target) < 0.002) fade[name] = target;
          const g = groups[name];
          g.visible = fade[name] > 0.01;
          g.scale.setScalar(0.85 + 0.15 * fade[name]);
        }

        if (mapped !== sim.cable) remap();
        const v = sim.cable.v;
        for (let i = 0; i < TEX; i++) {
          const n = Math.min(1, Math.max(0, (v[compIndex[i]!]! + 80) / 130));
          voltBytes[i] = Math.round(n * 255);
        }
        volt.needsUpdate = true;
        myelinGroup.visible = sim.params.myelin;

        const ca = Math.min(1, sim.synapse.ca / 2);
        boutonGlow.set(hot).multiplyScalar(ca * 0.8);
        boutonMat.emissive.copy(boutonGlow);
        (boutonBig.material as MeshStandardMaterial).emissive.copy(boutonGlow);

        const released = sim.synapse.totalReleased - lastReleased;
        lastReleased = sim.synapse.totalReleased;

        if (membrane.visible) {
          const g = sim.midGates();
          const naOpen = g.m ** 3 * g.h;
          const kOpen = g.n ** 4;
          const naCount = Math.round(Math.min(1, naOpen * 2.5) * CH);
          const kCount = Math.round(Math.min(1, kOpen * 1.6) * CH);
          for (let i = 0; i < CH; i++) {
            const na = naPos[i]!;
            const kk = kPos[i]!;
            const naIsOpen = i < naCount;
            const kIsOpen = i < kCount;
            setInstance(naCap, i, tmp.copy(na).setY(naIsOpen ? 0.022 : 0.014), 1);
            setInstance(kCap, i, tmp.copy(kk).setY(kIsOpen ? -0.022 : -0.014), 1);
            if (naIsOpen && flux.length < FLUX && Math.random() < dt * 12) {
              flux.push({ kind: 'na', at: na.clone().setY(0.03), age: 0 });
            }
            if (kIsOpen && flux.length < FLUX && Math.random() < dt * 8) {
              flux.push({ kind: 'k', at: kk.clone().setY(-0.03), age: 0 });
            }
          }
          naCap.instanceMatrix.needsUpdate = true;
          kCap.instanceMatrix.needsUpdate = true;
          for (let i = 0; i < ION; i++) {
            const [a, b, c] = ionSeed[i]!;
            const wob = Math.sin(time * (0.6 + a!) + b! * 6.28) * 0.004;
            setInstance(
              naIons,
              i,
              tmp.set(-0.13 + a! * 0.26 + wob, 0.022 + b! * 0.045, -0.08 + c! * 0.16),
              1,
            );
            setInstance(
              kIons,
              i,
              tmp.set(-0.13 + b! * 0.26 - wob, -0.022 - c! * 0.045, -0.08 + a! * 0.16),
              1,
            );
          }
          naIons.instanceMatrix.needsUpdate = true;
          kIons.instanceMatrix.needsUpdate = true;
          let ni = 0;
          let ki = 0;
          for (let i = flux.length - 1; i >= 0; i--) {
            const f = flux[i]!;
            f.age += dt;
            f.at.y += (f.kind === 'na' ? -1 : 1) * dt * 0.08;
            if (f.age > 0.8) flux.splice(i, 1);
          }
          for (const f of flux) {
            if (f.kind === 'na') setInstance(naFlux, ni++, f.at, 1.2);
            else setInstance(kFlux, ki++, f.at, 1.2);
          }
          naFlux.count = ni;
          kFlux.count = ki;
          naFlux.instanceMatrix.needsUpdate = true;
          kFlux.instanceMatrix.needsUpdate = true;
          pump.rotation.y += dt * 0.8;
          lipidMat.emissive.copy(hot).multiplyScalar(Math.max(0, (g.v + 55) / 105) * 0.5);
        }

        if (synapse.visible) {
          for (let r = 0; r < Math.min(released, SYNAPSE.pool); r++) {
            const used = new Set(fusing.map((f) => f.slot));
            const slot = vesHome.findIndex((_, i) => !used.has(i));
            if (slot >= 0) fusing.push({ slot, age: 0 });
          }
          const docked = Math.floor(sim.synapse.pool);
          const fusingSlots = new Set(fusing.map((f) => f.slot));
          let shownDocked = 0;
          for (let i = 0; i < SYNAPSE.pool; i++) {
            if (fusingSlots.has(i)) continue;
            const on = shownDocked < docked;
            if (on) shownDocked++;
            const bob = Math.sin(time * 1.3 + i) * 0.0012;
            setInstance(vesicles, i, tmp.copy(vesHome[i]!).setY(vesHome[i]!.y + bob), on ? 1 : 0);
          }
          for (let i = fusing.length - 1; i >= 0; i--) {
            const f = fusing[i]!;
            f.age += dt;
            const t = Math.min(1, f.age / 0.5);
            const home = vesHome[f.slot]!;
            tmp.set(home.x * (1 - t * 0.5), home.y + (0.015 - home.y) * t, home.z * (1 - t * 0.5));
            setInstance(vesicles, f.slot, tmp, 1 - t * 0.8);
            if (t >= 1) fusing.splice(i, 1);
          }
          vesicles.instanceMatrix.needsUpdate = true;
          const count = Math.min(TXN, Math.round(sim.synapse.cleft * 14));
          for (let i = 0; i < count; i++) {
            const [a, b, c] = txSeed[i]!;
            const drift = Math.sin(time * 2 + a! * 9) * 0.003;
            setInstance(
              txParticles,
              i,
              tmp.set(-0.05 + a! * 0.1 + drift, 0.001 + b! * 0.012, -0.035 + c! * 0.07),
              1,
            );
          }
          txParticles.count = count;
          txParticles.instanceMatrix.needsUpdate = true;
          const gNorm = Math.min(1, sim.synapse.g * 60);
          recMat.emissive.set(txColor[currentTheme]).multiplyScalar(gNorm);
          const depol = Math.max(-1, Math.min(1, (sim.synapse.v + 70) / 15));
          postMat.emissive.copy(hot).multiplyScalar(Math.max(0, depol) * 0.6);
        }
      },
      setTheme(next) {
        applyTheme(next);
      },
      dispose() {
        root.traverse((o) => {
          if (o instanceof Mesh) o.geometry.dispose();
        });
        for (const m of materials) m.dispose();
        volt.dispose();
      },
    },
    root,
  );
  stops.push(removeLayer);

  return {
    dispose() {
      for (const stop of stops) stop();
    },
  };
}
