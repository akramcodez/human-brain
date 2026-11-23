import { batch } from '@preact/signals';
import { TIME_MAX } from '../sim/stroke';
import {
  disorder,
  lesionTool,
  seizureOn,
  strokeRunning,
  strokeTime,
  treatedAt,
  type Disorder,
} from './state';

export function setDisorder(d: Disorder) {
  batch(() => {
    disorder.value = d;
    strokeRunning.value = false;
    seizureOn.value = false;
    lesionTool.value = false;
  });
}

export function toggleStrokeClock() {
  batch(() => {
    if (!strokeRunning.value && strokeTime.value >= TIME_MAX) {
      strokeTime.value = 0;
      treatedAt.value = null;
    }
    strokeRunning.value = !strokeRunning.value;
  });
}

export function resetStroke() {
  batch(() => {
    strokeRunning.value = false;
    strokeTime.value = 0;
    treatedAt.value = null;
  });
}

export function toggleSeizure() {
  seizureOn.value = !seizureOn.value;
}
