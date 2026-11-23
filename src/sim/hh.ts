export const HH = {
  cm: 1,
  gNa: 120,
  gK: 36,
  gL: 0.3,
  eNa: 50,
  eK: -77,
  eL: -54.387,
  rest: -65,
  displayShift: -5,
} as const;

export const DRUGS = ['none', 'ttx', 'lidocaine', 'tea', 'ssri'] as const;
export type Drug = (typeof DRUGS)[number];

export interface Gates {
  m: number;
  h: number;
  n: number;
}

export interface ChannelScale {
  na: number;
  k: number;
}

export function phi(tempC: number): number {
  return Math.pow(3, (tempC - 6.3) / 10);
}

function ratio(x: number, slope: number, limit: number): number {
  return Math.abs(x) < 1e-6 ? limit : x / (1 - Math.exp(-x / slope));
}

export function rates(v: number) {
  return {
    am: 0.1 * ratio(v + 40, 10, 10),
    bm: 4 * Math.exp(-(v + 65) / 18),
    ah: 0.07 * Math.exp(-(v + 65) / 20),
    bh: 1 / (1 + Math.exp(-(v + 35) / 10)),
    an: 0.01 * ratio(v + 55, 10, 10),
    bn: 0.125 * Math.exp(-(v + 65) / 80),
  };
}

export function steadyGates(v: number): Gates {
  const r = rates(v);
  return { m: r.am / (r.am + r.bm), h: r.ah / (r.ah + r.bh), n: r.an / (r.an + r.bn) };
}

function relax(x: number, a: number, b: number, dt: number): number {
  const sum = a + b;
  const inf = a / sum;
  return inf + (x - inf) * Math.exp(-sum * dt);
}

/** Rush-Larsen update of the gates over dt at the given voltage, kinetics scaled by phi. */
export function stepGates(g: Gates, v: number, dt: number, k: number): void {
  const r = rates(v);
  g.m = relax(g.m, r.am * k, r.bm * k, dt);
  g.h = relax(g.h, r.ah * k, r.bh * k, dt);
  g.n = relax(g.n, r.an * k, r.bn * k, dt);
}

export function drugScale(drug: Drug, useBlock = 0): ChannelScale {
  switch (drug) {
    case 'ttx':
      return { na: 0, k: 1 };
    case 'lidocaine':
      return { na: 0.35 * (1 - 0.6 * Math.min(1, useBlock)), k: 1 };
    case 'tea':
      return { na: 1, k: 0.15 };
    default:
      return { na: 1, k: 1 };
  }
}

export function ionic(v: number, g: Gates, s: ChannelScale) {
  const na = HH.gNa * s.na * g.m ** 3 * g.h * (v - HH.eNa);
  const k = HH.gK * s.k * g.n ** 4 * (v - HH.eK);
  const leak = HH.gL * (v - HH.eL);
  return { na, k, leak, total: na + k + leak };
}

export interface Cell extends Gates {
  v: number;
}

export function restingCell(): Cell {
  return { v: HH.rest, ...steadyGates(HH.rest) };
}

/** One step for a single space-clamped compartment: Rush-Larsen gates, forward Euler voltage. */
export function stepCell(
  c: Cell,
  iExt: number,
  dt: number,
  tempC = 6.3,
  scale: ChannelScale = { na: 1, k: 1 },
): void {
  const i = ionic(c.v, c, scale).total;
  stepGates(c, c.v, dt, phi(tempC));
  c.v += (dt * (iExt - i)) / HH.cm;
}

export type Phase =
  'rest' | 'depolarisation' | 'repolarisation' | 'hyperpolarisation' | 'refractory';

export const PHASE_LABELS: Record<Phase, string> = {
  rest: 'Resting',
  depolarisation: 'Depolarisation',
  repolarisation: 'Repolarisation',
  hyperpolarisation: 'Undershoot',
  refractory: 'Refractory',
};

/** Classifies a moment of a model-unit voltage trace; msSinceSpike is time since the last peak. */
export function phaseOf(v: number, dvdt: number, msSinceSpike: number): Phase {
  if (v > -50 && dvdt > 0) return 'depolarisation';
  if (v > HH.rest + 1 && dvdt <= 0 && msSinceSpike < 4) return 'repolarisation';
  if (v < HH.rest - 0.5 && msSinceSpike < 12) return 'hyperpolarisation';
  if (msSinceSpike < 15) return 'refractory';
  return 'rest';
}
