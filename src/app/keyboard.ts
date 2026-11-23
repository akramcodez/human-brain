import { setModeByIndex, toggleLabels, toggleTheme } from './actions';

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
}

export function handleKey(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return false;
  if (isTyping(event.target)) return false;

  const key = event.key;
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
