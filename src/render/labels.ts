import { effect } from '@preact/signals';
import { Vector3 } from 'three';
import { mode, selected, showLabels, view, type AnatomyView } from '../app/state';
import { STRUCTURES, contentIdFor } from '../content/structures';
import type { Brain, Part } from './brain';
import type { Engine } from './engine';

const VIEW_LABELS: Record<AnatomyView, string[]> = {
  whole: [
    'precentral_gyrus',
    'postcentral_gyrus',
    'superior_temporal_gyrus',
    'occipital_lobe',
    'cerebellum',
    'pons',
    'inferior_frontal_gyrus',
    'superior_frontal_gyrus',
    'angular_gyrus',
    'medulla',
  ],
  lobes: [],
  deep: [
    'thalamus',
    'hippocampus',
    'amygdala',
    'caudate',
    'putamen',
    'lateral_ventricle',
    'hypothalamus',
    'corpus_callosum',
    'cerebellum',
    'fornix',
  ],
  split: [
    'cingulate_gyrus',
    'corpus_callosum',
    'thalamus',
    'cerebellum',
    'midbrain',
    'pons',
    'medulla',
    'fornix',
  ],
  slice: [
    'thalamus',
    'putamen',
    'caudate',
    'lateral_ventricle',
    'insula',
    'internal_capsule',
    'hippocampus',
    'globus_pallidus',
    'corpus_callosum',
    'amygdala',
  ],
};

const LOBES: Array<[string, string]> = [
  ['frontal', 'Frontal lobe'],
  ['parietal', 'Parietal lobe'],
  ['temporal', 'Temporal lobe'],
  ['occipital', 'Occipital lobe'],
];

const MAX_LABELS = 10;
const OCCLUSION_MS = 150;

interface Item {
  key: string;
  text: string;
  partId: string | null;
  owners: Part[];
  anchor: () => Vector3;
  el?: HTMLButtonElement;
  visible: boolean;
}

export function installLabels(engine: Engine, brain: Brain, host: HTMLElement) {
  const tmp = new Vector3();
  const lobeAnchors = new Map<string, { owners: Part[]; base: Vector3 }>();
  for (const [region] of LOBES) {
    for (const side of ['l', 'r'] as const) {
      const owners = [...brain.parts.values()].filter(
        (p) => p.system === 'cortex' && p.region === region && p.side === side,
      );
      if (!owners.length) continue;
      const base = new Vector3();
      for (const p of owners) base.add(p.anchor);
      base.divideScalar(owners.length);
      const out = base.clone().sub(brain.center).normalize().multiplyScalar(0.012);
      lobeAnchors.set(`${region}_${side}`, { owners, base: base.add(out) });
    }
  }

  const partItem = (part: Part): Item => {
    const entry = STRUCTURES[contentIdFor(part.id)];
    return {
      key: part.id,
      text: entry?.label ?? part.id,
      partId: part.id,
      owners: [part],
      anchor: () => anchorFor(part),
      visible: false,
    };
  };

  const anchorFor = (part: Part): Vector3 => {
    const off = part.state.offset;
    const clip = engine.clipPlane;
    const a = tmp.copy(part.anchor).add(off);
    if (!clip || clip.distanceToPoint(a) >= 0) return a.clone();
    const c = part.centroid.clone().add(off);
    if (clip.distanceToPoint(c) >= 0) return c;
    return clip.projectPoint(c, new Vector3());
  };

  let items: Item[] = [];

  const rebuild = () => {
    for (const item of items) item.el?.remove();
    items = [];
    if (!showLabels.value || mode.value === 'pathways' || mode.value === 'neuron') return;
    const v = view.value;
    const sel = selected.value;
    const keys = new Set<string>();
    const push = (item: Item) => {
      if (keys.has(item.key)) return;
      keys.add(item.key);
      items.push(item);
    };
    const selPart = sel ? brain.parts.get(sel) : undefined;
    if (selPart) push(partItem(selPart));
    if (v === 'lobes') {
      for (const [region, text] of LOBES) {
        for (const side of ['l', 'r']) {
          const entry = lobeAnchors.get(`${region}_${side}`);
          if (!entry) continue;
          push({
            key: `lobe_${region}_${side}`,
            text,
            partId: null,
            owners: entry.owners,
            anchor: () => entry.base.clone().add(entry.owners[0]!.state.offset),
            visible: false,
          });
        }
      }
    }
    for (const id of VIEW_LABELS[v]) {
      for (const pid of [id, `${id}_l`, `${id}_r`]) {
        const part = brain.parts.get(pid);
        if (part) push(partItem(part));
      }
    }
    for (const item of items) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'stage-label';
      if (item.partId && item.partId === sel) el.classList.add('is-selected');
      el.textContent = item.text;
      el.tabIndex = -1;
      el.style.opacity = '0';
      const partId = item.partId;
      if (partId) {
        el.addEventListener('click', () => {
          selected.value = selected.value === partId ? null : partId;
        });
      } else {
        el.classList.add('is-static');
      }
      host.appendChild(el);
      item.el = el;
    }
    lastOcclusion = 0;
  };

  let lastOcclusion = 0;
  const occluded = new Set<string>();

  const update = () => {
    if (!items.length) return;
    const now = performance.now();
    const camera = engine.director.camera;
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (now - lastOcclusion > OCCLUSION_MS) {
      lastOcclusion = now;
      occluded.clear();
      for (const item of items) {
        const visibleOwner = item.owners.some((p) => p.state.visible > 0.5);
        if (!visibleOwner || !engine.isVisible(item.anchor(), item.owners)) occluded.add(item.key);
      }
    }
    const placed: Array<[number, number, number, number]> = [];
    let count = 0;
    for (const item of items) {
      const el = item.el;
      if (!el) continue;
      const p = item.anchor().project(camera);
      const x = (p.x * 0.5 + 0.5) * w;
      const y = (-p.y * 0.5 + 0.5) * h;
      const onScreen = p.z < 1 && x > 8 && x < w - 8 && y > 8 && y < h - 8;
      let show = onScreen && !occluded.has(item.key) && count < MAX_LABELS;
      const bw = el.offsetWidth || 80;
      const bh = el.offsetHeight || 24;
      const rect: [number, number, number, number] = [x - bw / 2, y - bh - 10, bw, bh];
      if (show) {
        show = !placed.some(
          ([px, py, pw, ph]) =>
            rect[0] < px + pw + 4 &&
            rect[0] + rect[2] + 4 > px &&
            rect[1] < py + ph + 2 &&
            rect[1] + rect[3] + 2 > py,
        );
      }
      if (show) {
        placed.push(rect);
        count += 1;
      }
      el.style.transform = `translate(${rect[0].toFixed(1)}px, ${rect[1].toFixed(1)}px)`;
      if (show !== item.visible) {
        item.visible = show;
        el.style.opacity = show ? '1' : '0';
        el.style.pointerEvents = show ? 'auto' : 'none';
      }
    }
  };

  const stop = effect(rebuild);
  const removeLayer = engine.addLayer({ update });

  return {
    dispose() {
      stop();
      removeLayer();
      for (const item of items) item.el?.remove();
    },
  };
}
