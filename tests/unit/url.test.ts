import { describe, expect, it } from 'vitest';
import { URL_DEFAULTS, decodeHash, encodeHash, type UrlState } from '../../src/app/url';

describe('url hash', () => {
  it('round trips every field', () => {
    const state: UrlState = {
      mode: 'pathways',
      showLabels: false,
      view: 'slice',
      plane: 'sagittal',
      pos: 0.38,
      explode: 0.25,
      hemi: 'l',
      sel: 'hippocampus_l',
      pw: 'move',
      side: 'r',
    };
    expect(decodeHash(encodeHash(state))).toEqual(state);
  });

  it('omits defaults', () => {
    expect(encodeHash(URL_DEFAULTS)).toBe('#m=anatomy');
  });

  it('only writes slice fields in slice view', () => {
    expect(encodeHash({ ...URL_DEFAULTS, view: 'deep', plane: 'axial', pos: 0.2 })).toBe(
      '#m=anatomy&v=deep',
    );
  });

  it('ignores unknown keys and invalid values', () => {
    expect(decodeHash('#m=spleen&lb=maybe&zz=1&v=inside&plane=diagonal&hemi=x')).toEqual({});
    expect(decodeHash('#sel=<script>&pos=abc')).toEqual({});
  });

  it('clamps numbers into range', () => {
    expect(decodeHash('#pos=4&ex=-1')).toEqual({ pos: 1, explode: 0 });
  });

  it('writes pathway fields only in pathways mode', () => {
    expect(encodeHash({ ...URL_DEFAULTS, pw: 'hear', side: 'r' })).toBe('#m=anatomy');
    expect(encodeHash({ ...URL_DEFAULTS, mode: 'pathways', pw: 'hear', side: 'r' })).toBe(
      '#m=pathways&pw=hear&side=r',
    );
    expect(encodeHash({ ...URL_DEFAULTS, mode: 'pathways', pw: 'speak', side: 'r' })).toBe(
      '#m=pathways&pw=speak',
    );
    expect(decodeHash('#pw=toString&side=x')).toEqual({});
  });

  it('accepts hashes with or without the leading #', () => {
    expect(decodeHash('m=neuron')).toEqual({ mode: 'neuron' });
    expect(decodeHash('')).toEqual({});
  });
});
