import { computed, effect, untracked } from '@preact/signals';
import { PLAYBACK_MS, currentPathway, schedule } from '../app/pathway-state';
import {
  mode,
  pathway,
  pathwaySide,
  playing,
  simTime,
  speed,
  theme,
  tractLengths,
} from '../app/state';
import type { SimEvent } from '../sim/scheduler';
import type { Brain, Part } from './brain';
import { PRESETS, type PresetName } from './director';
import type { Engine } from './engine';
import type { Fibres, TractPlay } from './fibres';

const IDLE_BASE = { paper: 0.16, lab: 0.07 } as const;
const ACTIVE_BASE = { paper: 0.22, lab: 0.12 } as const;
const VISITED_GLOW = 0.1;
const LIVE_GLOW = 0.6;

export const END_PAD = 1.12;

function contextVisible(p: Part): number {
  if (p.id.startsWith('retina') || p.id.startsWith('white_matter')) return 0;
  return p.system === 'ventricles' ? 0 : 1;
}

export function installPathways(engine: Engine, brain: Brain, fibres: Fibres | null) {
  const stops: Array<() => void> = [];
  const parts = [...brain.parts.values()];
  const active = () => mode.value === 'pathways';
  const started = computed(() => playing.value || simTime.value > 0);
  if (fibres) tractLengths.value = fibres.lengths();

  let structureEvents: SimEvent[] = [];

  stops.push(
    effect(() => {
      const on = active();
      if (mode.value !== 'disorders') fibres?.setShown(on);
      if (!on) {
        playing.value = false;
        return;
      }
      const s = schedule.value;
      structureEvents = s.events.filter((e) => e.kind === 'structure' && e.targets.length);
      const targeted = new Set(structureEvents.flatMap((e) => e.targets));
      for (const p of parts) {
        const t = p.target;
        const hit = targeted.has(p.id);
        t.visible = hit ? 1 : contextVisible(p);
        t.glass = hit ? (p.system === 'cortex' ? 0.45 : 0) : 1;
        t.dim = 0;
        t.lobe = 0;
        t.offset.set(0, 0, 0);
      }
      engine.setOutlined([]);
      if (!fibres) return;
      const plays = new Map<string, TractPlay>();
      if (started.value) {
        for (const e of s.events) {
          if (e.kind !== 'tract') continue;
          for (const id of e.targets) {
            plays.set(id, { start: e.start, end: e.end, reverse: e.reverse });
          }
        }
      }
      const th = theme.value;
      fibres.play(plays, IDLE_BASE[th], ACTIVE_BASE[th]);
    }),
  );

  stops.push(
    effect(() => {
      if (!active() || !pathway.value || !pathwaySide.value) return;
      untracked(() => {
        playing.value = false;
        simTime.value = 0;
        const name = currentPathway.value.preset as PresetName;
        engine.director.glideTo(PRESETS[name] ?? PRESETS.three_quarter);
      });
    }),
  );

  stops.push(
    effect(() => {
      if (!playing.value) return;
      untracked(() => {
        if (simTime.value >= schedule.value.total * END_PAD - 0.01) simTime.value = 0;
      });
    }),
  );

  stops.push(
    effect(() => {
      if (fibres && active()) fibres.setTime(simTime.value);
    }),
  );

  const removeLayer = engine.addLayer(
    {
      update(dt) {
        fibres?.update(dt);
        if (mode.peek() !== 'pathways') return;
        const s = schedule.peek();
        if (playing.peek()) {
          const limit = s.total * END_PAD;
          const next = simTime.peek() + dt * 1000 * (s.total / PLAYBACK_MS) * speed.peek();
          if (next >= limit) {
            simTime.value = limit;
            playing.value = false;
          } else {
            simTime.value = next;
          }
        }
        const now = simTime.peek();
        const fade = Math.max(2, s.total * 0.04);
        const glow = new Map<string, number>();
        for (const e of structureEvents) {
          if (now < e.start) continue;
          const level =
            now <= e.end
              ? LIVE_GLOW
              : VISITED_GLOW + (LIVE_GLOW - VISITED_GLOW) * Math.exp(-(now - e.end) / fade);
          for (const id of e.targets) glow.set(id, Math.max(glow.get(id) ?? 0, level));
        }
        for (const p of parts) p.target.glow = glow.get(p.id) ?? 0;
      },
      setTheme(next) {
        fibres?.setTheme(next);
      },
    },
    fibres?.root,
  );
  stops.push(removeLayer);

  return {
    dispose() {
      for (const stop of stops) stop();
      fibres?.dispose();
    },
  };
}
