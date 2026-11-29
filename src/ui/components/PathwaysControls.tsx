import { Pause, Play, RotateCcw } from 'lucide-preact';
import {
  cycleSpeed,
  restartPathway,
  scrubTo,
  setPathway,
  setPathwaySide,
  togglePlay,
} from '../../app/actions';
import { currentPathway, schedule } from '../../app/pathway-state';
import { SIDES, pathway, pathwaySide, playing, simTime, speed } from '../../app/state';
import { PATHWAYS, PATHWAY_IDS } from '../../content/pathways';
import './PathwaysControls.css';
import { Select } from './Select';

export function formatMs(ms: number): string {
  return ms < 10 ? `${ms.toFixed(1)} ms` : `${Math.round(ms)} ms`;
}

export function PathwaysControls() {
  const def = currentPathway.value;
  const total = schedule.value.total;
  const now = Math.min(simTime.value, total);
  return (
    <>
      <div class="ctl-group" role="group" aria-label="Pathway">
        <Select
          id="pathway-select"
          label="Pathway"
          value={pathway.value}
          options={PATHWAY_IDS.map((id) => ({ value: id, label: PATHWAYS[id]!.verb }))}
          onChange={setPathway}
        />
      </div>
      {def.sides === 'choice' && def.sideLabels && (
        <div class="ctl-group" role="group" aria-label="Side">
          {SIDES.map((s) => (
            <button
              key={s}
              type="button"
              class="seg"
              aria-pressed={pathwaySide.value === s}
              onClick={() => setPathwaySide(s)}
            >
              {def.sideLabels![s]}
            </button>
          ))}
        </div>
      )}
      <div class="ctl-group pw-transport" role="group" aria-label="Playback">
        <button
          type="button"
          class="icon-button"
          aria-pressed={playing.value}
          aria-keyshortcuts="Space"
          title={playing.value ? 'Pause (space)' : 'Play (space)'}
          onClick={togglePlay}
        >
          {playing.value ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
          <span class="sr-only">{playing.value ? 'Pause' : 'Play'}</span>
        </button>
        <button
          type="button"
          class="icon-button"
          aria-keyshortcuts="R"
          title="Restart (R)"
          onClick={restartPathway}
        >
          <RotateCcw aria-hidden="true" />
          <span class="sr-only">Restart</span>
        </button>
        <input
          class="range pw-scrub"
          type="range"
          min={0}
          max={total}
          step={total / 400}
          value={now}
          aria-label="Time"
          aria-valuetext={formatMs(now)}
          onInput={(e) => scrubTo(Number(e.currentTarget.value))}
        />
        <span class="pw-time" aria-hidden="true">
          {formatMs(now)}
        </span>
        <button
          type="button"
          class="seg pw-speed"
          aria-keyshortcuts="S"
          title="Playback speed (S)"
          onClick={cycleSpeed}
        >
          {speed.value}x
        </button>
      </div>
    </>
  );
}
