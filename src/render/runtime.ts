import { effect } from '@preact/signals';
import { mode, partIds, presenting, stageStatus, theme, view } from '../app/state';
import { installAnatomy } from './anatomy';
import { installDisorders } from './disorders';
import { Engine } from './engine';
import { Fibres } from './fibres';
import { installLabels } from './labels';
import { installNeuron } from './neuron';
import { installPathways } from './pathways';
import { installPlateMarks } from './platemarks';
import { getStage, setStage } from './stage-ref';
import type { Stage } from './stage-ref';

export async function mountStage(
  canvas: HTMLCanvasElement,
  labelHost: HTMLElement,
  marksHost: HTMLElement,
): Promise<Stage> {
  const engine = new Engine(canvas);
  const stops: Array<() => void> = [];
  stops.push(effect(() => engine.setTheme(theme.value)));
  stops.push(
    effect(() => {
      const slicing = mode.value === 'anatomy' && view.value === 'slice';
      engine.director.turntable = !presenting.value && !slicing;
    }),
  );
  engine.start();

  const stage: Stage = {
    engine,
    dispose() {
      for (const stop of stops) stop();
      engine.dispose();
      if (getStage() === stage) setStage(null);
    },
  };
  setStage(stage);

  try {
    const brain = await engine.loadBrain(new URL('assets/brain.glb', document.baseURI).href);
    if (getStage() !== stage) return stage;
    const anatomy = installAnatomy(engine, brain, canvas);
    const labels = installLabels(engine, brain, labelHost);
    const neuron = installNeuron(engine, brain);
    const marks = installPlateMarks(engine, brain, marksHost);
    stops.unshift(
      () => marks.dispose(),
      () => neuron.dispose(),
      () => labels.dispose(),
      () => anatomy.dispose(),
    );
    partIds.value = [...brain.parts.keys()];
    stageStatus.value = 'ready';
    const fibres = await Fibres.load(new URL('assets/', document.baseURI).href).catch(
      (error: unknown) => {
        console.error(error);
        return null;
      },
    );
    if (getStage() !== stage) {
      fibres?.dispose();
      return stage;
    }
    const pathways = installPathways(engine, brain, fibres);
    const disorders = installDisorders(engine, brain, fibres);
    stops.unshift(
      () => disorders.dispose(),
      () => pathways.dispose(),
    );
  } catch (error) {
    console.error(error);
    stageStatus.value = 'error';
  }
  return stage;
}
