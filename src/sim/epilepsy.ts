import type { Vec3 } from './lesion';

export interface CortexNode {
  id: string;
  /** Centroid in scene metres. */
  c: Vec3;
}

export interface Electrode {
  name: string;
  /** Node weights, summing to 1. */
  weights: Float32Array;
}

const CORTEX = [
  'superior_frontal_gyrus',
  'middle_frontal_gyrus',
  'inferior_frontal_gyrus',
  'orbital_gyri',
  'precentral_gyrus',
  'postcentral_gyrus',
  'superior_parietal_lobule',
  'supramarginal_gyrus',
  'angular_gyrus',
  'superior_temporal_gyrus',
  'wernicke_area',
  'posterior_superior_temporal_gyrus',
  'middle_temporal_gyrus',
  'inferior_temporal_gyrus',
  'fusiform_gyrus',
  'occipital_lobe',
  'insula',
  'cingulate_gyrus',
  'parahippocampal_gyrus',
  'hippocampus',
  'amygdala',
];

export function isCortexNode(id: string): boolean {
  return CORTEX.includes(id.replace(/_[lr]$/, ''));
}

export const FOCI = {
  temporal_l: 'middle_temporal_gyrus_l',
  hippocampus_l: 'hippocampus_l',
  frontal_r: 'middle_frontal_gyrus_r',
  occipital_r: 'occipital_lobe_r',
} as const;
export type Focus = keyof typeof FOCI;
export const FOCUS_LABELS: Record<Focus, string> = {
  temporal_l: 'Left temporal',
  hippocampus_l: 'Left hippocampus',
  frontal_r: 'Right frontal',
  occipital_r: 'Right occipital',
};

/** 10-20 style electrodes, each placed over the named node. */
const ELECTRODES: [string, string][] = [
  ['Fp1', 'superior_frontal_gyrus_l'],
  ['Fp2', 'superior_frontal_gyrus_r'],
  ['C3', 'precentral_gyrus_l'],
  ['C4', 'precentral_gyrus_r'],
  ['T3', 'middle_temporal_gyrus_l'],
  ['T4', 'middle_temporal_gyrus_r'],
  ['O1', 'occipital_lobe_l'],
  ['O2', 'occipital_lobe_r'],
];

const LOCAL_MM = 22;
const LOCAL_GAIN = 1;
const CALLOSAL = { normal: 0.03, generalise: 0.6 };
const A = 0.7;
const B = 0.8;
const EPS = 0.08;
const FOCUS_DRIVE = 0.6;
const RECRUIT_TAU_S = 2.5;
const THRESHOLD = 0.35;
/** FitzHugh-Nagumo time units per second, so the discharge runs near 3 Hz. */
export const UNITS_PER_S = 110;

const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * 1000;

/**
 * A reduced cortical graph (one node per gyrus, about 40) with FitzHugh-Nagumo units.
 * Each node has a slow recruitment level driven by bursting neighbours; once it passes a
 * threshold the node starts to oscillate too. Callosal edges join homologous nodes.
 */
export class SeizureField {
  readonly nodes: readonly CortexNode[];
  readonly electrodes: Electrode[];
  readonly v: Float32Array;
  readonly w: Float32Array;
  /** Smoothed burst activity per node, 0 to 1, for display. */
  readonly level: Float32Array;
  private readonly recruit: Float32Array;
  private readonly local: Float32Array[];
  private readonly homolog: Int32Array;
  private focus = -1;
  private callosal = CALLOSAL.normal;
  running = false;
  time = 0;

  constructor(nodes: readonly CortexNode[]) {
    this.nodes = nodes;
    const n = nodes.length;
    this.v = new Float32Array(n).fill(-1.2);
    this.w = new Float32Array(n).fill(-0.62);
    this.level = new Float32Array(n);
    this.recruit = new Float32Array(n);
    this.local = nodes.map((a, i) => {
      const row = new Float32Array(n);
      const sameSide = (b: CortexNode) => a.c[0] * b.c[0] > 0;
      nodes.forEach((b, j) => {
        if (i !== j && sameSide(b)) row[j] = Math.exp(-dist(a.c, b.c) / LOCAL_MM);
      });
      return row;
    });
    this.homolog = new Int32Array(
      nodes.map((a) => {
        const twin = a.id.endsWith('_l')
          ? a.id.replace(/_l$/, '_r')
          : a.id.endsWith('_r')
            ? a.id.replace(/_r$/, '_l')
            : '';
        return nodes.findIndex((b) => b.id === twin);
      }),
    );
    this.electrodes = ELECTRODES.map(([name, over]) => {
      const at = nodes.find((x) => x.id === over)?.c ?? nodes[0]!.c;
      const weights = new Float32Array(n);
      let sum = 0;
      nodes.forEach((b, j) => {
        weights[j] = Math.exp(-dist(at, b.c) / 18);
        sum += weights[j]!;
      });
      for (let j = 0; j < n; j++) weights[j]! /= sum;
      return { name, weights };
    });
  }

  setFocus(id: string): void {
    this.focus = this.nodes.findIndex((x) => x.id === id);
  }

  setGeneralise(on: boolean): void {
    this.callosal = on ? CALLOSAL.generalise : CALLOSAL.normal;
  }

  reset(): void {
    this.v.fill(-1.2);
    this.w.fill(-0.62);
    this.level.fill(0);
    this.recruit.fill(0);
    this.time = 0;
  }

  /** Nodes currently taking part in the seizure. */
  recruited(): number[] {
    const out: number[] = [];
    this.level.forEach((l, i) => {
      if (l > 0.25) out.push(i);
    });
    return out;
  }

  /** Advances by dt seconds. */
  step(dt: number): void {
    const n = this.nodes.length;
    const h = 0.05;
    const steps = Math.max(1, Math.round((dt * UNITS_PER_S) / h));
    const k = 1 - Math.exp(-dt / RECRUIT_TAU_S);
    const rise = 1 - Math.exp(-dt / 0.08);
    const fall = 1 - Math.exp(-dt / 1.2);
    for (let i = 0; i < n; i++) {
      let drive = 0;
      const row = this.local[i]!;
      for (let j = 0; j < n; j++) drive += row[j]! * this.level[j]!;
      drive *= LOCAL_GAIN;
      const twin = this.homolog[i]!;
      if (twin >= 0) drive += this.callosal * this.level[twin]!;
      this.recruit[i]! += (Math.min(1.5, drive) - this.recruit[i]!) * k;
    }
    for (let i = 0; i < n; i++) {
      const on = this.running && (i === this.focus || this.recruit[i]! > THRESHOLD);
      const input = on ? FOCUS_DRIVE : 0;
      let v = this.v[i]!;
      let w = this.w[i]!;
      let peak = -2;
      for (let s = 0; s < steps; s++) {
        v += h * (v - (v * v * v) / 3 - w + input);
        w += h * EPS * (v + A - B * w);
        if (v > peak) peak = v;
      }
      this.v[i] = v;
      this.w[i] = w;
      const target = peak > 1 ? 1 : 0;
      this.level[i]! += (target - this.level[i]!) * (target > this.level[i]! ? rise : fall);
    }
    this.time += dt;
  }

  /** EEG sample per electrode in microvolt-like units, with background rhythm and noise. */
  eeg(noise: () => number): Float32Array {
    const out = new Float32Array(this.electrodes.length);
    const t = this.time;
    this.electrodes.forEach((e, k) => {
      let s = 0;
      for (let j = 0; j < this.nodes.length; j++) {
        const act = this.level[j]! > 0.05 ? this.v[j]! + 1.2 : 0;
        s += e.weights[j]! * act;
      }
      const alpha = (k >= 6 ? 0.35 : 0.15) * Math.sin(2 * Math.PI * 10 * t + k);
      out[k] = s * 2.2 + alpha + 0.25 * noise();
    });
    return out;
  }
}

/** Pink-ish noise: a sum of a few leaky integrators of white noise. */
export function pinkNoise(random: () => number = Math.random): () => number {
  const b = [0, 0, 0];
  return () => {
    const white = random() * 2 - 1;
    b[0] = 0.99 * b[0]! + 0.1 * white;
    b[1] = 0.96 * b[1]! + 0.3 * white;
    b[2] = 0.6 * b[2]! + 0.5 * white;
    return (b[0]! + b[1]! + b[2]!) * 0.6;
  };
}

export function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
