import { effect } from '@preact/signals';
import { THEME_KEY } from './actions';
import { mode, showLabels, systemPrefersDark, theme, themeChoice } from './state';
import { readStore } from './storage';
import { URL_DEFAULTS, decodeHash, encodeHash } from './url';

function applyHash(): void {
  const parsed = { ...URL_DEFAULTS, ...decodeHash(window.location.hash) };
  mode.value = parsed.mode;
  showLabels.value = parsed.showLabels;
}

export function installUrlSync(): () => void {
  applyHash();
  let lastMode = mode.value;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const stop = effect(() => {
    const hash = encodeHash({ mode: mode.value, showLabels: showLabels.value });
    if (hash === window.location.hash) return;
    clearTimeout(timer);
    if (mode.value !== lastMode) {
      lastMode = mode.value;
      history.pushState(null, '', hash);
    } else {
      timer = setTimeout(() => history.replaceState(null, '', hash), 300);
    }
  });

  const onPop = () => {
    applyHash();
    lastMode = mode.value;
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
    meta?.setAttribute('content', theme.value === 'lab' ? '#0b1020' : '#f6f3eb');
  });

  return () => {
    stop();
    media.removeEventListener('change', onChange);
  };
}
