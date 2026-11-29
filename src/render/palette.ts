import type { Theme } from '../app/state';

export type System =
  | 'cortex'
  | 'white_matter'
  | 'basal_ganglia'
  | 'diencephalon'
  | 'limbic'
  | 'ventricles'
  | 'brainstem'
  | 'cerebellum'
  | 'visual'
  | 'dopamine';

export type Region =
  | 'frontal'
  | 'parietal'
  | 'temporal'
  | 'occipital'
  | 'insula'
  | 'limbic'
  | 'deep'
  | 'brainstem'
  | 'cerebellum';

type Pair = Record<Theme, string>;

export const SYSTEM_COLORS: Record<System, Pair> = {
  cortex: { paper: '#e9b7ae', lab: '#d9b8c8' },
  white_matter: { paper: '#f3efe6', lab: '#dfe5f5' },
  basal_ganglia: { paper: '#7fb7b0', lab: '#5fe0d0' },
  diencephalon: { paper: '#e7c07a', lab: '#ffc861' },
  limbic: { paper: '#e58fa8', lab: '#ff7fae' },
  ventricles: { paper: '#8fc9ef', lab: '#5ad1ff' },
  brainstem: { paper: '#c7a58f', lab: '#d9b49a' },
  cerebellum: { paper: '#d9a3a0', lab: '#f2a0a0' },
  visual: { paper: '#e9c98a', lab: '#ffd98a' },
  dopamine: { paper: '#3b2a26', lab: '#ff8b3d' },
};

export const LOBE_COLORS: Partial<Record<Region, Pair>> = {
  frontal: { paper: '#f0a988', lab: '#ff9e7a' },
  parietal: { paper: '#9fc4e8', lab: '#79b8ff' },
  temporal: { paper: '#a9d6a0', lab: '#7ee0a0' },
  occipital: { paper: '#d8b2e6', lab: '#c99bff' },
  insula: { paper: '#f2d58a', lab: '#ffd36b' },
  limbic: { paper: '#e58fa8', lab: '#ff7fae' },
};

export const SULCUS_COLOR: Pair = { paper: '#a9615c', lab: '#6a4a7a' };
export const RIM_COLOR: Pair = { paper: '#cfe3ff', lab: '#8fb0ff' };
export const GLASS_COLOR: Pair = { paper: '#9fb7d8', lab: '#c9b8e8' };
export const CAP_GREY: Pair = { paper: '#b49a8c', lab: '#8f86a8' };
export const CAP_WHITE: Pair = { paper: '#f3efe6', lab: '#dfe5f5' };
export const ACCENT: Pair = { paper: '#2f5bd3', lab: '#7ea2ff' };
