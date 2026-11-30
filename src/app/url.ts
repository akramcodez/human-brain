import {
  DISORDERS,
  LESION_RADIUS,
  type Disorder,
  type LesionMm,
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
import { FOCI, type Focus } from '../sim/epilepsy';
import { MS_TRACTS, type MsTarget } from '../sim/ms';
import { TERRITORIES, TIME_MAX, type Territory } from '../sim/stroke';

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
  d: Disorder;
  terr: Territory;
  time: number;
  treat: number | null;
  loss: number;
  ld: boolean;
  dbs: boolean;
  braak: number;
  foc: Focus;
  gen: boolean;
  ms: MsTarget;
  sev: number;
  warm: boolean;
  les: LesionMm[];
  present: boolean;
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
  d: 'stroke',
  terr: 'lmca',
  time: 60,
  treat: null,
  loss: 0.7,
  ld: false,
  dbs: false,
  braak: 3,
  foc: 'temporal_l',
  gen: false,
  ms: 'optic',
  sev: 0.6,
  warm: false,
  les: [],
  present: false,
};

const MAX_LESIONS = 8;
const COORD_MM = 150;

const ID = /^[a-z0-9_]{1,64}$/;

function unit(value: string | null): number | undefined {
  if (value === null || value === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : undefined;
}

function clampNum(value: string | null, lo: number, hi: number): number | undefined {
  if (value === null || value === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : undefined;
}

function flag(params: URLSearchParams, key: string): boolean | undefined {
  const v = params.get(key);
  return v === '1' ? true : v === '0' ? false : undefined;
}

const tenth = (n: number) => Math.round(n * 10) / 10;

export function encodeLesions(list: readonly LesionMm[]): string {
  return list.map((l) => [...l.c.map(tenth), Math.round(l.r)].join(',')).join(';');
}

export function decodeLesions(text: string): LesionMm[] {
  const out: LesionMm[] = [];
  for (const part of text.split(';').slice(0, MAX_LESIONS)) {
    const n = part.split(',').map(Number);
    if (n.length !== 4 || !n.every(Number.isFinite)) continue;
    const [x, y, z, r] = n as [number, number, number, number];
    if ([x, y, z].some((v) => Math.abs(v) > COORD_MM)) continue;
    out.push({
      c: [tenth(x), tenth(y), tenth(z)],
      r: Math.min(LESION_RADIUS[1], Math.max(LESION_RADIUS[0], Math.round(r))),
    });
  }
  return out;
}

function encodeDisorder(state: UrlState, params: URLSearchParams): void {
  const D = URL_DEFAULTS;
  params.set('d', state.d);
  switch (state.d) {
    case 'stroke':
      params.set('terr', state.terr);
      params.set('time', String(Math.round(state.time)));
      if (state.treat !== null) params.set('treat', String(Math.round(state.treat)));
      break;
    case 'parkinson':
      params.set('loss', round(state.loss));
      if (state.ld) params.set('ld', '1');
      if (state.dbs) params.set('dbs', '1');
      break;
    case 'alzheimer':
      params.set('braak', String(state.braak));
      break;
    case 'epilepsy':
      if (state.foc !== D.foc) params.set('foc', state.foc);
      if (state.gen) params.set('gen', '1');
      break;
    case 'ms':
      params.set('ms', state.ms);
      params.set('sev', round(state.sev));
      if (state.warm) params.set('warm', '1');
      break;
    case 'lesion':
      if (state.les.length) params.set('les', encodeLesions(state.les));
      break;
  }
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
  if (state.mode === 'disorders') encodeDisorder(state, params);
  if (state.mode === 'anatomy') {
    if (state.view !== URL_DEFAULTS.view) params.set('v', state.view);
    if (state.view === 'slice') {
      params.set('plane', state.plane);
      params.set('pos', round(state.pos));
    }
    if (state.explode > 0.005) params.set('ex', round(state.explode));
    if (state.hemi !== 'both') params.set('hemi', state.hemi);
    if (state.sel) params.set('sel', state.sel);
  }
  if (!state.showLabels) params.set('lb', '0');
  if (state.present) params.set('present', '1');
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
  const d = params.get('d');
  if (isOneOf(DISORDERS, d)) out.d = d;
  const terr = params.get('terr');
  if (isOneOf(TERRITORIES, terr)) out.terr = terr;
  const time = clampNum(params.get('time'), 0, TIME_MAX);
  if (time !== undefined) out.time = Math.round(time);
  const treat = clampNum(params.get('treat'), 0, TIME_MAX);
  if (treat !== undefined) out.treat = Math.min(Math.round(treat), out.time ?? URL_DEFAULTS.time);
  const loss = clampNum(params.get('loss'), 0, 0.9);
  if (loss !== undefined) out.loss = loss;
  const ld = flag(params, 'ld');
  if (ld !== undefined) out.ld = ld;
  const dbs = flag(params, 'dbs');
  if (dbs !== undefined) out.dbs = dbs;
  const braak = clampNum(params.get('braak'), 0, 6);
  if (braak !== undefined) out.braak = Math.round(braak);
  const foc = params.get('foc');
  if (foc && Object.hasOwn(FOCI, foc)) out.foc = foc as Focus;
  const gen = flag(params, 'gen');
  if (gen !== undefined) out.gen = gen;
  const ms = params.get('ms');
  if (ms && Object.hasOwn(MS_TRACTS, ms)) out.ms = ms as MsTarget;
  const sev = unit(params.get('sev'));
  if (sev !== undefined) out.sev = sev;
  const warm = flag(params, 'warm');
  if (warm !== undefined) out.warm = warm;
  const les = params.get('les');
  if (les) out.les = decodeLesions(les);
  const present = flag(params, 'present');
  if (present !== undefined) out.present = present;
  return out;
}
