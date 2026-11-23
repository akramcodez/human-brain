import { Link2, SunMoon, Tags } from 'lucide-preact';
import { shareLink, toggleLabels, toggleTheme } from '../../app/actions';
import { showLabels, theme } from '../../app/state';
import { ModeSwitcher } from './ModeSwitcher';
import './TopBar.css';

export function TopBar() {
  const nextTheme = theme.value === 'paper' ? 'Lab' : 'Paper';
  return (
    <header class="top-bar">
      <div class="top-bar__brand">
        <h1 class="hand-title">The Human Brain</h1>
        <p class="top-bar__sub">an interactive atlas</p>
      </div>
      <ModeSwitcher />
      <div class="top-bar__tools">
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
      </div>
    </header>
  );
}
