import { List } from 'lucide-preact';
import { setView, toggleList } from '../../app/actions';
import {
  HEMISPHERES,
  PLANES,
  VIEWS,
  VIEW_LABELS,
  explode,
  hemisphere,
  listOpen,
  slicePlane,
  slicePos,
  view,
} from '../../app/state';
import './AnatomyControls.css';

const PLANE_LABELS = { axial: 'Axial', coronal: 'Coronal', sagittal: 'Sagittal' } as const;
const HEMI_LABELS = { both: 'Both', l: 'L', r: 'R' } as const;
const HEMI_NAMES = {
  both: 'Both hemispheres',
  l: 'Left hemisphere',
  r: 'Right hemisphere',
} as const;

export function AnatomyControls() {
  const current = view.value;
  return (
    <>
      <div class="capsule__group" role="group" aria-label="View">
        {VIEWS.map((v) => (
          <button
            key={v}
            type="button"
            class="seg"
            aria-pressed={current === v}
            onClick={() => setView(v)}
          >
            {VIEW_LABELS[v]}
          </button>
        ))}
      </div>
      {current === 'slice' && (
        <div class="capsule__group" role="group" aria-label="Slice plane">
          {PLANES.map((p) => (
            <button
              key={p}
              type="button"
              class="seg"
              aria-pressed={slicePlane.value === p}
              onClick={() => (slicePlane.value = p)}
            >
              {PLANE_LABELS[p]}
            </button>
          ))}
          <input
            class="range"
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={slicePos.value}
            aria-label="Slice position"
            onInput={(e) => (slicePos.value = Number(e.currentTarget.value))}
          />
        </div>
      )}
      <div class="capsule__group">
        <label class="capsule__hint" for="explode-range">
          explode
        </label>
        <input
          id="explode-range"
          class="range"
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={explode.value}
          onInput={(e) => (explode.value = Number(e.currentTarget.value))}
        />
      </div>
      <div class="capsule__group" role="group" aria-label="Hemisphere">
        {HEMISPHERES.map((h) => (
          <button
            key={h}
            type="button"
            class="seg"
            aria-pressed={hemisphere.value === h}
            aria-label={HEMI_NAMES[h]}
            onClick={() => (hemisphere.value = h)}
          >
            {HEMI_LABELS[h]}
          </button>
        ))}
      </div>
      <div class="capsule__group">
        <button
          type="button"
          class="icon-button"
          aria-pressed={listOpen.value}
          aria-keyshortcuts="/"
          title="All structures (/)"
          onClick={() => toggleList()}
        >
          <List aria-hidden="true" />
          <span class="sr-only">All structures</span>
        </button>
      </div>
    </>
  );
}
