import { HH, phi, rates, steadyGates, type ChannelScale } from './hh';

export interface AxonGeometry {
  myelin: boolean;
  diameterUm: number;
  internodes: number;
  internodeUm: number;
  nodeUm: number;
  segmentsPerInternode: number;
  initialSegmentUm: number;
  somaUm: number;
}

export const DEFAULT_AXON: AxonGeometry = {
  myelin: true,
  diameterUm: 4,
  internodes: 10,
  internodeUm: 400,
  nodeUm: 1,
  segmentsPerInternode: 6,
  initialSegmentUm: 40,
  somaUm: 80,
};

const RI = 0.1;
const MYELIN_CM = 1 / 50;
const MYELIN_GL = 1 / 200;
const NODE_NA = 4;

export interface Compartment {
  /** Distance of the compartment centre from the start of the axon, in µm. */
  x: number;
  lengthUm: number;
  active: boolean;
  node: boolean;
  soma?: boolean;
}

export function layout(geo: AxonGeometry): Compartment[] {
  const out: Compartment[] = [];
  let x = 0;
  const push = (len: number, active: boolean, node: boolean) => {
    out.push({ x: x + len / 2, lengthUm: len, active, node });
    x += len;
  };
  const total = geo.internodes * (geo.internodeUm + geo.nodeUm);
  out.push({ x: 0, lengthUm: geo.somaUm / 2, active: true, node: false, soma: true });
  if (!geo.myelin) {
    const n = geo.internodes * geo.segmentsPerInternode + geo.internodes;
    push(geo.initialSegmentUm, true, false);
    for (let i = 0; i < n; i++) push(total / n, true, false);
    return out;
  }
  push(geo.initialSegmentUm, true, false);
  for (let i = 0; i < geo.internodes; i++) {
    for (let s = 0; s < geo.segmentsPerInternode; s++) {
      push(geo.internodeUm / geo.segmentsPerInternode, false, false);
    }
    push(geo.nodeUm, true, true);
  }
  return out;
}

export interface CableParams {
  tempC: number;
  scale: ChannelScale;
  /** Extra leak and capacitance on demyelinated internodes, 0 (healthy) to 1. */
  demyelination?: number;
}

/** Multi-compartment axon: backward Euler with a Thomas solve, Rush-Larsen gates. */
export class Cable {
  readonly comps: Compartment[];
  readonly n: number;
  readonly v: Float64Array;
  readonly m: Float64Array;
  readonly h: Float64Array;
  readonly nGate: Float64Array;
  private readonly area: Float64Array;
  private readonly cap: Float64Array;
  private readonly gLeak: Float64Array;
  private readonly naDensity: Float64Array;
  private readonly kDensity: Float64Array;
  private readonly axial: Float64Array;
  private readonly a: Float64Array;
  private readonly b: Float64Array;
  private readonly c: Float64Array;
  private readonly d: Float64Array;
  readonly geometry: AxonGeometry;

  constructor(geometry: AxonGeometry = DEFAULT_AXON, demyelination = 0) {
    this.geometry = geometry;
    this.comps = layout(geometry);
    const n = (this.n = this.comps.length);
    this.v = new Float64Array(n).fill(HH.rest);
    const g0 = steadyGates(HH.rest);
    this.m = new Float64Array(n).fill(g0.m);
    this.h = new Float64Array(n).fill(g0.h);
    this.nGate = new Float64Array(n).fill(g0.n);
    this.area = new Float64Array(n);
    this.cap = new Float64Array(n);
    this.gLeak = new Float64Array(n);
    this.naDensity = new Float64Array(n);
    this.kDensity = new Float64Array(n);
    this.axial = new Float64Array(Math.max(0, n - 1));
    this.a = new Float64Array(n);
    this.b = new Float64Array(n);
    this.c = new Float64Array(n);
    this.d = new Float64Array(n);
    const r = (geometry.diameterUm * 1e-4) / 2;
    const cross = Math.PI * r * r;
    const fix = 1 + 4 * demyelination;
    for (let i = 0; i < n; i++) {
      const comp = this.comps[i]!;
      const len = comp.lengthUm * 1e-4;
      const area = comp.soma ? Math.PI * (geometry.somaUm * 1e-4) ** 2 : 2 * Math.PI * r * len;
      this.area[i] = area;
      if (comp.active) {
        const dense = comp.node ? NODE_NA : 1;
        this.cap[i] = HH.cm * area;
        this.gLeak[i] = HH.gL * area * dense;
        this.naDensity[i] = HH.gNa * area * dense;
        this.kDensity[i] = HH.gK * area * dense;
      } else {
        this.cap[i] = HH.cm * MYELIN_CM * fix * area;
        this.gLeak[i] = HH.gL * MYELIN_GL * fix * area;
      }
    }
    for (let i = 0; i < n - 1; i++) {
      const l = (this.comps[i]!.lengthUm + this.comps[i + 1]!.lengthUm) * 0.5e-4;
      this.axial[i] = cross / (RI * l);
    }
    this.restLeak();
  }

  /** Sets each passive compartment's leak reversal so the whole cable rests at HH.rest. */
  private eLeak = new Float64Array(0);
  private restLeak(): void {
    this.eLeak = new Float64Array(this.n).fill(HH.eL);
    for (let i = 0; i < this.n; i++) if (!this.comps[i]!.active) this.eLeak[i] = HH.rest;
  }

  get lengthUm(): number {
    const last = this.comps[this.n - 1]!;
    return last.x + last.lengthUm / 2;
  }

  /** Index of the compartment nearest a fraction of the axon length, preferring active ones. */
  indexAt(fraction: number, activeOnly = true): number {
    const target = fraction * this.lengthUm;
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < this.n; i++) {
      if (activeOnly && !this.comps[i]!.active) continue;
      const d = Math.abs(this.comps[i]!.x - target);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  /** Advances one step. iStim is a current density in µA/cm² applied to the soma. */
  step(dt: number, iStim: number, p: CableParams): void {
    const k = phi(p.tempC);
    const { v, m, h, nGate: ng, a, b, c, d } = this;
    for (let i = 0; i < this.n; i++) {
      const vi = v[i]!;
      let gTot = this.gLeak[i]!;
      let gE = this.gLeak[i]! * this.eLeak[i]!;
      if (this.naDensity[i]! > 0) {
        const r = rates(vi);
        m[i] = relax(m[i]!, r.am * k, r.bm * k, dt);
        h[i] = relax(h[i]!, r.ah * k, r.bh * k, dt);
        ng[i] = relax(ng[i]!, r.an * k, r.bn * k, dt);
        const gNa = this.naDensity[i]! * p.scale.na * m[i]! ** 3 * h[i]!;
        const gK = this.kDensity[i]! * p.scale.k * ng[i]! ** 4;
        gTot += gNa + gK;
        gE += gNa * HH.eNa + gK * HH.eK;
      }
      const cdt = this.cap[i]! / dt;
      const left = i > 0 ? this.axial[i - 1]! : 0;
      const right = i < this.n - 1 ? this.axial[i]! : 0;
      a[i] = -left;
      c[i] = -right;
      b[i] = cdt + gTot + left + right;
      d[i] = cdt * vi + gE + (i === 0 ? iStim * this.area[0]! : 0);
    }
    for (let i = 1; i < this.n; i++) {
      const w = a[i]! / b[i - 1]!;
      b[i] = b[i]! - w * c[i - 1]!;
      d[i] = d[i]! - w * d[i - 1]!;
    }
    v[this.n - 1] = d[this.n - 1]! / b[this.n - 1]!;
    for (let i = this.n - 2; i >= 0; i--) v[i] = (d[i]! - c[i]! * v[i + 1]!) / b[i]!;
  }
}

function relax(x: number, al: number, be: number, dt: number): number {
  const sum = al + be;
  const inf = al / sum;
  return inf + (x - inf) * Math.exp(-sum * dt);
}

/** Conduction velocity in m/s from arrival times (ms) at two positions (µm). */
export function velocity(xa: number, ta: number, xb: number, tb: number): number {
  return (xb - xa) / 1000 / (tb - ta);
}
