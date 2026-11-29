import { useSignalEffect } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import { mode, presenting, selected, stageStatus } from '../../app/state';
import { readStore, writeStore } from '../../app/storage';
import './Hints.css';

const DRAG_KEY = 'hb.hint.drag';
const MODES_KEY = 'hb.hint.modes';
const IDLE_MS = 1500;
const MODES_HINT_MS = 8000;

type Hint = 'drag' | 'modes' | null;

export function Hints() {
  const [hint, setHint] = useState<Hint>(null);

  useSignalEffect(() => {
    if (stageStatus.value !== 'ready' || readStore(DRAG_KEY)) return;
    const events = ['pointerdown', 'wheel', 'keydown'] as const;
    const done = () => {
      writeStore(DRAG_KEY, '1');
      clearTimeout(timer);
      setHint((h) => (h === 'drag' ? null : h));
      for (const type of events) document.removeEventListener(type, done, true);
    };
    for (const type of events) document.addEventListener(type, done, true);
    const timer = setTimeout(() => {
      if (!presenting.peek()) setHint('drag');
    }, IDLE_MS);
    return () => {
      clearTimeout(timer);
      for (const type of events) document.removeEventListener(type, done, true);
    };
  });

  useSignalEffect(() => {
    if (!selected.value || mode.peek() !== 'anatomy' || readStore(MODES_KEY)) return;
    writeStore(MODES_KEY, '1');
    if (!presenting.peek()) setHint('modes');
  });

  useEffect(() => {
    if (hint !== 'modes') return;
    const timer = setTimeout(() => setHint(null), MODES_HINT_MS);
    return () => clearTimeout(timer);
  }, [hint]);

  useSignalEffect(() => {
    if (mode.value !== 'anatomy' || presenting.value) setHint(null);
  });

  if (hint === 'drag') {
    return (
      <p class="hint hint--drag" role="status">
        Drag to turn. Click any part.
      </p>
    );
  }
  if (hint === 'modes') {
    return (
      <p class="hint hint--modes" role="status">
        Now watch it work: try Pathways.
      </p>
    );
  }
  return null;
}
