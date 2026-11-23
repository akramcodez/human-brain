import type { Engine } from './engine';

export interface Stage {
  engine: Engine;
  dispose(): void;
}

let current: Stage | null = null;

export function getStage(): Stage | null {
  return current;
}

export function setStage(stage: Stage | null): void {
  current = stage;
}
