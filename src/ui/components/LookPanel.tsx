import { useState } from 'preact/hooks';
import type { PresetName } from '../../render/director';
import { getStage } from '../../render/stage-ref';
import './LookPanel.css';

const ANGLES: Array<[PresetName, string]> = [
  ['three_quarter', '3/4'],
  ['lateral-l', 'Left'],
  ['front', 'Front'],
  ['top', 'Top'],
  ['back', 'Back'],
];

function eachCortex(fn: (p: NonNullable<ReturnType<typeof partsOf>>[number]) => void): void {
  for (const p of partsOf() ?? []) if (p.system === 'cortex') fn(p);
}

function partsOf() {
  const brain = getStage()?.engine.brain;
  return brain ? [...brain.parts.values()] : null;
}

export function LookPanel() {
  const [curv, setCurv] = useState(true);
  const [glass, setGlassOn] = useState(false);
  const [peel, setPeel] = useState(0);

  return (
    <aside class="look-panel glass" aria-label="Look test">
      <strong>Look test</strong>
      <div class="look-panel__row">
        {ANGLES.map(([name, label]) => (
          <button type="button" key={name} onClick={() => getStage()?.engine.director.preset(name)}>
            {label}
          </button>
        ))}
      </div>
      <label>
        <input
          type="checkbox"
          checked={curv}
          onChange={(e) => {
            const on = e.currentTarget.checked;
            setCurv(on);
            for (const p of partsOf() ?? []) {
              p.mesh.material.userData.uniforms.uCurvature.value = on ? 1 : 0;
            }
          }}
        />
        Curvature tint
      </label>
      <label>
        <input
          type="checkbox"
          checked={glass}
          onChange={(e) => {
            const on = e.currentTarget.checked;
            setGlassOn(on);
            eachCortex((p) => (p.target.glass = on ? 1 : 0));
          }}
        />
        Glass cortex
      </label>
      <label>
        Peel
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={peel}
          onInput={(e) => {
            const v = Number(e.currentTarget.value);
            setPeel(v);
            eachCortex((p) => (p.target.visible = 1 - v));
          }}
        />
      </label>
    </aside>
  );
}
