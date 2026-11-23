import { effect } from '@preact/signals';
import { stageStatus, theme } from '../app/state';
import { Engine } from './engine';
import { getStage, setStage } from './stage-ref';
import type { Stage } from './stage-ref';

export async function mountStage(canvas: HTMLCanvasElement): Promise<Stage> {
  const engine = new Engine(canvas);
  const stops: Array<() => void> = [];
  stops.push(effect(() => engine.setTheme(theme.value)));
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
    await engine.loadBrain(new URL('assets/brain.glb', document.baseURI).href);
    stageStatus.value = 'ready';
  } catch (error) {
    console.error(error);
    stageStatus.value = 'error';
  }
  return stage;
}
