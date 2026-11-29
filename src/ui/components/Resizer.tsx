import { useState } from 'preact/hooks';
import { PANEL_LIMITS, clampWidth, panelWidth, setPanelWidth } from '../../app/layout';
import type { Side } from '../../app/layout';
import './Resizer.css';

const STEP = 16;

export function Resizer({ side }: { side: Side }) {
  const [now, setNow] = useState(() => PANEL_LIMITS[side].fallback);
  const { min, max } = PANEL_LIMITS[side];
  const widthAt = (x: number) => (side === 'rail' ? x : window.innerWidth - x);

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const handle = e.currentTarget as HTMLElement;
    handle.setPointerCapture(e.pointerId);
    const root = document.documentElement;
    root.classList.add('is-resizing');
    handle.classList.add('is-active');
    const move = (ev: PointerEvent) => {
      setPanelWidth(side, widthAt(ev.clientX), false);
      setNow(panelWidth(side));
    };
    const up = (ev: PointerEvent) => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', up);
      root.classList.remove('is-resizing');
      handle.classList.remove('is-active');
      setPanelWidth(side, widthAt(ev.clientX));
      setNow(panelWidth(side));
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', up);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const grow = side === 'rail' ? 'ArrowRight' : 'ArrowLeft';
    const shrink = side === 'rail' ? 'ArrowLeft' : 'ArrowRight';
    let next: number | null;
    if (e.key === grow) next = panelWidth(side) + STEP;
    else if (e.key === shrink) next = panelWidth(side) - STEP;
    else if (e.key === 'Home') next = min;
    else if (e.key === 'End') next = max;
    else return;
    e.preventDefault();
    e.stopPropagation();
    setPanelWidth(side, clampWidth(side, next));
    setNow(panelWidth(side));
  };

  const reset = () => {
    setPanelWidth(side, null);
    setNow(panelWidth(side));
  };

  return (
    <div
      class={`resizer resizer--${side}`}
      role="separator"
      aria-orientation="vertical"
      aria-label={side === 'rail' ? 'Resize the left panel' : 'Resize the right panel'}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={now}
      tabIndex={0}
      title="Drag to resize, double-click to reset"
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      onDblClick={reset}
      onFocus={() => setNow(panelWidth(side))}
    />
  );
}
