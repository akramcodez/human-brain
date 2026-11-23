import { MODE_LABELS, announcement, mode } from '../app/state';
import { Capsule } from './components/Capsule';
import { LiveRegion, Toast } from './components/Toast';
import { TopBar } from './components/TopBar';
import './App.css';

const MODE_HINTS = {
  anatomy: 'Turn it, peel it, slice it.',
  pathways: 'Watch a signal travel, stage by stage.',
  neuron: 'Zoom into one cell and fire it.',
  disorders: 'See what changes when part of it fails.',
} as const;

export function App() {
  const current = mode.value;
  return (
    <>
      <TopBar />
      <main class="stage" id="stage" aria-label={`${MODE_LABELS[current]} view`}>
        <div class="stage__placeholder" aria-hidden="true">
          <div class="stage__ring" />
        </div>
      </main>
      <Capsule label={`${MODE_LABELS[current]} controls`}>
        <div class="capsule__group">
          <span class="capsule__hint">{MODE_HINTS[current]}</span>
        </div>
        <div class="capsule__group" aria-hidden="true">
          <kbd>1</kbd>
          <kbd>4</kbd>
          <span class="capsule__hint">modes</span>
          <kbd>L</kbd>
          <span class="capsule__hint">labels</span>
          <kbd>T</kbd>
          <span class="capsule__hint">theme</span>
        </div>
      </Capsule>
      <Toast />
      <LiveRegion text={announcement.value} />
    </>
  );
}
