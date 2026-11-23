export interface Plaque {
  tract: string;
  /** Position along the tract, 0 to 1. */
  at: number;
  /** 0 to 1. */
  severity: number;
}

export const MS_TRACTS = {
  optic: { tracts: ['vis_t_l', 'vis_n_l'], label: 'Left optic nerve' },
  motor: { tracts: ['cst_l'], label: 'Left corticospinal tract' },
} as const;
export type MsTarget = keyof typeof MS_TRACTS;

/** Packet speed relative to normal through a plaque. */
export function velocityFactor(severity: number): number {
  return 1 - 0.7 * Math.min(1, Math.max(0, severity));
}

/** Chance a packet fails at a plaque; warmth (Uhthoff) raises it. */
export function blockProbability(severity: number, warm: boolean): number {
  const s = Math.min(1, Math.max(0, severity));
  return Math.min(1, s * s * (warm ? 1.6 : 1));
}

/**
 * Travel time through a tract of given length with a plaque spanning `span` of it.
 * Healthy tissue keeps the normal time; only the plaque section slows.
 */
export function travelTime(baseMs: number, severity: number, span = 0.35): number {
  return baseMs * (1 - span + span / velocityFactor(severity));
}

/** Deterministic block decision per packet so replays match. */
export function blocked(cycle: number, tract: string, p: number): boolean {
  let h = 2166136261;
  const key = `${tract}:${cycle}`;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296 < p;
}

/** Share of packets that get through, for the symptom strength. */
export function conduction(severity: number, warm: boolean): number {
  return 1 - blockProbability(severity, warm);
}
