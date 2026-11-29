import {
  fireOnce,
  toggleContinuous,
  cycleSpeed,
  restartPathway,
  togglePlay,
  cycleView,
  selectPart,
  setModeByIndex,
  toggleLabels,
  toggleList,
  toggleHelp,
  togglePresenter,
  toggleTheme,
} from './actions';
import { resetStroke, toggleSeizure, toggleStrokeClock } from './disorder-actions';
import { disorder, helpOpen, lesionTool, listOpen, mode, selected } from './state';

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
}

export function handleKey(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return false;
  if (isTyping(event.target)) return false;

  const key = event.key;
  if (key === '?') {
    toggleHelp();
    return true;
  }
  if (helpOpen.value) return false;
  if (key === 'Escape') {
    if (listOpen.value) {
      toggleList(false);
      return true;
    }
    if (selected.value) {
      selectPart(null);
      return true;
    }
    if (lesionTool.value) {
      lesionTool.value = false;
      return true;
    }
    return false;
  }
  if (mode.value === 'anatomy') {
    if (key === '/') {
      toggleList(true);
      return true;
    }
    if (key.toLowerCase() === 'v') {
      cycleView();
      return true;
    }
  }
  if (mode.value === 'pathways') {
    if (key === ' ') {
      togglePlay();
      return true;
    }
    if (key.toLowerCase() === 'r') {
      restartPathway();
      return true;
    }
    if (key.toLowerCase() === 's') {
      cycleSpeed();
      return true;
    }
  }
  if (mode.value === 'neuron') {
    if (key === ' ') {
      toggleContinuous();
      return true;
    }
    if (key.toLowerCase() === 'f') {
      fireOnce();
      return true;
    }
  }
  if (mode.value === 'disorders' && key === ' ') {
    if (disorder.value === 'stroke') {
      toggleStrokeClock();
      return true;
    }
    if (disorder.value === 'epilepsy') {
      toggleSeizure();
      return true;
    }
  }
  if (mode.value === 'disorders' && key.toLowerCase() === 'r' && disorder.value === 'stroke') {
    resetStroke();
    return true;
  }
  if (/^[1-4]$/.test(key)) {
    setModeByIndex(Number(key) - 1);
    return true;
  }
  switch (key.toLowerCase()) {
    case 'l':
      toggleLabels();
      return true;
    case 't':
      toggleTheme();
      return true;
    case 'p':
      togglePresenter();
      return true;
    default:
      return false;
  }
}

export function installKeyboard(target: Window = window): () => void {
  const listener = (event: KeyboardEvent) => {
    if (handleKey(event)) event.preventDefault();
  };
  target.addEventListener('keydown', listener);
  return () => target.removeEventListener('keydown', listener);
}
