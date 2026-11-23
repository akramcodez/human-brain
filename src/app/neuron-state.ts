import { effect, signal } from '@preact/signals';
import { NeuronSim, type Readout } from '../sim/neuron-sim';
import {
  continuous,
  drug,
  mode,
  myelin,
  neuronSpeed,
  releaseP,
  stimAmp,
  stimDur,
  tempC,
  transmitter,
} from './state';

export const sim = new NeuronSim();
export const readout = signal<Readout>(sim.readout());

const READOUT_MS = 125;
const MAX_FRAME_S = 0.1;

/** Keeps the model's parameters in step with the UI and runs it while Neuron mode is open. */
export function installNeuronDriver(): () => void {
  const stopParams = effect(() => {
    sim.setParams({
      stimAmp: stimAmp.value,
      stimDur: stimDur.value,
      continuous: continuous.value,
      myelin: myelin.value,
      tempC: tempC.value,
      drug: drug.value,
      transmitter: transmitter.value,
      pMax: releaseP.value,
    });
  });

  let raf = 0;
  let last = 0;
  let sinceReadout = 0;
  const tick = (now: number) => {
    const dt = last ? Math.min(MAX_FRAME_S, (now - last) / 1000) : 0;
    last = now;
    sim.advance(dt * 1000 * neuronSpeed.peek());
    sinceReadout += dt * 1000;
    if (sinceReadout >= READOUT_MS) {
      sinceReadout = 0;
      readout.value = sim.readout();
    }
    raf = requestAnimationFrame(tick);
  };

  const stopLoop = effect(() => {
    cancelAnimationFrame(raf);
    last = 0;
    if (mode.value === 'neuron') raf = requestAnimationFrame(tick);
    else continuous.value = false;
  });

  return () => {
    stopParams();
    stopLoop();
    cancelAnimationFrame(raf);
  };
}
