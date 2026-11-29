import { readStore, writeStore } from './storage';

export type Side = 'rail' | 'sheet';

export const PANEL_LIMITS: Record<Side, { min: number; max: number; fallback: number }> = {
  rail: { min: 184, max: 360, fallback: 248 },
  sheet: { min: 264, max: 560, fallback: 352 },
};

const KEY = (side: Side) => `hb.${side}-width`;
const VAR = (side: Side) => `--${side}-user`;

export function clampWidth(side: Side, px: number): number {
  const { min, max } = PANEL_LIMITS[side];
  return Math.round(Math.min(max, Math.max(min, px)));
}

export function panelWidth(side: Side): number {
  const value = getComputedStyle(document.documentElement).getPropertyValue(`--${side}-w`);
  return parseFloat(value) || PANEL_LIMITS[side].fallback;
}

export function setPanelWidth(side: Side, px: number | null, persist = true): void {
  const style = document.documentElement.style;
  if (px === null) {
    style.removeProperty(VAR(side));
    if (persist) writeStore(KEY(side), '');
    return;
  }
  const width = clampWidth(side, px);
  style.setProperty(VAR(side), `${width}px`);
  if (persist) writeStore(KEY(side), String(width));
}

export function restorePanelWidths(): void {
  for (const side of ['rail', 'sheet'] as const) {
    const stored = Number(readStore(KEY(side)));
    if (stored > 0) setPanelWidth(side, stored, false);
  }
}
