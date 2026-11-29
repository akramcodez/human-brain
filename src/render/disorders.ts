import { effect } from '@preact/signals';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Mesh,
  MeshStandardMaterial,
  Points,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
} from 'three';
import { data } from '../app/disorder-state';
import {
  braak,
  dbs,
  disorder,
  lesionRadius,
  lesionTool,
  lesions,
  levodopa,
  mode,
  msSeverity,
  msTarget,
  pdLoss,
  strokeTime,
  territory,
  theme,
  treatedAt,
  warm,
  type Disorder,
  type Theme,
} from '../app/state';
import { atrophy, partScale } from '../sim/alzheimer';
import type { DisorderData } from '../app/disorder-data';
import { MS_TRACTS, blockProbability, blocked, travelTime } from '../sim/ms';
import { MAX_CORE, coreFraction, effectiveMinutes, type Territory } from '../sim/stroke';
import { tractMidpoint } from '../sim/tracts';
import type { Brain, Part } from './brain';
import type { PresetName } from './director';
import type { Engine } from './engine';
import type { Fibres, TractPlay } from './fibres';

type Pair = Record<Theme, string>;
const COLORS = {
  core: { paper: '#9a1f1a', lab: '#ff4a3d' },
  penumbra: { paper: '#d99a2b', lab: '#ffc25a' },
  tangle: { paper: '#5b3a8a', lab: '#c79bff' },
  lesion: { paper: '#b3261e', lab: '#ff6b5e' },
  plaque: { paper: '#c98a12', lab: '#ffd36b' },
  electrode: { paper: '#33302b', lab: '#e8ecff' },
  seizure: { paper: '#d0402a', lab: '#fff1b8' },
} satisfies Record<string, Pair>;

const IDLE_BASE = { paper: 0.16, lab: 0.07 } as const;
const ACTIVE_BASE = { paper: 0.22, lab: 0.12 } as const;
const MAX_POINTS = 60000;
const PEN_FADE_S = 2;
const MS_PLAQUE_AT: Record<string, number> = { vis_t_l: 0.25, vis_n_l: 0.25, cst_l: 0.5 };
const PD_TRACTS = ['nigs_l', 'nigs_r'];

const POSES: Record<Territory, PresetName> = {
  lmca: 'lateral-l',
  rmca: 'lateral-r',
  aca: 'top',
  pca: 'back',
};

const pointVertex = /* glsl */ `
  attribute float aA;
  attribute float aB;
  uniform float uSize;
  uniform float uViewport;
  varying float vA;
  varying float vB;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = max(1.0, uSize * projectionMatrix[1][1] * uViewport / -mv.z);
    vA = aA;
    vB = aB;
  }
`;

/** Stroke: aA is the voxel's rank in infarct order, core when below uCore. */
const strokeFragment = /* glsl */ `
  uniform vec3 uCoreColor;
  uniform vec3 uPenColor;
  uniform float uCore;
  uniform float uPen;
  uniform float uOpacity;
  varying float vA;
  void main() {
    vec2 d = gl_PointCoord - 0.5;
    float r = dot(d, d);
    if (r > 0.25) discard;
    float core = step(vA, uCore);
    float a = mix(0.28 * uPen, 0.8, core) * uOpacity * (1.0 - r * 2.0);
    if (a < 0.01) discard;
    gl_FragColor = vec4(mix(uPenColor, uCoreColor, core), a);
  }
`;

/** Tangles: aA is the onset stage, aB a random seed; shown once the region's atrophy passes the seed. */
const tangleFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uStage;
  uniform float uOpacity;
  varying float vA;
  varying float vB;
  void main() {
    float atrophy = clamp((uStage - vA + 1.0) / 2.5, 0.0, 1.0);
    if (vB > atrophy) discard;
    vec2 d = gl_PointCoord - 0.5;
    if (dot(d, d) > 0.25) discard;
    gl_FragColor = vec4(uColor, 0.75 * uOpacity);
  }
`;

const ONSET_STAGE = (id: string) => {
  for (let s = 1; s <= 6; s++) if (atrophy(id, s) > 0) return s;
  return 0;
};

function hash(n: number): number {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

function pointsMaterial(fragmentShader: string, uniforms: Record<string, { value: unknown }>) {
  return new ShaderMaterial({
    vertexShader: pointVertex,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uSize: { value: 0.0016 },
      uViewport: { value: 400 },
      uOpacity: { value: 0 },
      ...uniforms,
    },
  });
}

function partRole(p: Part, which: Disorder): { visible: number; glass: number; dim: number } {
  const cortex = p.system === 'cortex';
  const wm = p.system === 'white_matter';
  const hide = { visible: 0, glass: 1, dim: 0 };
  const shell = { visible: 1, glass: 1, dim: 0 };
  const solid = { visible: 1, glass: 0, dim: 0 };
  if (p.id === 'retina' || p.system === 'ventricles') {
    if (which === 'alzheimer' || which === 'ms') return p.system === 'ventricles' ? solid : hide;
    return hide;
  }
  switch (which) {
    case 'stroke':
      if (cortex) return { visible: 1, glass: 0.85, dim: 0 };
      return wm ? hide : { visible: 1, glass: 0, dim: 0.3 };
    case 'lesion':
      if (cortex) return { visible: 1, glass: 0.45, dim: 0 };
      return wm ? hide : solid;
    case 'parkinson':
      if (cortex) return shell;
      if (p.system === 'basal_ganglia' || p.system === 'dopamine' || p.system === 'diencephalon')
        return solid;
      return wm ? hide : { visible: 1, glass: 1, dim: 0 };
    case 'alzheimer':
      if (cortex) return { visible: 1, glass: 0.6, dim: 0 };
      if (p.system === 'limbic') return solid;
      return wm ? hide : { visible: 1, glass: 1, dim: 0 };
    case 'epilepsy':
      if (cortex) return solid;
      return hide;
    case 'ms':
      if (cortex) return shell;
      if (wm) return hide;
      if (msTarget.value === 'optic' && p.system === 'visual') return solid;
      return { visible: 1, glass: 1, dim: 0 };
  }
}

export function installDisorders(engine: Engine, brain: Brain, fibres: Fibres | null) {
  const stops: Array<() => void> = [];
  const parts = [...brain.parts.values()];
  const root = new Group();
  root.name = 'disorders';
  const active = () => mode.value === 'disorders';
  const size = new Vector2();
  let th: Theme = theme.peek();

  const coreColor = new Color();
  const penColor = new Color();
  const strokeMat = pointsMaterial(strokeFragment, {
    uCoreColor: { value: coreColor },
    uPenColor: { value: penColor },
    uCore: { value: 0 },
    uPen: { value: 1 },
  });
  const tangleColor = new Color();
  const tangleMat = pointsMaterial(tangleFragment, {
    uColor: { value: tangleColor },
    uStage: { value: 0 },
  });
  tangleMat.uniforms.uSize!.value = 0.0011;

  let strokePoints: Points | null = null;
  let strokeKey = '';
  let tanglePoints: Points | null = null;
  let penTarget = 1;

  const sphereGeo = new SphereGeometry(1, 24, 16);
  const lesionMat = new MeshStandardMaterial({
    transparent: true,
    opacity: 0.75,
    roughness: 0.5,
  });
  const previewMat = new MeshStandardMaterial({
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });
  const plaqueMat = new MeshStandardMaterial({ transparent: true, opacity: 0.85, roughness: 0.6 });
  const lesionGroup = new Group();
  const plaqueGroup = new Group();
  const electrodeGroup = new Group();
  const preview = new Mesh(sphereGeo, previewMat);
  preview.visible = false;
  root.add(lesionGroup, plaqueGroup, electrodeGroup, preview);

  const electrodeMats: MeshStandardMaterial[] = [];
  const electrodeBase = new Color();
  const electrodeHot = new Color();

  const buildStroke = (d: DisorderData, terr: Territory) => {
    const order = d.order(terr);
    const stride = Math.max(1, Math.ceil(order.length / MAX_POINTS));
    const n = Math.ceil(order.length / stride);
    const pos = new Float32Array(n * 3);
    const rank = new Float32Array(n);
    const at: [number, number, number] = [0, 0, 0];
    for (let k = 0, i = 0; i < order.length; i += stride, k++) {
      d.vol.centre(order[i]!, at);
      pos.set(at, k * 3);
      rank[k] = i / order.length;
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('aA', new BufferAttribute(rank, 1));
    geo.setAttribute('aB', new BufferAttribute(new Float32Array(n), 1));
    strokePoints?.geometry.dispose();
    strokePoints?.removeFromParent();
    strokePoints = new Points(geo, strokeMat);
    strokePoints.frustumCulled = false;
    strokePoints.renderOrder = 5;
    root.add(strokePoints);
  };

  const buildTangles = (d: DisorderData) => {
    const onset = new Float32Array(d.vol.meta.ids.length + 1);
    d.vol.meta.ids.forEach((id, i) => (onset[i + 1] = ONSET_STAGE(id)));
    const pos: number[] = [];
    const a: number[] = [];
    const b: number[] = [];
    const at: [number, number, number] = [0, 0, 0];
    for (let v = 0; v < d.vol.labels.length; v++) {
      const s = onset[d.vol.labels[v]!]!;
      if (!s || hash(v) > 0.12) continue;
      d.vol.centre(v, at);
      pos.push(...at);
      a.push(s);
      b.push(hash(v * 7.31));
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3));
    geo.setAttribute('aA', new BufferAttribute(Float32Array.from(a), 1));
    geo.setAttribute('aB', new BufferAttribute(Float32Array.from(b), 1));
    tanglePoints = new Points(geo, tangleMat);
    tanglePoints.frustumCulled = false;
    tanglePoints.renderOrder = 5;
    root.add(tanglePoints);
  };

  const buildElectrodes = (d: DisorderData) => {
    const f = d.field;
    for (const e of f.electrodes) {
      const c = new Vector3();
      e.weights.forEach((w, j) => c.addScaledVector(new Vector3(...f.nodes[j]!.c), w));
      const dir = c.clone().sub(brain.center);
      const len = dir.length();
      const pos = brain.center.clone().add(dir.normalize().multiplyScalar(len + 0.03));
      const mat = new MeshStandardMaterial({ roughness: 0.4, emissive: new Color() });
      electrodeMats.push(mat);
      const m = new Mesh(sphereGeo, mat);
      m.scale.setScalar(0.0035);
      m.position.copy(pos);
      m.name = e.name;
      electrodeGroup.add(m);
    }
  };

  const onData = (d: DisorderData) => {
    buildTangles(d);
    buildElectrodes(d);
  };

  stops.push(
    effect(() => {
      const d = data.value;
      if (d && !tanglePoints) onData(d);
    }),
  );

  stops.push(
    effect(() => {
      const on = active();
      root.visible = on;
      if (!on) {
        for (const p of parts) p.target.scale = 1;
        preview.visible = false;
        return;
      }
      const which = disorder.value;
      const stage = braak.value;
      const loss = pdLoss.value;
      for (const p of parts) {
        const t = p.target;
        const role = partRole(p, which);
        t.visible = role.visible;
        t.glass = role.glass;
        t.dim = role.dim;
        t.lobe = 0;
        t.glow = 0;
        t.scale = 1;
        t.offset.set(0, 0, 0);
        if (which === 'alzheimer') {
          t.scale = partScale(p.id, p.system, stage);
          if (p.system === 'cortex' || p.system === 'limbic') t.dim = atrophy(p.id, stage) * 0.5;
        }
        if (which === 'parkinson' && p.id.startsWith('substantia_nigra')) {
          t.dim = loss * 0.8;
          t.glow = (1 - loss) * 0.6;
        }
      }
      engine.setOutlined([]);
      fibres?.setShown(which === 'ms' || which === 'parkinson');
    }),
  );

  stops.push(
    effect(() => {
      if (!active()) return;
      const which = disorder.value;
      const terr = territory.value;
      const target = msTarget.value;
      const d = engine.director;
      if (which === 'stroke') d.preset(POSES[terr]);
      else if (which === 'ms') d.preset(target === 'optic' ? 'bottom' : 'lateral-l');
      else if (which === 'alzheimer') d.preset('lateral-l');
      else d.preset('three_quarter');
    }),
  );

  stops.push(
    effect(() => {
      const d = data.value;
      const on = active() && disorder.value === 'stroke';
      if (!d || !on) {
        if (strokePoints) strokePoints.visible = false;
        return;
      }
      const terr = territory.value;
      if (terr !== strokeKey) {
        strokeKey = terr;
        buildStroke(d, terr);
      }
      strokePoints!.visible = true;
    }),
  );

  stops.push(
    effect(() => {
      const treated = treatedAt.value;
      const minutes = effectiveMinutes(strokeTime.value, treated);
      strokeMat.uniforms.uCore!.value = coreFraction(minutes) * MAX_CORE;
      penTarget = treated === null ? 1 : 0;
      if (treated === null) strokeMat.uniforms.uPen!.value = 1;
    }),
  );

  stops.push(
    effect(() => {
      tangleMat.uniforms.uStage!.value = braak.value;
      if (tanglePoints) tanglePoints.visible = active() && disorder.value === 'alzheimer';
    }),
  );

  stops.push(
    effect(() => {
      const list = lesions.value;
      const show = active() && disorder.value === 'lesion';
      lesionGroup.visible = show;
      lesionGroup.clear();
      for (const l of list) {
        const m = new Mesh(sphereGeo, lesionMat);
        m.position.set(l.c[0] / 1000, l.c[1] / 1000, l.c[2] / 1000);
        m.scale.setScalar(l.r / 1000);
        m.renderOrder = 6;
        lesionGroup.add(m);
      }
    }),
  );

  stops.push(
    effect(() => {
      const d = data.value;
      const show = active() && disorder.value === 'ms';
      plaqueGroup.visible = show;
      plaqueGroup.clear();
      if (!d || !show) return;
      const sev = msSeverity.value;
      for (const id of MS_TRACTS[msTarget.value].tracts) {
        const t = d.tracts.get(id);
        if (!t) continue;
        const m = new Mesh(sphereGeo, plaqueMat);
        m.position.set(...tractMidpoint(t, MS_PLAQUE_AT[id] ?? 0.5));
        m.scale.setScalar((2.5 + 3 * sev) / 1000);
        m.renderOrder = 6;
        plaqueGroup.add(m);
      }
    }),
  );

  stops.push(
    effect(() => {
      electrodeGroup.visible = active() && disorder.value === 'epilepsy';
    }),
  );

  stops.push(
    effect(() => {
      const tool = active() && disorder.value === 'lesion' && lesionTool.value;
      engine.canvas.style.cursor = tool ? 'crosshair' : '';
      if (!tool) preview.visible = false;
      preview.scale.setScalar(lesionRadius.value / 1000);
    }),
  );

  const lesionAt = (x: number, y: number) => {
    const hit = engine.pickPoint(x, y);
    if (!hit) return undefined;
    const r = lesionRadius.peek() / 1000;
    return hit.point.addScaledVector(hit.dir, r * 0.8);
  };
  const toolOn = () =>
    mode.peek() === 'disorders' && disorder.peek() === 'lesion' && lesionTool.peek();

  let pending: PointerEvent | null = null;
  let raf = 0;
  const flush = () => {
    raf = 0;
    const e = pending;
    pending = null;
    if (!e || !toolOn() || e.buttons) {
      preview.visible = false;
      return;
    }
    const c = lesionAt(e.clientX, e.clientY);
    preview.visible = !!c;
    if (c) preview.position.copy(c);
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch' || !toolOn()) return;
    pending = e;
    if (!raf) raf = requestAnimationFrame(flush);
  };
  const onUp = (e: PointerEvent) => {
    if (!toolOn() || e.button !== 0 || engine.director.lastDrag > 6) return;
    const c = lesionAt(e.clientX, e.clientY);
    if (!c) return;
    const mm = (v: number) => Math.round(v * 10000) / 10;
    lesions.value = [
      ...lesions.value.slice(-7),
      { c: [mm(c.x), mm(c.y), mm(c.z)], r: lesionRadius.peek() },
    ];
  };
  engine.canvas.addEventListener('pointermove', onMove);
  engine.canvas.addEventListener('pointerup', onUp);
  stops.push(() => {
    engine.canvas.removeEventListener('pointermove', onMove);
    engine.canvas.removeEventListener('pointerup', onUp);
    cancelAnimationFrame(raf);
  });

  let opacity = 0;
  let clock = 0;
  let lastPlayKey = '';
  const removeLayer = engine.addLayer(
    {
      update(dt) {
        const on = mode.peek() === 'disorders';
        const k = 1 - Math.pow(2, -dt / (on ? 0.15 : 0.06));
        opacity += ((on ? 1 : 0) - opacity) * k;
        strokeMat.uniforms.uOpacity!.value = opacity;
        tangleMat.uniforms.uOpacity!.value = opacity;
        if (!on) return;
        engine.renderer.getDrawingBufferSize(size);
        strokeMat.uniforms.uViewport!.value = size.y / 2;
        tangleMat.uniforms.uViewport!.value = size.y / 2;
        const pen = strokeMat.uniforms.uPen!;
        if (penTarget === 0) pen.value = Math.max(0, (pen.value as number) - dt / PEN_FADE_S);

        const which = disorder.peek();
        const d = data.peek();
        if (which === 'epilepsy' && d) {
          const f = d.field;
          f.nodes.forEach((n, i) => {
            const p = brain.parts.get(n.id);
            if (p) p.target.glow = f.level[i]! * 0.8;
          });
          f.electrodes.forEach((e, i) => {
            let a = 0;
            e.weights.forEach((w, j) => (a += w * f.level[j]!));
            electrodeMats[i]?.emissive.copy(electrodeBase).lerp(electrodeHot, Math.min(1, a * 3));
          });
        }

        if (!fibres || (which !== 'ms' && which !== 'parkinson')) return;
        clock += dt * 1000;
        const ids: readonly string[] =
          which === 'ms' ? MS_TRACTS[msTarget.peek()].tracts : PD_TRACTS;
        const sev = msSeverity.peek();
        const travel = which === 'ms' ? travelTime(700, sev) : 600;
        const period = which === 'ms' ? 1400 : 900;
        const p =
          which === 'ms' ? blockProbability(sev, warm.peek()) : Math.min(0.95, pdLoss.peek());
        const cycle = Math.floor(clock / period);
        const key = `${which}|${ids.join()}|${cycle}|${p}|${travel}|${th}|${levodopa.peek()}|${dbs.peek()}`;
        fibres.setTime(clock);
        if (key === lastPlayKey) return;
        lastPlayKey = key;
        const plays = new Map<string, TractPlay>();
        for (const id of ids) {
          const start = cycle * period;
          plays.set(
            id,
            blocked(cycle, id, p)
              ? { start: 0, end: 0, reverse: false }
              : { start, end: start + travel, reverse: false },
          );
        }
        const base = which === 'parkinson' ? 0.3 + 0.7 * (1 - pdLoss.peek()) : 1;
        fibres.play(plays, IDLE_BASE[th] * 0.5, ACTIVE_BASE[th] * base);
      },
      setTheme(next) {
        th = next;
        coreColor.set(COLORS.core[next]);
        penColor.set(COLORS.penumbra[next]);
        tangleColor.set(COLORS.tangle[next]);
        lesionMat.color.set(COLORS.lesion[next]);
        previewMat.color.set(COLORS.lesion[next]);
        plaqueMat.color.set(COLORS.plaque[next]);
        electrodeBase.set(next === 'lab' ? '#1a2030' : '#000000');
        electrodeHot.set(COLORS.seizure[next]);
        for (const m of electrodeMats) m.color.set(COLORS.electrode[next]);
        lastPlayKey = '';
      },
      dispose() {
        strokePoints?.geometry.dispose();
        tanglePoints?.geometry.dispose();
        strokeMat.dispose();
        tangleMat.dispose();
        sphereGeo.dispose();
        lesionMat.dispose();
        previewMat.dispose();
        plaqueMat.dispose();
        for (const m of electrodeMats) m.dispose();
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
