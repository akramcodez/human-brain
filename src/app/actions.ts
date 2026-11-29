import { PATHWAYS } from '../content/pathways';
import type { Drug } from '../sim/hh';
import { TRANSMITTER_INFO, type Transmitter } from '../sim/synapse';
import { sim } from './neuron-state';
import {
  NEURON_SCENE_LABELS,
  NEURON_SPEEDS,
  continuous,
  drug,
  neuronScene,
  neuronSpeed,
  transmitter,
  type NeuronScene,
  SPEEDS,
  pathway,
  pathwaySide,
  playing,
  simTime,
  speed,
  type PathwaySide,
  VIEWS,
  VIEW_LABELS,
  listOpen,
  selected,
  view,
  type AnatomyView,
  MODES,
  MODE_LABELS,
  announcement,
  helpOpen,
  THEME_NAMES,
  mode,
  presenting,
  showLabels,
  theme,
  themeChoice,
  toast,
  type Mode,
} from './state';
import { writeStore } from './storage';

export const THEME_KEY = 'hb.theme';

export function setMode(next: Mode): void {
  if (mode.value === next) return;
  mode.value = next;
  announcement.value = `${MODE_LABELS[next]} mode`;
}

export function setModeByIndex(index: number): void {
  const next = MODES[index];
  if (next) setMode(next);
}

export function toggleLabels(): void {
  showLabels.value = !showLabels.value;
  announcement.value = showLabels.value ? 'Labels on' : 'Labels off';
}

export function toggleTheme(): void {
  const next = theme.value === 'paper' ? 'lab' : 'paper';
  themeChoice.value = next;
  writeStore(THEME_KEY, next);
  announcement.value = `${THEME_NAMES[next]} theme`;
}

let toastId = 0;
let toastTimer: ReturnType<typeof setTimeout> | undefined;

export function showToast(text: string, ms = 3000): void {
  toastId += 1;
  toast.value = { id: toastId, text };
  announcement.value = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.value = null;
  }, ms);
}

export async function shareLink(): Promise<void> {
  const url = window.location.href;
  try {
    await navigator.clipboard.writeText(url);
    showToast('Link copied');
  } catch {
    showToast('Could not copy the link');
  }
}

export function togglePresenter(): void {
  presenting.value = !presenting.value;
  announcement.value = presenting.value ? 'Presenter mode on' : 'Presenter mode off';
}

export function toggleHelp(open = !helpOpen.value): void {
  helpOpen.value = open;
}

export function setView(next: AnatomyView): void {
  if (view.value === next) return;
  view.value = next;
  announcement.value = `${VIEW_LABELS[next]} view`;
}

export function cycleView(): void {
  const i = VIEWS.indexOf(view.value);
  setView(VIEWS[(i + 1) % VIEWS.length]!);
}

export function selectPart(id: string | null): void {
  selected.value = id;
}

export function toggleList(open = !listOpen.value): void {
  listOpen.value = open;
}

export function setPathway(id: string): void {
  if (!PATHWAYS[id] || pathway.value === id) return;
  pathway.value = id;
  announcement.value = `${PATHWAYS[id].name} pathway`;
}

export function setPathwaySide(side: PathwaySide): void {
  pathwaySide.value = side;
}

export function togglePlay(): void {
  playing.value = !playing.value;
  announcement.value = playing.value ? 'Playing' : 'Paused';
}

export function restartPathway(): void {
  simTime.value = 0;
  playing.value = true;
}

export function scrubTo(ms: number): void {
  playing.value = false;
  simTime.value = Math.max(0, ms);
}

export function cycleSpeed(): void {
  const i = SPEEDS.indexOf(speed.value);
  speed.value = SPEEDS[(i + 1) % SPEEDS.length]!;
}

export function setNeuronScene(next: NeuronScene): void {
  if (neuronScene.value === next) return;
  neuronScene.value = next;
  announcement.value = `${NEURON_SCENE_LABELS[next]} view`;
}

export function fireOnce(): void {
  sim.fire();
  announcement.value = 'Stimulus delivered';
}

export function toggleContinuous(): void {
  continuous.value = !continuous.value;
  announcement.value = continuous.value ? 'Continuous stimulus on' : 'Continuous stimulus off';
}

export function cycleNeuronSpeed(): void {
  const i = NEURON_SPEEDS.indexOf(neuronSpeed.value);
  neuronSpeed.value = NEURON_SPEEDS[(i + 1) % NEURON_SPEEDS.length]!;
}

export function setDrug(next: Drug): void {
  drug.value = next;
  if (next === 'ssri') transmitter.value = 'serotonin';
}

export function setTransmitter(next: Transmitter): void {
  transmitter.value = next;
  if (drug.value === 'ssri' && next !== 'serotonin') drug.value = 'none';
  announcement.value = `${TRANSMITTER_INFO[next].label} synapse`;
}
