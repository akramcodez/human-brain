import { describe, expect, it } from 'vitest';
import { URL_DEFAULTS, decodeHash, encodeHash } from '../../src/app/url';

describe('url hash', () => {
  it('round trips every field', () => {
    const state = { mode: 'pathways' as const, showLabels: false };
    expect(decodeHash(encodeHash(state))).toEqual(state);
  });

  it('omits default labels flag', () => {
    expect(encodeHash(URL_DEFAULTS)).toBe('#m=anatomy');
  });

  it('ignores unknown keys and invalid values', () => {
    expect(decodeHash('#m=spleen&lb=maybe&zz=1')).toEqual({});
  });

  it('accepts hashes with or without the leading #', () => {
    expect(decodeHash('m=neuron')).toEqual({ mode: 'neuron' });
    expect(decodeHash('')).toEqual({});
  });
});
