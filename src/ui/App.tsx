import { Analytics } from '@vercel/analytics/react';
import { ChevronDown } from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';
import { MODE_LABELS, announcement, listOpen, mode, selected } from '../app/state';
import { AnatomyControls } from './components/AnatomyControls';
import { DisordersControls } from './components/DisordersControls';
import { DisordersPanel } from './components/DisordersPanel';
import { HelpDialog } from './components/HelpDialog';
import { Hints } from './components/Hints';
import { Inspector } from './components/Inspector';
import { LookPanel } from './components/LookPanel';
import { NeuronControls } from './components/NeuronControls';
import { NeuronPanel } from './components/NeuronPanel';
import { PathwaysControls } from './components/PathwaysControls';
import { Presenter } from './components/Presenter';
import { Rail } from './components/Rail';
import { Resizer } from './components/Resizer';
import { Stage } from './components/Stage';
import { StageCard } from './components/StageCard';
import { StructureList } from './components/StructureList';
import { LiveRegion, Toast, UpdateToast } from './components/Toast';
import './App.css';

const lookTest = new URLSearchParams(window.location.search).has('look');

function SheetContent() {
  switch (mode.value) {
    case 'anatomy': {
      const open = listOpen.value;
      const sel = selected.value;
      return sel && !open ? (
        <Inspector />
      ) : (
        <StructureList autoFocus={open} closable={open && !!sel} />
      );
    }
    case 'pathways':
      return <StageCard />;
    case 'neuron':
      return <NeuronPanel />;
    default:
      return <DisordersPanel />;
  }
}

export function App() {
  const current = mode.value;
  const idle = current === 'anatomy' && !selected.value && !listOpen.value;
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => setCollapsed(false), [current, selected.value, listOpen.value]);
  return (
    <>
      <Rail label={`${MODE_LABELS[current]} controls`}>
        {current === 'anatomy' ? (
          <AnatomyControls />
        ) : current === 'pathways' ? (
          <PathwaysControls />
        ) : current === 'neuron' ? (
          <NeuronControls />
        ) : (
          <DisordersControls />
        )}
      </Rail>
      <Stage label={`${MODE_LABELS[current]} view`} />
      <aside
        class={`sheet glass${idle ? ' is-idle' : ''}${collapsed ? ' is-collapsed' : ''}`}
        aria-label="Details"
      >
        <button
          type="button"
          class="sheet__handle"
          aria-expanded={!collapsed}
          aria-controls="sheet-body"
          onClick={() => setCollapsed(!collapsed)}
        >
          <ChevronDown aria-hidden="true" />
          <span class="sr-only">{collapsed ? 'Show details' : 'Hide details'}</span>
        </button>
        <div id="sheet-body" class="sheet__scroll">
          <SheetContent />
        </div>
        <Resizer side="sheet" />
      </aside>
      {lookTest && <LookPanel />}
      <Hints />
      <Toast />
      <UpdateToast />
      <HelpDialog />
      <Presenter />
      <LiveRegion text={announcement.value} />
      <Analytics />
    </>
  );
}
