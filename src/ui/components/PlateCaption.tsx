import { currentPathway } from '../../app/pathway-state';
import {
  DISORDER_LABELS,
  type AnatomyView,
  disorder,
  mode,
  selected,
  slicePlane,
  view,
} from '../../app/state';
import { displayName } from '../../content/structures';

const VIEW_CAPTIONS: Record<Exclude<AnatomyView, 'slice'>, string> = {
  whole: 'The whole brain',
  lobes: 'The four lobes of the cerebral cortex',
  deep: 'Deep structures seen through the cortex',
  split: 'Medial surface, hemispheres parted',
};

function caption(): string {
  switch (mode.value) {
    case 'anatomy': {
      const v = view.value;
      const plane = slicePlane.value;
      return v === 'slice'
        ? `${plane[0]!.toUpperCase()}${plane.slice(1)} section`
        : VIEW_CAPTIONS[v];
    }
    case 'pathways':
      return currentPathway.value.verb;
    case 'neuron':
      return 'Pyramidal neuron, schematic, not to scale';
    default:
      return DISORDER_LABELS[disorder.value];
  }
}

export function PlateCaption() {
  const sel = mode.value === 'anatomy' ? selected.value : null;
  return (
    <p class="plate-caption plate-mark">
      <span class="plate-caption__text">{caption()}</span>
      {sel && <span class="plate-caption__sel">{displayName(sel)}</span>}
    </p>
  );
}
