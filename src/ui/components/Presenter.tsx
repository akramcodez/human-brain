import { useSignalEffect } from '@preact/signals';
import { useRef } from 'preact/hooks';
import { presenting } from '../../app/state';
import './Presenter.css';

export function Presenter() {
  const ring = useRef<HTMLDivElement>(null);

  useSignalEffect(() => {
    const root = document.documentElement;
    if (!presenting.value) {
      delete root.dataset.present;
      return;
    }
    root.dataset.present = '';
    const move = (e: PointerEvent) => {
      const el = ring.current;
      if (!el || e.pointerType !== 'mouse') return;
      el.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      el.hidden = false;
    };
    const leave = () => {
      if (ring.current) ring.current.hidden = true;
    };
    window.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerleave', leave);
    return () => {
      window.removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', leave);
      delete root.dataset.present;
    };
  });

  if (!presenting.value) return null;
  return <div ref={ring} class="presenter-ring" aria-hidden="true" hidden />;
}
