import { PerspectiveCamera, Vector3 } from 'three';

export interface CameraPose {
  yaw: number;
  pitch: number;
  distance: number;
  target: [number, number, number];
}

export const PRESETS = {
  front: { yaw: 0, pitch: 0.08, distance: 0.42, target: [0, 0, 0.015] },
  'lateral-l': { yaw: -Math.PI / 2, pitch: 0.06, distance: 0.42, target: [0, 0, 0.015] },
  'lateral-r': { yaw: Math.PI / 2, pitch: 0.06, distance: 0.42, target: [0, 0, 0.015] },
  three_quarter: { yaw: -0.85, pitch: 0.3, distance: 0.44, target: [0, 0, 0.015] },
  top: { yaw: 0, pitch: 1.45, distance: 0.44, target: [0, 0, 0.015] },
  back: { yaw: Math.PI, pitch: 0.12, distance: 0.42, target: [0, 0, 0.015] },
  bottom: { yaw: 0, pitch: -1.3, distance: 0.44, target: [0, 0, 0.015] },
} satisfies Record<string, CameraPose>;

export type PresetName = keyof typeof PRESETS;

const HALF_LIFE = 0.18;
const MIN_DISTANCE = 0.12;
const MAX_DISTANCE = 1.1;
const PITCH_LIMIT = 1.5;
const IDLE_BEFORE_TURNTABLE = 8;
const TURNTABLE_SPEED = (4 * Math.PI) / 180;

function damp(current: number, target: number, dt: number): number {
  return target + (current - target) * Math.pow(2, -dt / HALF_LIFE);
}

function wrapAngle(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

/** Presets are framed for a landscape stage; narrower stages pull the camera back to keep the brain whole. */
const FIT_ASPECT = 1.0;

export class Director {
  readonly camera: PerspectiveCamera;
  private current: CameraPose;
  private goal: CameraPose;
  private idle = 0;
  private spin = 0;
  private pointers = new Map<number, { x: number; y: number }>();
  private pinchStart = 0;
  private distanceAtPinch = 0;
  private dragMoved = 0;
  private readonly element: HTMLElement;
  private readonly cleanup: Array<() => void> = [];
  reducedMotion = false;
  turntable = true;
  private fit = 1;
  private shift = { x: 0, y: 0 };
  private frameGoal = { fit: 1, x: 0, y: 0 };
  private size = { w: 1, h: 1 };
  private region = { heightScale: 1, aspect: 1, x: 0, y: 0 };
  private subject = FIT_ASPECT;

  constructor(element: HTMLElement, aspect: number) {
    this.element = element;
    this.camera = new PerspectiveCamera(30, aspect, 0.01, 10);
    this.current = structuredClone(PRESETS.three_quarter) as CameraPose;
    this.goal = structuredClone(this.current);
    this.bind();
    this.apply();
  }

  get pose(): CameraPose {
    return structuredClone(this.goal);
  }

  /** Pixels the pointer moved during the last press; clicks under a few pixels are picks. */
  get lastDrag(): number {
    return this.dragMoved;
  }

  glideTo(pose: Partial<CameraPose>): void {
    if (pose.yaw !== undefined) {
      this.current.yaw = this.goal.yaw + wrapAngle(this.current.yaw - this.goal.yaw);
      this.goal.yaw = this.current.yaw + wrapAngle(pose.yaw - this.current.yaw);
    }
    if (pose.pitch !== undefined) this.goal.pitch = pose.pitch;
    if (pose.distance !== undefined) this.goal.distance = pose.distance;
    if (pose.target) this.goal.target = [...pose.target];
    this.poke();
  }

  preset(name: PresetName): void {
    this.glideTo(PRESETS[name]);
  }

  frame(center: Vector3, radius: number): void {
    const fov = (this.camera.fov * Math.PI) / 180;
    const distance = Math.min(MAX_DISTANCE, Math.max(0.16, (radius * 1.9) / Math.sin(fov / 2)));
    this.glideTo({ target: [center.x, center.y, center.z], distance });
  }

  poke(): void {
    this.idle = 0;
    this.spin = 0;
  }

  setAspect(aspect: number, viewAspect = aspect): void {
    this.setViewport(aspect, 1, { left: 0, right: 0, top: 0, bottom: 0 }, viewAspect);
  }

  /** Frames the model inside the part of the canvas that panels do not cover (insets in pixels). */
  setViewport(
    w: number,
    h: number,
    inset: { left: number; right: number; top: number; bottom: number },
    viewAspect?: number,
  ): void {
    const visW = Math.max(1, w - inset.left - inset.right);
    const visH = Math.max(1, h - inset.top - inset.bottom);
    this.camera.aspect = w / h;
    this.size = { w, h };
    this.region = {
      heightScale: h / visH,
      aspect: viewAspect ?? visW / visH,
      x: (inset.right - inset.left) / 2,
      y: (inset.bottom - inset.top) / 2,
    };
    this.reframe();
    const first = this.fit === 1 && this.shift.x === 0 && this.shift.y === 0;
    if (first || this.reducedMotion) this.settleFrame(1);
    this.applyShift();
    this.apply();
  }

  /** Width over height of what is on stage, so wide subjects pull the camera back on narrow screens. */
  setSubjectAspect(aspect = FIT_ASPECT): void {
    this.subject = aspect;
    this.reframe();
  }

  private reframe(): void {
    const r = this.region;
    this.frameGoal = { fit: r.heightScale * Math.max(1, this.subject / r.aspect), x: r.x, y: r.y };
  }

  private settleFrame(t: number): void {
    const g = this.frameGoal;
    this.fit += (g.fit - this.fit) * t;
    this.shift.x += (g.x - this.shift.x) * t;
    this.shift.y += (g.y - this.shift.y) * t;
  }

  private applyShift(): void {
    const { w, h } = this.size;
    const { x, y } = this.shift;
    if (Math.abs(x) < 0.5 && Math.abs(y) < 0.5) this.camera.clearViewOffset();
    else this.camera.setViewOffset(w, h, x, y, w, h);
    this.camera.updateProjectionMatrix();
  }

  update(dt: number): void {
    this.idle += dt;
    if (this.turntable && !this.reducedMotion && this.idle > IDLE_BEFORE_TURNTABLE) {
      this.spin = Math.min(1, this.spin + dt / 1.2);
      this.goal.yaw += TURNTABLE_SPEED * this.spin * dt;
      this.current.yaw += TURNTABLE_SPEED * this.spin * dt;
    }
    const c = this.current;
    const g = this.goal;
    const step = this.reducedMotion ? 1 : dt;
    c.yaw = this.reducedMotion ? g.yaw : damp(c.yaw, g.yaw, step);
    c.pitch = this.reducedMotion ? g.pitch : damp(c.pitch, g.pitch, step);
    c.distance = this.reducedMotion ? g.distance : damp(c.distance, g.distance, step);
    for (let i = 0; i < 3; i++) {
      c.target[i] = this.reducedMotion ? g.target[i]! : damp(c.target[i]!, g.target[i]!, step);
    }
    const f = this.frameGoal;
    if (this.fit !== f.fit || this.shift.x !== f.x || this.shift.y !== f.y) {
      this.settleFrame(this.reducedMotion ? 1 : 1 - Math.pow(2, -dt / 0.1));
      if (Math.abs(this.fit - f.fit) < 1e-4) this.settleFrame(1);
      this.applyShift();
    }
    this.apply();
  }

  dispose(): void {
    for (const fn of this.cleanup) fn();
  }

  private apply(): void {
    const { yaw, pitch, target } = this.current;
    const distance = this.current.distance * this.fit;
    const cp = Math.cos(pitch);
    this.camera.position.set(
      target[0] + distance * Math.sin(yaw) * cp,
      target[1] + distance * Math.sin(pitch),
      target[2] - distance * Math.cos(yaw) * cp,
    );
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(target[0], target[1], target[2]);
  }

  private orbit(dx: number, dy: number): void {
    this.goal.yaw -= dx * 0.0065;
    this.goal.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, this.goal.pitch + dy * 0.0065));
  }

  private pan(dx: number, dy: number): void {
    const scale = (this.goal.distance * 1.1) / this.element.clientHeight;
    const right = new Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0);
    const up = new Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
    const t = this.goal.target;
    const move = right.multiplyScalar(-dx * scale).add(up.multiplyScalar(dy * scale));
    this.goal.target = [
      Math.max(-0.12, Math.min(0.12, t[0] + move.x)),
      Math.max(-0.14, Math.min(0.1, t[1] + move.y)),
      Math.max(-0.12, Math.min(0.14, t[2] + move.z)),
    ];
  }

  private zoom(factor: number): void {
    this.goal.distance = Math.max(
      MIN_DISTANCE,
      Math.min(MAX_DISTANCE, this.goal.distance * factor),
    );
  }

  private bind(): void {
    const el = this.element;
    let panning = false;
    const on = <K extends keyof HTMLElementEventMap>(
      type: K,
      fn: (e: HTMLElementEventMap[K]) => void,
      opts?: AddEventListenerOptions,
    ) => {
      el.addEventListener(type, fn, opts);
      this.cleanup.push(() => el.removeEventListener(type, fn));
    };

    on('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.dragMoved = 0;
      panning = e.button === 2 || e.shiftKey;
      if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()];
        this.pinchStart = Math.hypot(a!.x - b!.x, a!.y - b!.y);
        this.distanceAtPinch = this.goal.distance;
      }
      this.poke();
    });
    on('pointermove', (e) => {
      const prev = this.pointers.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      prev.x = e.clientX;
      prev.y = e.clientY;
      this.dragMoved += Math.abs(dx) + Math.abs(dy);
      if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()];
        const d = Math.hypot(a!.x - b!.x, a!.y - b!.y);
        if (this.pinchStart > 0) {
          this.goal.distance = Math.max(
            MIN_DISTANCE,
            Math.min(MAX_DISTANCE, (this.distanceAtPinch * this.pinchStart) / d),
          );
        }
        this.pan(dx / 2, dy / 2);
      } else if (panning) this.pan(dx, dy);
      else this.orbit(dx, dy);
      this.poke();
    });
    const release = (e: PointerEvent) => {
      this.pointers.delete(e.pointerId);
      if (this.pointers.size < 2) this.pinchStart = 0;
    };
    on('pointerup', release);
    on('pointercancel', release);
    on('contextmenu', (e) => e.preventDefault());
    on(
      'wheel',
      (e) => {
        e.preventDefault();
        this.zoom(Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0012)));
        this.poke();
      },
      { passive: false },
    );
    on('dblclick', () => this.preset('three_quarter'));
    on('keydown', (e) => {
      const keys: Record<string, () => void> = {
        ArrowLeft: () => this.orbit(-40, 0),
        ArrowRight: () => this.orbit(40, 0),
        ArrowUp: () => this.orbit(0, 30),
        ArrowDown: () => this.orbit(0, -30),
        '+': () => this.zoom(0.88),
        '=': () => this.zoom(0.88),
        '-': () => this.zoom(1.14),
      };
      const fn = keys[e.key];
      if (fn) {
        e.preventDefault();
        fn();
        this.poke();
      }
    });
  }
}
