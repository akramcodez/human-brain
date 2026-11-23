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

export function formatMs(ms: number): string {
  return ms < 10 ? `${ms.toFixed(1)} ms` : `${Math.round(ms)} ms`;
}

export function PathwaysControls() {
  const def = currentPathway.value;
  const total = schedule.value.total;
  const now = Math.min(simTime.value, total);
  return (
    <>
      <div class="capsule__group">
        <label class="sr-only" for="pathway-select">
          Pathway
        </label>
        <select
          id="pathway-select"
          class="select"
          value={pathway.value}
          onChange={(e) => setPathway(e.currentTarget.value)}
        >
          {PATHWAY_IDS.map((id) => (
            <option key={id} value={id}>
              {PATHWAYS[id]!.verb}
            </option>
          ))}
        </select>
      </div>
      {def.sides === 'choice' && def.sideLabels && (
        <div class="capsule__group" role="group" aria-label="Side">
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
      <div class="capsule__group pw-transport">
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
