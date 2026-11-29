import { setMode } from '../../app/actions';
import { MODES, MODE_LABELS, mode } from '../../app/state';
import './ModeSwitcher.css';

export function ModeSwitcher() {
  return (
    <nav class="modes" aria-label="Modes">
      {MODES.map((m, i) => (
        <button
          key={m}
          type="button"
          class="modes__item"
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
