export interface ParkinsonInput {
  /** Dopamine neurons lost, 0 to 0.9. */
  loss: number;
  levodopa: boolean;
  dbs: boolean;
}

export interface ParkinsonState {
  dopamine: number;
  direct: number;
  indirect: number;
  output: number;
  /** 1 is normal movement, 0 is none. */
  movement: number;
  /** Tremor amplitude, 0 to 1, at about 5 Hz. */
  tremor: number;
}

const W_D = 1;
const W_I = 1;
const K = 10;
const BIAS = 0.8;
export const LEVODOPA_BOOST = 0.35;
export const TREMOR_HZ = 5;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const sigmoid = (v: number) => 1 / (1 + Math.exp(-v));

export function smoothstep(a: number, b: number, v: number): number {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function raw(loss: number, levodopa: boolean, dbs: boolean) {
  const dopamine = clamp01(1 - loss + (levodopa ? LEVODOPA_BOOST : 0));
  const direct = W_D * dopamine;
  const indirect = W_I * (1.4 - dopamine) * (dbs ? 0.4 : 1);
  const output = sigmoid(K * (indirect - direct - BIAS));
  return { dopamine, direct, indirect, output };
}

const BASELINE = 1 - raw(0, false, false).output;

/** Reduced basal ganglia balance (docs/08 6.2), movement normalised so no loss reads as 1. */
export function parkinson(input: ParkinsonInput): ParkinsonState {
  const loss = clamp01(input.loss);
  const r = raw(loss, input.levodopa, input.dbs);
  const movement = clamp01((1 - r.output) / BASELINE);
  const tremor = smoothstep(0.6, 0.85, loss) * (input.levodopa ? 0.4 : 1) * (input.dbs ? 0.2 : 1);
  return { ...r, movement, tremor };
}

/** Pen offset of the tremor at time t (s), with a slow drift in frequency. */
export function tremorAt(amp: number, t: number): [number, number] {
  const f = TREMOR_HZ + 0.4 * Math.sin(t * 0.7);
  const p = 2 * Math.PI * f * t;
  return [amp * Math.sin(p), amp * 0.6 * Math.sin(p * 1.03 + 1.1)];
}
