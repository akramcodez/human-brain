import { signal, computed } from '@preact/signals';

export const MODES = ['anatomy', 'pathways', 'neuron', 'disorders'] as const;
export type Mode = (typeof MODES)[number];

export const MODE_LABELS: Record<Mode, string> = {
  anatomy: 'Anatomy',
  pathways: 'Pathways',
  neuron: 'Neuron',
  disorders: 'Disorders',
};

export type ThemeChoice = 'auto' | 'paper' | 'lab';
export type Theme = 'paper' | 'lab';

export const mode = signal<Mode>('anatomy');
export const themeChoice = signal<ThemeChoice>('auto');
export const systemPrefersDark = signal(false);
export const showLabels = signal(true);
export const toast = signal<{ id: number; text: string } | null>(null);
export const announcement = signal('');
export const stageStatus = signal<'loading' | 'ready' | 'error' | 'unsupported'>('loading');

export const theme = computed<Theme>(() => {
  const choice = themeChoice.value;
  if (choice !== 'auto') return choice;
  return systemPrefersDark.value ? 'lab' : 'paper';
});

export function isMode(value: unknown): value is Mode {
  return typeof value === 'string' && (MODES as readonly string[]).includes(value);
}

export const VIEWS = ['whole', 'lobes', 'deep', 'split', 'slice'] as const;
export type AnatomyView = (typeof VIEWS)[number];
export const VIEW_LABELS: Record<AnatomyView, string> = {
  whole: 'Whole',
  lobes: 'Lobes',
  deep: 'Deep',
  split: 'Split',
  slice: 'Slice',
};

export const PLANES = ['axial', 'coronal', 'sagittal'] as const;
export type SlicePlane = (typeof PLANES)[number];

export const HEMISPHERES = ['both', 'l', 'r'] as const;
export type Hemisphere = (typeof HEMISPHERES)[number];

export const view = signal<AnatomyView>('whole');
export const slicePlane = signal<SlicePlane>('coronal');
export const slicePos = signal(0.5);
export const explode = signal(0);
export const hemisphere = signal<Hemisphere>('both');
export const selected = signal<string | null>(null);
export const hovered = signal<string | null>(null);
export const listOpen = signal(false);
export const studyOpen = signal(false);

export function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (list as readonly string[]).includes(value);
}
export const partIds = signal<string[]>([]);
