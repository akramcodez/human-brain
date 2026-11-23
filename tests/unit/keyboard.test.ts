import { beforeEach, describe, expect, it } from 'vitest';
import { handleKey } from '../../src/app/keyboard';
import { mode, showLabels, theme, themeChoice } from '../../src/app/state';

function key(k: string, init: KeyboardEventInit = {}, target?: EventTarget) {
  const event = new KeyboardEvent('keydown', { key: k, ...init });
  if (target) Object.defineProperty(event, 'target', { value: target });
  return handleKey(event);
}

describe('keyboard shortcuts', () => {
  beforeEach(() => {
    mode.value = 'anatomy';
    showLabels.value = true;
    themeChoice.value = 'paper';
  });

  it('number keys switch modes', () => {
    expect(key('3')).toBe(true);
    expect(mode.value).toBe('neuron');
    expect(key('9')).toBe(false);
    expect(mode.value).toBe('neuron');
  });

  it('L toggles labels and T toggles theme', () => {
    key('l');
    expect(showLabels.value).toBe(false);
    key('T');
    expect(theme.value).toBe('lab');
  });

  it('ignores shortcuts with modifiers or while typing', () => {
    expect(key('2', { metaKey: true })).toBe(false);
    expect(key('2', {}, document.createElement('input'))).toBe(false);
    expect(mode.value).toBe('anatomy');
  });
});
