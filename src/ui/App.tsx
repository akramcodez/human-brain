import { MODE_LABELS, announcement, listOpen, mode } from '../app/state';
import { AnatomyControls } from './components/AnatomyControls';
import { Capsule } from './components/Capsule';
import { Inspector } from './components/Inspector';
import { LookPanel } from './components/LookPanel';
import { NeuronControls } from './components/NeuronControls';
import { NeuronPanel } from './components/NeuronPanel';
import { PathwaysControls } from './components/PathwaysControls';
import { Stage } from './components/Stage';
import { StageCard } from './components/StageCard';
import { StructureList } from './components/StructureList';
import { LiveRegion, Toast } from './components/Toast';
import { TopBar } from './components/TopBar';
import './App.css';

const MODE_HINTS = {
  anatomy: 'Turn it, peel it, slice it.',
  pathways: 'Watch a signal travel, stage by stage.',
  disorders: 'See what changes when part of it fails.',
} as const;

const lookTest = new URLSearchParams(window.location.search).has('look');

export function App() {
  const current = mode.value;
  return (
    <>
      <TopBar />
      <Stage label={`${MODE_LABELS[current]} view`} />
      {lookTest && <LookPanel />}
      <Capsule label={`${MODE_LABELS[current]} controls`}>
        {current === 'anatomy' ? (
          <AnatomyControls />
        ) : current === 'pathways' ? (
          <PathwaysControls />
        ) : current === 'neuron' ? (
          <NeuronControls />
        ) : (
          <div class="capsule__group">
            <span class="capsule__hint">{MODE_HINTS[current]}</span>
          </div>
        )}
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
      {current === 'anatomy' && listOpen.value && <StructureList />}
      {current === 'anatomy' && <Inspector />}
      {current === 'pathways' && <StageCard />}
      {current === 'neuron' && <NeuronPanel />}
      <Toast />
      <LiveRegion text={announcement.value} />
    </>
  );
}
