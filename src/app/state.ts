import { signal, computed } from '@preact/signals';
import type { Drug } from '../sim/hh';
import type { Transmitter } from '../sim/synapse';
import type { Focus } from '../sim/epilepsy';
import type { MsTarget } from '../sim/ms';
import type { Territory } from '../sim/stroke';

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
export const THEME_NAMES: Record<Theme, string> = { paper: 'Atlas', lab: 'Night' };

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

export const SPEEDS = [0.25, 0.5, 1] as const;
export type Speed = (typeof SPEEDS)[number];
export const SIDES = ['l', 'r'] as const;
export type PathwaySide = (typeof SIDES)[number];

export const pathway = signal('see');
export const pathwaySide = signal<PathwaySide>('l');
export const playing = signal(false);
export const simTime = signal(0);
export const speed = signal<Speed>(1);
export const tractLengths = signal<Record<string, number>>({});

export const NEURON_SCENES = ['neuron', 'membrane', 'synapse'] as const;
export type NeuronScene = (typeof NEURON_SCENES)[number];
export const NEURON_SCENE_LABELS: Record<NeuronScene, string> = {
  neuron: 'Cell',
  membrane: 'Membrane',
  synapse: 'Synapse',
};
export const NEURON_SPEEDS = [0.002, 0.01, 0.05] as const;
export type NeuronSpeed = (typeof NEURON_SPEEDS)[number];
export const TEMP_RANGE = [6.3, 37] as const;

export const neuronScene = signal<NeuronScene>('neuron');
export const stimAmp = signal(10);
export const stimDur = signal(1);
export const continuous = signal(false);
export const myelin = signal(true);
export const tempC = signal(6.3);
export const drug = signal<Drug>('none');
export const transmitter = signal<Transmitter>('glutamate');
export const releaseP = signal(0.4);
export const neuronSpeed = signal<NeuronSpeed>(0.01);
export const showGates = signal(false);

export const DISORDERS = ['stroke', 'parkinson', 'alzheimer', 'epilepsy', 'ms', 'lesion'] as const;
export type Disorder = (typeof DISORDERS)[number];
export const DISORDER_LABELS: Record<Disorder, string> = {
  stroke: 'Stroke',
  parkinson: "Parkinson's",
  alzheimer: "Alzheimer's",
  epilepsy: 'Epilepsy',
  ms: 'MS',
  lesion: 'Lesion tool',
};
export const LESION_RADIUS = [3, 20] as const;

/** A lesion sphere in scene millimetres. */
export interface LesionMm {
  c: [number, number, number];
  r: number;
}

export const disorder = signal<Disorder>('stroke');
export const territory = signal<Territory>('lmca');
export const strokeTime = signal(60);
export const strokeRunning = signal(false);
export const treatedAt = signal<number | null>(null);
export const pdLoss = signal(0.7);
export const levodopa = signal(false);
export const dbs = signal(false);
export const braak = signal(3);
export const focus = signal<Focus>('temporal_l');
export const generalise = signal(false);
export const seizureOn = signal(false);
export const msTarget = signal<MsTarget>('optic');
export const msSeverity = signal(0.6);
export const warm = signal(false);
export const lesions = signal<LesionMm[]>([]);
export const lesionRadius = signal(8);
export const lesionTool = signal(false);
export const povOpen = signal(true);

export const helpOpen = signal(false);
export const presenting = signal(false);
export const updateReady = signal(false);
