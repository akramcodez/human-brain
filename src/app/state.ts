import { signal, computed } from '@preact/signals';

export const MODES = ['anatomy', 'pathways', 'neuron', 'disorders'] as const;
export type Mode = (typeof MODES)[number];

export const MODE_LABELS: Record<Mode, string> = {
  anatomy: 'Anatomy',
  pathways: 'Pathways',
  neuron: 'Neuron',
  disorders: 'Disorders',
};

export type ThemeChoice = 'auto' | 'paper' | 'lab';
export type Theme = 'paper' | 'lab';

export const mode = signal<Mode>('anatomy');
export const themeChoice = signal<ThemeChoice>('auto');
export const systemPrefersDark = signal(false);
export const showLabels = signal(true);
export const toast = signal<{ id: number; text: string } | null>(null);
export const announcement = signal('');
export const stageStatus = signal<'loading' | 'ready' | 'error' | 'unsupported'>('loading');

export const theme = computed<Theme>(() => {
  const choice = themeChoice.value;
  if (choice !== 'auto') return choice;
  return systemPrefersDark.value ? 'lab' : 'paper';
});

export function isMode(value: unknown): value is Mode {
  return typeof value === 'string' && (MODES as readonly string[]).includes(value);
}
