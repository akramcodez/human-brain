import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { CircleHelp, Link2, Presentation, SunMoon, Tags } from 'lucide-preact';
import {
  shareLink,
  toggleHelp,
  toggleLabels,
  togglePresenter,
  toggleTheme,
} from '../../app/actions';
import { THEME_NAMES, presenting, showLabels, theme } from '../../app/state';
import { ModeSwitcher } from './ModeSwitcher';
import { Resizer } from './Resizer';
import './Rail.css';

export function Rail({ label, children }: { label: string; children: ComponentChildren }) {
  const nextTheme = THEME_NAMES[theme.value === 'paper' ? 'lab' : 'paper'];
  const railRef = useRef<HTMLElement>(null);
  const controlsRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const rail = railRef.current;
    const controls = controlsRef.current;
    if (!rail || !controls) return;
    const root = document.documentElement.style;
    const narrow = window.matchMedia(
      '(max-width: 760px), (max-width: 900px) and (min-height: 600px)',
    );
    const measure = () => {
      if (narrow.matches) {
        root.setProperty('--top-h', `${rail.offsetHeight}px`);
        root.setProperty('--controls-h', `${controls.offsetHeight}px`);
      } else {
        root.removeProperty('--top-h');
        root.removeProperty('--controls-h');
      }
    };
    const observer = new ResizeObserver(measure);
    observer.observe(rail);
    observer.observe(controls);
    narrow.addEventListener('change', measure);
    measure();
    return () => {
      observer.disconnect();
      narrow.removeEventListener('change', measure);
    };
  }, []);
  return (
    <aside ref={railRef} class="rail glass" aria-label="Human Brain">
      <div class="rail__scroll">
        <h1 class="wordmark">Human Brain</h1>
        <ModeSwitcher />
        <section ref={controlsRef} class="rail__controls" aria-label={label}>
          {children}
        </section>
        <footer class="rail__tools">
          <button
            type="button"
            class="icon-button"
            aria-pressed={showLabels.value}
            aria-keyshortcuts="L"
            title="Labels (L)"
            onClick={toggleLabels}
          >
            <Tags aria-hidden="true" />
            <span class="sr-only">Labels</span>
          </button>
          <button
            type="button"
            class="icon-button"
            aria-keyshortcuts="T"
            title={`Switch to ${nextTheme} theme (T)`}
            onClick={toggleTheme}
          >
            <SunMoon aria-hidden="true" />
            <span class="sr-only">Switch to {nextTheme} theme</span>
          </button>
          <button
            type="button"
            class="icon-button"
            title="Copy link"
            onClick={() => void shareLink()}
          >
            <Link2 aria-hidden="true" />
            <span class="sr-only">Copy link to this view</span>
          </button>
          <button
            type="button"
            class="icon-button"
            aria-pressed={presenting.value}
            aria-keyshortcuts="P"
            title="Presenter mode (P)"
            onClick={togglePresenter}
          >
            <Presentation aria-hidden="true" />
            <span class="sr-only">Presenter mode</span>
          </button>
          <button
            type="button"
            class="icon-button"
            aria-haspopup="dialog"
            aria-keyshortcuts="?"
            title="Help and credits (?)"
            onClick={() => toggleHelp(true)}
          >
            <CircleHelp aria-hidden="true" />
            <span class="sr-only">Help and credits</span>
          </button>
        </footer>
      </div>
      <Resizer side="rail" />
    </aside>
  );
}
