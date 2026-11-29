import { batch, effect, untracked } from '@preact/signals';
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  LineBasicMaterial,
  LineLoop,
  Plane,
  Vector3,
} from 'three';
import {
  announcement,
  explode,
  hemisphere,
  hovered,
  mode,
  selected,
  slicePlane,
  slicePos,
  view,
  type AnatomyView,
  type Hemisphere,
  type SlicePlane,
} from '../app/state';
import { displayName } from '../content/structures';
import type { Brain, Part } from './brain';
import { SectionCaps } from './caps';
import { PRESETS } from './director';
import type { Engine } from './engine';
import { setClipping } from './materials';
import { ACCENT } from './palette';

const SPLIT_GAP = 0.015;

function isRetina(p: Part): boolean {
  return p.id.startsWith('retina');
}

function isHemisphereWhiteMatter(p: Part): boolean {
  return p.id === 'white_matter_l' || p.id === 'white_matter_r';
}

export function baseVisibility(p: Part, v: AnatomyView, hemi: Hemisphere): number {
  if (hemi !== 'both' && p.side !== 'm' && p.side !== hemi) return 0;
  if (isRetina(p)) return v === 'deep' ? 1 : 0;
  switch (v) {
    case 'whole':
    case 'lobes':
      return p.region !== 'deep' && p.system !== 'dopamine' ? 1 : p.system === 'visual' ? 1 : 0;
    case 'deep':
      return isHemisphereWhiteMatter(p) ? 0 : 1;
    case 'split':
    case 'slice':
      return 1;
  }
}

export function surfaceGlass(p: Part, v: AnatomyView): number {
  return v === 'deep' && p.system === 'cortex' ? 1 : 0;
}

interface SliceFrame {
  normal: Vector3;
  point: Vector3;
}

function sliceFrame(brain: Brain, plane: SlicePlane, pos: number, leftSign: number): SliceFrame {
  const { min, max } = brain.bounds;
  switch (plane) {
    case 'axial':
      return {
        normal: new Vector3(0, -1, 0),
        point: new Vector3(0, max.y - pos * (max.y - min.y), 0),
      };
    case 'coronal':
      return {
        normal: new Vector3(0, 0, 1),
        point: new Vector3(0, 0, min.z + pos * (max.z - min.z)),
      };
    case 'sagittal': {
      const fromMin = leftSign < 0;
      const x = fromMin ? min.x + pos * (max.x - min.x) : max.x - pos * (max.x - min.x);
      return { normal: new Vector3(fromMin ? 1 : -1, 0, 0), point: new Vector3(x, 0, 0) };
    }
  }
}

function outlineGeometry(brain: Brain, frame: SliceFrame): BufferGeometry {
  const size = brain.bounds.getSize(new Vector3()).multiplyScalar(0.62);
  const c = brain.center.clone();
  const n = frame.normal;
  const axisU = Math.abs(n.y) > 0.5 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
  const axisV = new Vector3().crossVectors(n, axisU).normalize();
  const extent = (axis: Vector3) =>
    Math.abs(axis.x) * size.x + Math.abs(axis.y) * size.y + Math.abs(axis.z) * size.z;
  const eu = extent(axisU);
  const ev = extent(axisV);
  const along = frame.point.clone().sub(c).dot(n);
  const origin = c.addScaledVector(n, along);
  const corners = [
    [-eu, -ev],
    [eu, -ev],
    [eu, ev],
    [-eu, ev],
  ].flatMap(([u, v]) => {
    const p = origin.clone().addScaledVector(axisU, u!).addScaledVector(axisV, v!);
    return [p.x, p.y, p.z];
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(corners, 3));
  return geometry;
}

function framePose(part: Part): { center: Vector3; radius: number } {
  return {
    center: part.centroid.clone().add(part.target.offset),
    radius: Math.max(part.radius, 0.012),
  };
}

export function installAnatomy(engine: Engine, brain: Brain, canvas: HTMLCanvasElement) {
  const stops: Array<() => void> = [];
  const parts = [...brain.parts.values()];
  const lefts = parts.filter((p) => p.side === 'l');
  const leftSign = Math.sign(lefts.reduce((sum, p) => sum + p.centroid.x, 0)) || -1;
  const clip = new Plane();
  const outlineMaterial = new LineBasicMaterial({
    color: ACCENT.paper,
    transparent: true,
    opacity: 0.7,
  });
  const outline = new LineLoop(new BufferGeometry(), outlineMaterial);
  outline.visible = false;
  outline.renderOrder = 3;
  const removeOutline = engine.addLayer(
    {
      update() {},
      setTheme(theme) {
        outlineMaterial.color = new Color(ACCENT[theme]);
      },
    },
    outline,
  );
  stops.push(removeOutline);

  let clipped = false;
  let removeCaps: (() => void) | null = null;
  const setClipped = (on: boolean) => {
    if (on === clipped) return;
    clipped = on;
    for (const p of parts) setClipping(p.mesh.material, on ? [clip] : null);
    engine.clipPlane = on ? clip : null;
    removeCaps?.();
    removeCaps = null;
    engine.caps = null;
    if (!on) return;
    const caps = new SectionCaps(brain, clip);
    engine.caps = caps;
    removeCaps = engine.addLayer(
      {
        update: () => caps.update(),
        dispose: () => caps.dispose(),
      },
      caps.group,
    );
  };

  const active = () => mode.value === 'anatomy';

  stops.push(
    effect(() => {
      if (!active()) return;
      const v = view.value;
      const hemi = hemisphere.value;
      const ex = explode.value;
      const sel = selected.value;
      const hov = hovered.value;
      for (const p of parts) {
        const t = p.target;
        let visible = baseVisibility(p, v, hemi);
        if (p.id === sel && visible === 0 && hemi === 'both') visible = 1;
        t.visible = visible;
        t.glass = surfaceGlass(p, v);
        t.lobe = v === 'lobes' && p.system === 'cortex' ? 1 : 0;
        t.dim = sel && p.id !== sel ? 0.55 : 0;
        t.glow = p.id === sel ? 0.35 : p.id === hov ? 0.18 : 0;
        t.offset.set(0, 0, 0);
        if (ex > 0)
          t.offset
            .copy(p.centroid)
            .sub(brain.center)
            .multiplyScalar(ex * 0.9);
        if (v === 'split' && p.side !== 'm') {
          const sideSign = p.side === 'l' ? leftSign : -leftSign;
          t.offset.x += sideSign * SPLIT_GAP;
        }
      }
      const outlined = [sel, hov].flatMap((id) => {
        const part = id ? brain.parts.get(id) : undefined;
        return part ? [part] : [];
      });
      engine.setOutlined(outlined);
    }),
  );

  stops.push(
    effect(() => {
      const on = active() && view.value === 'slice';
      setClipped(on);
      outline.visible = on;
      if (!on) return;
      const frame = sliceFrame(brain, slicePlane.value, slicePos.value, leftSign);
      clip.setFromNormalAndCoplanarPoint(frame.normal, frame.point);
      engine.caps?.place();
      outline.geometry.dispose();
      outline.geometry = outlineGeometry(brain, frame);
    }),
  );

  let firstView = true;
  stops.push(
    effect(() => {
      if (!active()) return;
      const v = view.value;
      const plane = slicePlane.value;
      const keepFraming = untracked(() => selected.value) !== null && firstView;
      firstView = false;
      const d = engine.director;
      if (v === 'slice') {
        const name =
          plane === 'axial'
            ? 'top'
            : plane === 'coronal'
              ? 'front'
              : leftSign < 0
                ? 'lateral-l'
                : 'lateral-r';
        const { yaw, pitch } = PRESETS[name];
        if (keepFraming) d.glideTo({ yaw, pitch });
        else d.preset(name);
      } else if (keepFraming) {
        return;
      } else if (v === 'split') {
        d.glideTo({ yaw: 0, pitch: 0.55, distance: 0.48, target: [...PRESETS.front.target] });
      } else {
        d.preset('three_quarter');
      }
    }),
  );

  let lastSel: string | null = null;
  stops.push(
    effect(() => {
      if (!active()) return;
      const sel = selected.value;
      if (sel === lastSel) return;
      const prev = lastSel;
      lastSel = sel;
      const part = sel ? brain.parts.get(sel) : undefined;
      if (sel && !part) {
        selected.value = null;
        return;
      }
      if (part) {
        announcement.value = `${displayName(part.id)} selected`;
        if (untracked(() => hemisphere.value) !== 'both' && part.side !== 'm') {
          const h = untracked(() => hemisphere.value);
          if (h !== part.side) hemisphere.value = 'both';
        }
        const { center, radius } = framePose(part);
        engine.director.frame(center, radius);
      } else if (prev) {
        const home = PRESETS.three_quarter;
        engine.director.glideTo({ target: [...home.target], distance: home.distance });
      }
    }),
  );

  let pending: PointerEvent | null = null;
  let raf = 0;
  const flushHover = () => {
    raf = 0;
    if (!pending || !active()) return;
    const e = pending;
    pending = null;
    const hit = e.buttons ? undefined : engine.pick(e.clientX, e.clientY);
    const id = hit?.id ?? null;
    if (hovered.value !== id) hovered.value = id;
    canvas.style.cursor = id ? 'pointer' : '';
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    pending = e;
    if (!raf) raf = requestAnimationFrame(flushHover);
  };
  const onLeave = () => {
    pending = null;
    hovered.value = null;
    canvas.style.cursor = '';
  };
  const onUp = (e: PointerEvent) => {
    if (!active() || e.button !== 0 || engine.director.lastDrag > 6) return;
    const hit = engine.pick(e.clientX, e.clientY);
    batch(() => {
      selected.value = hit ? (hit.id === selected.value ? null : hit.id) : null;
    });
  };
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('pointerup', onUp);
  stops.push(() => {
    cancelAnimationFrame(raf);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerleave', onLeave);
    canvas.removeEventListener('pointerup', onUp);
    setClipped(false);
    outlineMaterial.dispose();
  });

  return {
    leftSign,
    clip,
    dispose() {
      for (const stop of stops) stop();
    },
  };
}
