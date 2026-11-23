/** Braak stage at which each region starts to lose tissue. Parahippocampal gyrus stands in for the entorhinal cortex. */
const ONSET: Record<string, number> = {
  parahippocampal_gyrus: 1,
  hippocampus: 2,
  amygdala: 3,
  fusiform_gyrus: 3,
  inferior_temporal_gyrus: 3,
  middle_temporal_gyrus: 4,
  superior_temporal_gyrus: 4,
  wernicke_area: 4,
  posterior_superior_temporal_gyrus: 4,
  cingulate_gyrus: 4,
  insula: 4,
  angular_gyrus: 5,
  supramarginal_gyrus: 5,
  superior_parietal_lobule: 5,
  superior_frontal_gyrus: 5,
  middle_frontal_gyrus: 5,
  inferior_frontal_gyrus: 5,
  orbital_gyri: 5,
  precentral_gyrus: 6,
  postcentral_gyrus: 6,
  occipital_lobe: 6,
};

export const BRAAK_MAX = 6;
export const HIPPOCAMPUS_MIN_SCALE = 0.7;
export const VENTRICLE_MAX_SCALE = 1.6;
const CORTEX_MIN_SCALE = 0.96;
const RECALL_P0 = 0.9;

const base = (id: string) => id.replace(/_[lr]$/, '');

/** Atrophy of a structure at a Braak stage, 0 to 1: ramps over two stages from its onset. */
export function atrophy(id: string, stage: number): number {
  const onset = ONSET[base(id)];
  if (onset === undefined) return 0;
  return Math.min(1, Math.max(0, (stage - onset + 1) / 2.5));
}

export function affectedIds(stage: number, ids: readonly string[]): string[] {
  return ids.filter((id) => atrophy(id, stage) > 0);
}

/** Display scale of a part: the hippocampus shrinks most, cortex a little, ventricles enlarge. */
export function partScale(id: string, system: string, stage: number): number {
  if (system === 'ventricles') return 1 + (VENTRICLE_MAX_SCALE - 1) * (stage / BRAAK_MAX) ** 1.3;
  const a = atrophy(id, stage);
  if (base(id) === 'hippocampus' || base(id) === 'amygdala')
    return 1 - (1 - HIPPOCAMPUS_MIN_SCALE) * a;
  return 1 - (1 - CORTEX_MIN_SCALE) * a;
}

/** Probability of recalling one word after a delay (minutes): p0 (1 - 0.85 h) with faster forgetting as h grows. */
export function recall(stage: number, minutes: number): number {
  const h = atrophy('hippocampus', stage);
  const tau = 60 * (1 - 0.9 * h) + 4;
  return RECALL_P0 * (1 - 0.85 * h) * Math.exp(-minutes / tau);
}

export const BRAAK_TEXT = [
  'No tangles. Memory and thinking are typical for age.',
  'Stage I. Tangles begin in the entorhinal cortex. No symptoms yet.',
  'Stage II. Tangles reach the hippocampus. Usually still no symptoms.',
  'Stage III. Spread into the amygdala and lower temporal lobe. Mild memory slips may start.',
  'Stage IV. Temporal association cortex involved. New memories fade quickly.',
  'Stage V. Parietal and frontal association cortex. Planning, language and finding the way get hard.',
  'Stage VI. Primary cortex reached. Help is needed with daily life.',
];
