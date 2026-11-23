import {
  NEURON_SCENES,
  TEMP_RANGE,
  type NeuronScene,
  HEMISPHERES,
  PLANES,
  SIDES,
  VIEWS,
  isMode,
  isOneOf,
  type AnatomyView,
  type Hemisphere,
  type Mode,
  type PathwaySide,
  type SlicePlane,
} from './state';
import { PATHWAYS } from '../content/pathways';
import { DRUGS, type Drug } from '../sim/hh';
import { TRANSMITTERS, type Transmitter } from '../sim/synapse';

export interface UrlState {
  mode: Mode;
  showLabels: boolean;
  view: AnatomyView;
  plane: SlicePlane;
  pos: number;
  explode: number;
  hemi: Hemisphere;
  sel: string | null;
  pw: string;
  side: PathwaySide;
  ns: NeuronScene;
  myelin: boolean;
  temp: number;
  drug: Drug;
  tx: Transmitter;
}

export const URL_DEFAULTS: UrlState = {
  mode: 'anatomy',
  showLabels: true,
  view: 'whole',
  plane: 'coronal',
  pos: 0.5,
  explode: 0,
  hemi: 'both',
  sel: null,
  pw: 'see',
  side: 'l',
  ns: 'neuron',
  myelin: true,
  temp: 6.3,
  drug: 'none',
  tx: 'glutamate',
};

const ID = /^[a-z0-9_]{1,64}$/;

function unit(value: string | null): number | undefined {
  if (value === null || value === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : undefined;
}

function round(n: number): string {
  return String(Math.round(n * 100) / 100);
}

export function encodeHash(state: UrlState): string {
  const params = new URLSearchParams();
  params.set('m', state.mode);
  if (state.mode === 'pathways') {
    params.set('pw', state.pw);
    if (PATHWAYS[state.pw]?.sides === 'choice') params.set('side', state.side);
  }
  if (state.mode === 'neuron') {
    params.set('ns', state.ns);
    if (!state.myelin) params.set('my', '0');
    if (Math.abs(state.temp - URL_DEFAULTS.temp) > 0.05)
      params.set('temp', String(Math.round(state.temp * 10) / 10));
    if (state.drug !== URL_DEFAULTS.drug) params.set('drug', state.drug);
    if (state.tx !== URL_DEFAULTS.tx) params.set('tx', state.tx);
  }
  if (state.view !== URL_DEFAULTS.view) params.set('v', state.view);
  if (state.view === 'slice') {
    params.set('plane', state.plane);
    params.set('pos', round(state.pos));
  }
  if (state.explode > 0.005) params.set('ex', round(state.explode));
  if (state.hemi !== 'both') params.set('hemi', state.hemi);
  if (state.sel) params.set('sel', state.sel);
  if (!state.showLabels) params.set('lb', '0');
  return `#${params.toString()}`;
}

export function decodeHash(hash: string): Partial<UrlState> {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const out: Partial<UrlState> = {};
  const m = params.get('m');
  if (isMode(m)) out.mode = m;
  const lb = params.get('lb');
  if (lb === '0') out.showLabels = false;
  else if (lb === '1') out.showLabels = true;
  const v = params.get('v');
  if (isOneOf(VIEWS, v)) out.view = v;
  const plane = params.get('plane');
  if (isOneOf(PLANES, plane)) out.plane = plane;
  const pos = unit(params.get('pos'));
  if (pos !== undefined) out.pos = pos;
  const ex = unit(params.get('ex'));
  if (ex !== undefined) out.explode = ex;
  const hemi = params.get('hemi');
  if (isOneOf(HEMISPHERES, hemi)) out.hemi = hemi;
  const sel = params.get('sel');
  if (sel && ID.test(sel)) out.sel = sel;
  const pw = params.get('pw');
  if (pw && Object.hasOwn(PATHWAYS, pw)) out.pw = pw;
  const side = params.get('side');
  if (isOneOf(SIDES, side)) out.side = side;
  const ns = params.get('ns');
  if (isOneOf(NEURON_SCENES, ns)) out.ns = ns;
  const my = params.get('my');
  if (my === '0') out.myelin = false;
  else if (my === '1') out.myelin = true;
  const temp = params.get('temp');
  if (temp !== null && temp !== '' && Number.isFinite(Number(temp))) {
    out.temp = Math.min(TEMP_RANGE[1], Math.max(TEMP_RANGE[0], Number(temp)));
  }
  const dr = params.get('drug');
  if (isOneOf(DRUGS, dr)) out.drug = dr;
  const tx = params.get('tx');
  if (isOneOf(TRANSMITTERS, tx)) out.tx = tx;
  return out;
}
