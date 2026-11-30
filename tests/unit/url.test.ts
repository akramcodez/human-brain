import { describe, expect, it } from 'vitest';
import { URL_DEFAULTS, decodeHash, encodeHash, type UrlState } from '../../src/app/url';

describe('url hash', () => {
  it('round trips every field', () => {
    const anatomy: UrlState = {
      ...URL_DEFAULTS,
      showLabels: false,
      view: 'slice',
      plane: 'sagittal',
      pos: 0.38,
      explode: 0.25,
      hemi: 'l',
      sel: 'hippocampus_l',
    };
    expect({ ...URL_DEFAULTS, ...decodeHash(encodeHash(anatomy)) }).toEqual(anatomy);
    const pathways: UrlState = { ...URL_DEFAULTS, mode: 'pathways', pw: 'move', side: 'r' };
    expect({ ...URL_DEFAULTS, ...decodeHash(encodeHash(pathways)) }).toEqual(pathways);
    const neuron: UrlState = {
      ...URL_DEFAULTS,
      mode: 'neuron',
      ns: 'synapse',
      myelin: false,
      temp: 20,
      drug: 'ssri',
      tx: 'serotonin',
    };
    expect({ ...URL_DEFAULTS, ...decodeHash(encodeHash(neuron)) }).toEqual(neuron);
  });

  it('omits defaults', () => {
    expect(encodeHash(URL_DEFAULTS)).toBe('#m=anatomy');
  });

  it('only writes slice fields in slice view', () => {
    expect(encodeHash({ ...URL_DEFAULTS, view: 'deep', plane: 'axial', pos: 0.2 })).toBe(
      '#m=anatomy&v=deep',
    );
  });

  it('writes anatomy fields only in anatomy mode', () => {
    const anatomy = {
      view: 'slice',
      plane: 'coronal',
      pos: 0.5,
      explode: 0.4,
      hemi: 'r',
      sel: 'thalamus_l',
    } as const;
    expect(encodeHash({ ...URL_DEFAULTS, ...anatomy, mode: 'neuron', ns: 'synapse' })).toBe(
      '#m=neuron&ns=synapse',
    );
    expect(encodeHash({ ...URL_DEFAULTS, ...anatomy, mode: 'disorders' })).toBe(
      '#m=disorders&d=stroke&terr=lmca&time=60',
    );
    expect(encodeHash({ ...URL_DEFAULTS, ...anatomy, mode: 'pathways', pw: 'hear' })).toBe(
      '#m=pathways&pw=hear&side=l',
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

  it('writes neuron fields only in neuron mode', () => {
    expect(encodeHash({ ...URL_DEFAULTS, ns: 'membrane', drug: 'ttx' })).toBe('#m=anatomy');
    expect(encodeHash({ ...URL_DEFAULTS, mode: 'neuron' })).toBe('#m=neuron&ns=neuron');
    expect(
      encodeHash({ ...URL_DEFAULTS, mode: 'neuron', ns: 'membrane', myelin: false, temp: 18.5 }),
    ).toBe('#m=neuron&ns=membrane&my=0&temp=18.5');
    expect(decodeHash('#ns=brain&drug=coffee&tx=water&temp=x')).toEqual({});
    expect(decodeHash('#temp=99')).toEqual({ temp: 37 });
  });

  it('accepts hashes with or without the leading #', () => {
    expect(decodeHash('m=neuron')).toEqual({ mode: 'neuron' });
    expect(decodeHash('')).toEqual({});
  });

  it('keeps presenter mode in shared links', () => {
    const state: UrlState = { ...URL_DEFAULTS, present: true };
    expect(encodeHash(state)).toContain('present=1');
    expect(decodeHash(encodeHash(state)).present).toBe(true);
    expect(encodeHash(URL_DEFAULTS)).not.toContain('present');
  });
});
