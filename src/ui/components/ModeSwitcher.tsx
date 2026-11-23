import { setMode } from '../../app/actions';
import { MODES, MODE_LABELS, mode } from '../../app/state';
import './ModeSwitcher.css';

export function ModeSwitcher() {
  const active = MODES.indexOf(mode.value);
  return (
    <nav
      class="mode-switcher glass"
      aria-label="Modes"
      style={{ '--count': MODES.length, '--i': active }}
    >
      <span class="mode-switcher__thumb" aria-hidden="true" />
      {MODES.map((m, i) => (
        <button
          key={m}
          type="button"
          class="mode-switcher__item"
          aria-pressed={m === mode.value}
          aria-keyshortcuts={String(i + 1)}
          onClick={() => setMode(m)}
        >
          {MODE_LABELS[m]}
        </button>
      ))}
    </nav>
  );
}
