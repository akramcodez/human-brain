import { beforeEach, describe, expect, it } from 'vitest';
import { handleKey } from '../../src/app/keyboard';
import { helpOpen, mode, presenting, showLabels, theme, themeChoice } from '../../src/app/state';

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
    helpOpen.value = false;
    presenting.value = false;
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

  it('P toggles presenter mode', () => {
    expect(key('p')).toBe(true);
    expect(presenting.value).toBe(true);
    key('P');
    expect(presenting.value).toBe(false);
  });

  it('? opens help and other shortcuts wait until it closes', () => {
    expect(key('?')).toBe(true);
    expect(helpOpen.value).toBe(true);
    expect(key('2')).toBe(false);
    expect(mode.value).toBe('anatomy');
    key('?');
    expect(helpOpen.value).toBe(false);
  });
});
