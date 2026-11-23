import {
  VIEWS,
  VIEW_LABELS,
  listOpen,
  selected,
  view,
  type AnatomyView,
  MODES,
  MODE_LABELS,
  announcement,
  mode,
  showLabels,
  theme,
  themeChoice,
  toast,
  type Mode,
} from './state';
import { writeStore } from './storage';

export const THEME_KEY = 'hb.theme';

export function setMode(next: Mode): void {
  if (mode.value === next) return;
  mode.value = next;
  announcement.value = `${MODE_LABELS[next]} mode`;
}

export function setModeByIndex(index: number): void {
  const next = MODES[index];
  if (next) setMode(next);
}

export function toggleLabels(): void {
  showLabels.value = !showLabels.value;
  announcement.value = showLabels.value ? 'Labels on' : 'Labels off';
}

export function toggleTheme(): void {
  const next = theme.value === 'paper' ? 'lab' : 'paper';
  themeChoice.value = next;
  writeStore(THEME_KEY, next);
  announcement.value = next === 'paper' ? 'Paper theme' : 'Lab theme';
}

let toastId = 0;
let toastTimer: ReturnType<typeof setTimeout> | undefined;

export function showToast(text: string, ms = 3000): void {
  toastId += 1;
  toast.value = { id: toastId, text };
  announcement.value = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.value = null;
  }, ms);
}

export async function shareLink(): Promise<void> {
  const url = window.location.href;
  try {
    await navigator.clipboard.writeText(url);
    showToast('Link copied');
  } catch {
    showToast('Could not copy the link');
  }
}

export function setView(next: AnatomyView): void {
  if (view.value === next) return;
  view.value = next;
  announcement.value = `${VIEW_LABELS[next]} view`;
}

export function cycleView(): void {
  const i = VIEWS.indexOf(view.value);
  setView(VIEWS[(i + 1) % VIEWS.length]!);
}

export function selectPart(id: string | null): void {
  selected.value = id;
}

export function toggleList(open = !listOpen.value): void {
  listOpen.value = open;
}
