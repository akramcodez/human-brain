import { computed } from '@preact/signals';
import { PATHWAYS } from '../content/pathways';
import { activeAt, compile } from '../sim/scheduler';
import { pathway, pathwaySide, simTime, tractLengths } from './state';

export const PLAYBACK_MS = 10000;

export const currentPathway = computed(() => PATHWAYS[pathway.value] ?? PATHWAYS.see!);

export const schedule = computed(() =>
  compile(currentPathway.value, {
    side: pathwaySide.value,
    tractLengths: tractLengths.value,
  }),
);

export const activeEvent = computed(() => activeAt(schedule.value, simTime.value));
