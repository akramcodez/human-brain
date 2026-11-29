import { effect } from '@preact/signals';
import { Vector3 } from 'three';
import { mode } from '../app/state';
import type { Brain } from './brain';
import type { Engine } from './engine';

const SVG = 'http://www.w3.org/2000/svg';
const STEPS_MM = [1, 2, 5, 10, 20, 50, 100];
const R = 26;

function mean(points: Vector3[]): Vector3 {
  const v = new Vector3();
  for (const p of points) v.add(p);
  return points.length ? v.divideScalar(points.length) : v;
}

/** Axes in world space, read from the model so the letters stay true to its anatomy. */
function anatomicalAxes(brain: Brain) {
  const parts = [...brain.parts.values()];
  const centroid = (pred: (region: string | undefined, side: string | undefined) => boolean) =>
    mean(parts.filter((p) => pred(p.region, p.side)).map((p) => p.centroid));
  const front = centroid((r) => r === 'frontal');
  const back = centroid((r) => r === 'occipital');
  const left = centroid((_, s) => s === 'l');
  const right = centroid((_, s) => s === 'r');
  const superior = new Vector3(0, 1, 0);
  const anterior = front.sub(back).setY(0);
  if (anterior.lengthSq() < 1e-8) anterior.set(0, 0, 1);
  anterior.normalize();
  const lateral = new Vector3().crossVectors(superior, anterior).normalize();
  if (left.sub(right).dot(lateral) < 0) lateral.negate();
  return [
    { axis: superior, pos: 'S', neg: 'I' },
    { axis: anterior, pos: 'A', neg: 'P' },
    { axis: lateral, pos: 'L', neg: 'R' },
  ];
}

export function installPlateMarks(engine: Engine, brain: Brain, host: HTMLElement) {
  const axes = anatomicalAxes(brain);
  const compass = document.createElementNS(SVG, 'svg');
  compass.setAttribute('class', 'plate-compass plate-mark');
  compass.setAttribute('viewBox', `${-R - 12} ${-R - 12} ${2 * R + 24} ${2 * R + 24}`);
  compass.setAttribute('aria-hidden', 'true');
  const rows = axes.map(({ pos, neg }) => {
    const line = document.createElementNS(SVG, 'line');
    const a = document.createElementNS(SVG, 'text');
    const b = document.createElementNS(SVG, 'text');
    a.textContent = pos;
    b.textContent = neg;
    b.setAttribute('class', 'is-neg');
    compass.append(line, a, b);
    return { line, a, b };
  });

  const scale = document.createElement('div');
  scale.className = 'plate-scale plate-mark';
  scale.setAttribute('aria-hidden', 'true');
  const bar = document.createElement('span');
  bar.className = 'plate-scale__bar';
  const text = document.createElement('span');
  text.className = 'plate-scale__text';
  scale.append(bar, text);
  host.append(compass, scale);

  const dir = new Vector3();
  const view = new Vector3();
  const tmp = new Vector3();
  let lastMm = 0;
  let lastPx = -1;

  const update = () => {
    if (mode.value === 'neuron') return;
    const camera = engine.director.camera;
    axes.forEach(({ axis }, i) => {
      dir.copy(axis).transformDirection(camera.matrixWorldInverse);
      const x = dir.x * R;
      const y = -dir.y * R;
      const row = rows[i]!;
      row.line.setAttribute('x1', (-x).toFixed(1));
      row.line.setAttribute('y1', (-y).toFixed(1));
      row.line.setAttribute('x2', x.toFixed(1));
      row.line.setAttribute('y2', y.toFixed(1));
      const flat = Math.hypot(dir.x, dir.y);
      const k = flat < 0.2 ? 0.25 : 1.28;
      row.a.setAttribute('x', (x * k).toFixed(1));
      row.a.setAttribute('y', (y * k).toFixed(1));
      row.b.setAttribute('x', (-x * k).toFixed(1));
      row.b.setAttribute('y', (-y * k).toFixed(1));
      row.a.style.opacity = flat < 0.2 && dir.z < 0 ? '0' : '1';
      row.b.style.opacity = flat < 0.2 && dir.z > 0 ? '0' : '1';
    });
    camera.getWorldDirection(view);
    const depth = tmp.copy(brain.center).sub(camera.position).dot(view);
    const hostH = host.clientHeight;
    if (depth <= 0 || !hostH) return;
    const pxPerM = hostH / (2 * depth * Math.tan((camera.fov * Math.PI) / 360));
    const pxPerMm = pxPerM / 1000;
    let mm = STEPS_MM[STEPS_MM.length - 1]!;
    for (const s of STEPS_MM) {
      if (s * pxPerMm >= 60) {
        mm = s;
        break;
      }
    }
    const px = Math.round(mm * pxPerMm);
    if (px !== lastPx) {
      lastPx = px;
      bar.style.width = `${px}px`;
    }
    if (mm !== lastMm) {
      lastMm = mm;
      text.textContent = mm >= 10 ? `${mm / 10} cm` : `${mm} mm`;
    }
  };

  const stop = effect(() => {
    const hidden = mode.value === 'neuron';
    compass.style.display = hidden ? 'none' : '';
    scale.style.display = hidden ? 'none' : '';
  });
  const removeLayer = engine.addLayer({ update });

  return {
    dispose() {
      stop();
      removeLayer();
      compass.remove();
      scale.remove();
    },
  };
}
