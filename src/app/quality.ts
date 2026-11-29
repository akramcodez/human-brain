import { readStore, writeStore } from './storage';

export const QUALITY_KEY = 'hb.quality';
export const QUALITY_CHOICES = ['auto', 'high', 'low'] as const;
export type QualityChoice = (typeof QUALITY_CHOICES)[number];

export function readQualityChoice(): QualityChoice {
  const stored = readStore(QUALITY_KEY);
  return stored === 'high' || stored === 'low' ? stored : 'auto';
}

export function writeQualityChoice(choice: QualityChoice): void {
  writeStore(QUALITY_KEY, choice);
}
