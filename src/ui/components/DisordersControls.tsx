import { Crosshair, Pause, Play, RotateCcw } from 'lucide-preact';
import {
  resetStroke,
  setDisorder,
  toggleSeizure,
  toggleStrokeClock,
} from '../../app/disorder-actions';
import {
  DISORDERS,
  DISORDER_LABELS,
  disorder,
  lesionTool,
  seizureOn,
  strokeRunning,
} from '../../app/state';
import './AnatomyControls.css';
import './PathwaysControls.css';

export function DisordersControls() {
  const which = disorder.value;
  return (
    <>
      <div class="ctl-group" role="group" aria-label="Disorder">
        {DISORDERS.map((d) => (
          <button
            key={d}
            type="button"
            class="seg"
            aria-pressed={which === d}
            onClick={() => setDisorder(d)}
          >
            {DISORDER_LABELS[d]}
          </button>
        ))}
      </div>
      {which === 'stroke' && (
        <div class="ctl-group" role="group" aria-label="Clock">
          <button
            type="button"
            class="icon-button"
            aria-pressed={strokeRunning.value}
            aria-keyshortcuts="Space"
            title={strokeRunning.value ? 'Pause the clock (space)' : 'Run the clock (space)'}
            onClick={toggleStrokeClock}
          >
            {strokeRunning.value ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
            <span class="sr-only">{strokeRunning.value ? 'Pause the clock' : 'Run the clock'}</span>
          </button>
          <button type="button" class="icon-button" title="Back to minute 0" onClick={resetStroke}>
            <RotateCcw aria-hidden="true" />
            <span class="sr-only">Back to minute 0</span>
          </button>
        </div>
      )}
      {which === 'epilepsy' && (
        <div class="ctl-group" role="group" aria-label="Seizure">
          <button
            type="button"
            class="icon-button"
            aria-pressed={seizureOn.value}
            aria-keyshortcuts="Space"
            title={seizureOn.value ? 'Stop the seizure (space)' : 'Start a seizure (space)'}
            onClick={toggleSeizure}
          >
            {seizureOn.value ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
            <span class="sr-only">{seizureOn.value ? 'Stop the seizure' : 'Start a seizure'}</span>
          </button>
        </div>
      )}
      {which === 'lesion' && (
        <div class="ctl-group" role="group" aria-label="Lesions">
          <button
            type="button"
            class="icon-button"
            aria-pressed={lesionTool.value}
            title={lesionTool.value ? 'Stop placing lesions (Esc)' : 'Place lesions by clicking'}
            onClick={() => (lesionTool.value = !lesionTool.value)}
          >
            <Crosshair aria-hidden="true" />
            <span class="sr-only">Place lesions</span>
          </button>
        </div>
      )}
    </>
  );
}
