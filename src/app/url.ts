import { isMode, type Mode } from './state';

export interface UrlState {
  mode: Mode;
  showLabels: boolean;
}

export const URL_DEFAULTS: UrlState = { mode: 'anatomy', showLabels: true };

export function encodeHash(state: UrlState): string {
  const params = new URLSearchParams();
  params.set('m', state.mode);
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
  return out;
}
