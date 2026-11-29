import { Pause, Play, Zap } from 'lucide-preact';
import { cycleNeuronSpeed, fireOnce, setNeuronScene, toggleContinuous } from '../../app/actions';
import {
  NEURON_SCENES,
  NEURON_SCENE_LABELS,
  continuous,
  neuronScene,
  neuronSpeed,
} from '../../app/state';
import './AnatomyControls.css';
import './PathwaysControls.css';

export function NeuronControls() {
  const on = continuous.value;
  return (
    <>
      <div class="ctl-group" role="group" aria-label="Scale">
        {NEURON_SCENES.map((s) => (
          <button
            key={s}
            type="button"
            class="seg"
            aria-pressed={neuronScene.value === s}
            onClick={() => setNeuronScene(s)}
          >
            {NEURON_SCENE_LABELS[s]}
          </button>
        ))}
      </div>
      <div class="ctl-group" role="group" aria-label="Stimulus">
        <button
          type="button"
          class="icon-button"
          aria-keyshortcuts="F"
          title="Fire once (F)"
          onClick={fireOnce}
        >
          <Zap aria-hidden="true" />
          <span class="sr-only">Fire once</span>
        </button>
        <button
          type="button"
          class="icon-button"
          aria-pressed={on}
          aria-keyshortcuts="Space"
          title={on ? 'Stop stimulating (space)' : 'Stimulate continuously (space)'}
          onClick={toggleContinuous}
        >
          {on ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
          <span class="sr-only">{on ? 'Stop stimulating' : 'Stimulate continuously'}</span>
        </button>
        <button
          type="button"
          class="seg pw-speed"
          title="Change how much time is slowed"
          onClick={cycleNeuronSpeed}
        >
          slowed {Math.round(1 / neuronSpeed.value)}x
        </button>
      </div>
    </>
  );
}
