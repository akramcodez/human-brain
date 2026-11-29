import { batch, effect } from '@preact/signals';
import { THEME_KEY } from './actions';
import {
  braak,
  dbs,
  disorder,
  focus,
  generalise,
  lesions,
  levodopa,
  msSeverity,
  msTarget,
  pdLoss,
  strokeTime,
  territory,
  treatedAt,
  warm,
  drug,
  myelin,
  neuronScene,
  tempC,
  transmitter,
  explode,
  hemisphere,
  mode,
  pathway,
  pathwaySide,
  selected,
  presenting,
  showLabels,
  slicePlane,
  slicePos,
  systemPrefersDark,
  theme,
  themeChoice,
  view,
} from './state';
import { readStore } from './storage';
import { URL_DEFAULTS, decodeHash, encodeHash, type UrlState } from './url';

function applyHash(): void {
  const parsed = { ...URL_DEFAULTS, ...decodeHash(window.location.hash) };
  batch(() => {
    mode.value = parsed.mode;
    showLabels.value = parsed.showLabels;
    view.value = parsed.view;
    slicePlane.value = parsed.plane;
    slicePos.value = parsed.pos;
    explode.value = parsed.explode;
    hemisphere.value = parsed.hemi;
    selected.value = parsed.sel;
    pathway.value = parsed.pw;
    pathwaySide.value = parsed.side;
    neuronScene.value = parsed.ns;
    myelin.value = parsed.myelin;
    tempC.value = parsed.temp;
    drug.value = parsed.drug;
    transmitter.value = parsed.tx;
    disorder.value = parsed.d;
    territory.value = parsed.terr;
    strokeTime.value = parsed.time;
    treatedAt.value = parsed.treat;
    pdLoss.value = parsed.loss;
    levodopa.value = parsed.ld;
    dbs.value = parsed.dbs;
    braak.value = parsed.braak;
    focus.value = parsed.foc;
    generalise.value = parsed.gen;
    msTarget.value = parsed.ms;
    msSeverity.value = parsed.sev;
    warm.value = parsed.warm;
    lesions.value = parsed.les;
    presenting.value = parsed.present;
  });
}

function currentState(): UrlState {
  return {
    mode: mode.value,
    showLabels: showLabels.value,
    view: view.value,
    plane: slicePlane.value,
    pos: slicePos.value,
    explode: explode.value,
    hemi: hemisphere.value,
    sel: selected.value,
    pw: pathway.value,
    side: pathwaySide.value,
    ns: neuronScene.value,
    myelin: myelin.value,
    temp: tempC.value,
    drug: drug.value,
    tx: transmitter.value,
    d: disorder.value,
    terr: territory.value,
    time: Math.round(strokeTime.value),
    treat: treatedAt.value,
    loss: pdLoss.value,
    ld: levodopa.value,
    dbs: dbs.value,
    braak: braak.value,
    foc: focus.value,
    gen: generalise.value,
    ms: msTarget.value,
    sev: msSeverity.value,
    warm: warm.value,
    les: lesions.value,
    present: presenting.value,
  };
}

function landmark(state: UrlState): string {
  return `${state.mode}|${state.view}|${state.sel ?? ''}|${state.pw}|${state.ns}|${state.d}`;
}

export function installUrlSync(): () => void {
  applyHash();
  let lastLandmark = landmark(currentState());
  let timer: ReturnType<typeof setTimeout> | undefined;

  const stop = effect(() => {
    const state = currentState();
    const hash = encodeHash(state);
    if (hash === window.location.hash) return;
    clearTimeout(timer);
    const mark = landmark(state);
    if (mark !== lastLandmark) {
      lastLandmark = mark;
      history.pushState(null, '', hash);
    } else {
      timer = setTimeout(() => history.replaceState(null, '', hash), 300);
    }
  });

  const onPop = () => {
    applyHash();
    lastLandmark = landmark(currentState());
  };
  window.addEventListener('popstate', onPop);
  window.addEventListener('hashchange', onPop);
  return () => {
    stop();
    clearTimeout(timer);
    window.removeEventListener('popstate', onPop);
    window.removeEventListener('hashchange', onPop);
  };
}

export function installThemeSync(root: HTMLElement = document.documentElement): () => void {
  const stored = readStore(THEME_KEY);
  if (stored === 'paper' || stored === 'lab') themeChoice.value = stored;

  const media = window.matchMedia('(prefers-color-scheme: dark)');
  systemPrefersDark.value = media.matches;
  const onChange = (event: MediaQueryListEvent) => {
    systemPrefersDark.value = event.matches;
  };
  media.addEventListener('change', onChange);

  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  const stop = effect(() => {
    root.dataset.theme = theme.value;
    meta?.setAttribute('content', theme.value === 'lab' ? '#111214' : '#f1f0ed');
  });

  return () => {
    stop();
    media.removeEventListener('change', onChange);
  };
}
