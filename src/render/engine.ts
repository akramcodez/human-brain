import {
  CanvasTexture,
  Color,
  DirectionalLight,
  HalfFloatType,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  NoToneMapping,
  PlaneGeometry,
  PMREMGenerator,
  Raycaster,
  Scene,
  Vector2,
  WebGLRenderer,
} from 'three';
import type { Intersection, Object3D, Plane, Texture, Vector3 } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  EffectComposer,
  EffectPass,
  NoiseEffect,
  OutlineEffect,
  RenderPass,
  SMAAEffect,
  ToneMappingEffect,
  ToneMappingMode,
  BlendFunction,
} from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import type { Theme } from '../app/state';
import { Brain } from './brain';
import type { Part } from './brain';
import type { SectionCaps } from './caps';
import { Director } from './director';
import { ACCENT } from './palette';
import { QUALITY_KEY } from '../app/quality';
import { readStore } from '../app/storage';

export type Quality = 'low' | 'medium' | 'high';

export interface Layer {
  update(dt: number, time: number): void;
  setTheme?(theme: Theme): void;
  dispose?(): void;
}

const LIGHTS: Record<
  Theme,
  { env: number; key: number; rim: number; rimColor: string; fill: number; hemi: number }
> = {
  paper: { env: 0.6, key: 2.2, rim: 1.6, rimColor: '#cfe3ff', fill: 0.5, hemi: 0.35 },
  lab: { env: 0.3, key: 1.3, rim: 1.3, rimColor: '#8fb0ff', fill: 0.4, hemi: 0.22 },
};

const POST: Record<Theme, { ao: number; grain: number }> = {
  paper: { ao: 0.6, grain: 0 },
  lab: { ao: 0.4, grain: 0 },
};

export function detectQuality(): Quality {
  const params = new URLSearchParams(window.location.search);
  const forced = params.get('q');
  if (forced === 'low' || forced === 'medium' || forced === 'high') return forced;
  const stored = readStore(QUALITY_KEY);
  if (stored === 'low' || stored === 'high') return stored;
  const cores = navigator.hardwareConcurrency || 4;
  const mobile = window.matchMedia('(pointer: coarse)').matches;
  if (mobile) return cores >= 8 ? 'medium' : 'low';
  return cores >= 8 ? 'high' : 'medium';
}

function isSoftwareRenderer(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
  return /swiftshader|llvmpipe|softpipe|software/i.test(name);
}

function shadowTexture(): Texture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.45, 'rgba(0,0,0,0.45)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new CanvasTexture(canvas);
}

export class Engine {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly director: Director;
  readonly canvas: HTMLCanvasElement;
  brain: Brain | null = null;
  quality: Quality;
  theme: Theme = 'paper';
  private composer: EffectComposer;
  private aoPass: N8AOPostPass | null = null;
  private noise: NoiseEffect;
  private outline: OutlineEffect;
  private hemi = new HemisphereLight('#fff6ec', '#c9b9a8', 0.35);
  private key = new DirectionalLight('#fff1e0', 2.2);
  private rim = new DirectionalLight('#cfe3ff', 1.6);
  private fill = new DirectionalLight('#ffffff', 0.5);
  private shadow: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private env: Texture;
  private layers = new Set<Layer>();
  private raycaster = new Raycaster();
  private frameId = 0;
  private last = 0;
  private elapsed = 0;
  private slowFrames = 0;
  private explicitQuality: boolean;
  private resizeObserver: ResizeObserver;
  private reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  onFrame: ((dt: number) => void) | null = null;
  clipPlane: Plane | null = null;
  caps: SectionCaps | null = null;

  constructor(canvas: HTMLCanvasElement, quality: Quality = detectQuality()) {
    this.canvas = canvas;
    this.quality = quality;
    const stored = readStore(QUALITY_KEY);
    this.explicitQuality =
      new URLSearchParams(window.location.search).has('q') || stored === 'low' || stored === 'high';
    this.renderer = new WebGLRenderer({
      canvas,
      alpha: true,
      antialias: false,
      powerPreference: 'high-performance',
      stencil: false,
      depth: true,
      premultipliedAlpha: true,
    });
    if (!this.explicitQuality && isSoftwareRenderer(this.renderer.getContext())) {
      this.quality = 'low';
    }
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = NoToneMapping;
    this.renderer.localClippingEnabled = true;
    this.applyPixelRatio();

    const pmrem = new PMREMGenerator(this.renderer);
    this.env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.scene.environment = this.env;

    this.key.position.set(-0.6, 1.0, -0.8);
    this.rim.position.set(0.2, 0.4, 1.0);
    this.fill.position.set(0.8, -0.6, -0.4);
    this.scene.add(this.hemi, this.key, this.rim, this.fill);

    this.shadow = new Mesh(
      new PlaneGeometry(0.26, 0.2),
      new MeshBasicMaterial({
        map: shadowTexture(),
        transparent: true,
        depthWrite: false,
        color: '#000000',
        opacity: 0.16,
      }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.set(0, -0.112, 0.02);
    this.shadow.renderOrder = -1;
    this.scene.add(this.shadow);

    const { clientWidth: w, clientHeight: h } = canvas.parentElement ?? canvas;
    this.director = new Director(canvas, Math.max(1, w) / Math.max(1, h));
    this.director.reducedMotion = this.reducedMotionQuery.matches;

    this.composer = new EffectComposer(this.renderer, {
      frameBufferType: HalfFloatType,
      stencilBuffer: true,
    });
    this.composer.addPass(new RenderPass(this.scene, this.director.camera));
    if (this.quality !== 'low') {
      this.aoPass = new N8AOPostPass(this.scene, this.director.camera, w, h);
      this.aoPass.configuration.aoRadius = 0.012;
      this.aoPass.configuration.distanceFalloff = 0.004;
      this.aoPass.configuration.intensity = 2.2;
      this.aoPass.configuration.halfRes = this.quality !== 'high';
      this.aoPass.configuration.transparencyAware = true;
      this.aoPass.setQualityMode(this.quality === 'high' ? 'Medium' : 'Low');
      this.composer.addPass(this.aoPass);
    }
    this.outline = new OutlineEffect(this.scene, this.director.camera, {
      blendFunction: BlendFunction.SCREEN,
      edgeStrength: 3,
      visibleEdgeColor: new Color(ACCENT.paper).getHex(),
      hiddenEdgeColor: new Color(ACCENT.paper).getHex(),
      xRay: false,
      multisampling: 0,
    });
    this.noise = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: false });
    this.noise.blendMode.opacity.value = 0.02;
    const tone = new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL });
    const effects =
      this.quality === 'low'
        ? [this.outline, tone]
        : [this.outline, tone, new SMAAEffect(), this.noise];
    this.composer.addPass(new EffectPass(this.director.camera, ...effects));

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas.parentElement ?? canvas);
    for (const panel of document.querySelectorAll('.rail, .sheet')) {
      this.resizeObserver.observe(panel);
    }
    this.reducedMotionQuery.addEventListener('change', this.onReducedMotion);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.resize();
  }

  async loadBrain(url: string): Promise<Brain> {
    const brain = await Brain.load(url);
    brain.reducedMotion = this.director.reducedMotion;
    brain.setTheme(this.theme);
    this.brain = brain;
    this.scene.add(brain.root);
    return brain;
  }

  addLayer(layer: Layer, object?: Object3D): () => void {
    this.layers.add(layer);
    if (object) this.scene.add(object);
    layer.setTheme?.(this.theme);
    return () => {
      this.layers.delete(layer);
      if (object) this.scene.remove(object);
      layer.dispose?.();
    };
  }

  setTheme(theme: Theme): void {
    this.theme = theme;
    const l = LIGHTS[theme];
    const p = POST[theme];
    this.scene.environmentIntensity = l.env;
    this.key.intensity = l.key;
    this.rim.intensity = l.rim;
    this.rim.color.set(l.rimColor);
    this.fill.intensity = l.fill;
    this.hemi.intensity = l.hemi;
    this.shadow.material.opacity = theme === 'lab' ? 0.4 : 0.16;
    this.shadow.material.color.set('#000000');
    this.noise.blendMode.opacity.value = p.grain;
    if (this.aoPass) this.aoPass.configuration.intensity = p.ao * 3.5;
    const accent = new Color(ACCENT[theme]).getHex();
    this.outline.visibleEdgeColor.setHex(accent);
    this.outline.hiddenEdgeColor.setHex(accent);
    this.brain?.setTheme(theme);
    for (const layer of this.layers) layer.setTheme?.(theme);
  }

  setOutlined(parts: Part[]): void {
    this.outline.selection.set(parts.map((p) => p.mesh));
  }

  pick(clientX: number, clientY: number): Part | undefined {
    if (!this.brain) return undefined;
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.director.camera);
    return this.brain.partFromObject(this.firstHit()?.object ?? null);
  }

  /** Surface point under the pointer and the ray direction, for placing things inside the brain. */
  pickPoint(clientX: number, clientY: number): { point: Vector3; dir: Vector3 } | undefined {
    if (!this.brain) return undefined;
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.director.camera);
    const hit = this.firstHit();
    if (!hit) return undefined;
    return { point: hit.point.clone(), dir: this.raycaster.ray.direction.clone() };
  }

  /** True when nothing sits between the camera and the point except the given parts. */
  isVisible(point: Vector3, parts: Part | Part[]): boolean {
    if (!this.brain) return false;
    const owners = Array.isArray(parts) ? parts : [parts];
    const cam = this.director.camera.position;
    const dir = point.clone().sub(cam);
    const dist = dir.length();
    this.raycaster.set(cam, dir.normalize());
    this.raycaster.far = dist - 0.002;
    const hit = this.firstHit();
    this.raycaster.far = Infinity;
    return !hit || owners.some((p) => p.mesh === hit.object);
  }

  private firstHit(): Pick<Intersection, 'object' | 'point' | 'distance'> | undefined {
    if (!this.brain) return undefined;
    const plane = this.clipPlane;
    this.raycaster.firstHitOnly = !plane;
    const hits = this.raycaster.intersectObjects(this.brain.pickable, false);
    const surface = plane ? hits.find((h) => plane.distanceToPoint(h.point) >= 0) : hits[0];
    const cap = this.caps?.hit(this.raycaster.ray, this.raycaster.far);
    if (cap && (!surface || cap.distance <= surface.distance)) {
      return { object: cap.part.mesh, point: cap.point, distance: cap.distance };
    }
    return surface;
  }

  start(): void {
    if (this.frameId) return;
    this.last = performance.now();
    const tick = (now: number) => {
      this.frameId = requestAnimationFrame(tick);
      const raw = (now - this.last) / 1000;
      const dt = Math.min(0.05, raw);
      this.last = now;
      this.elapsed += dt;
      this.director.update(dt);
      this.brain?.update(dt, this.elapsed);
      for (const layer of this.layers) layer.update(dt, this.elapsed);
      this.onFrame?.(dt);
      this.composer.render(dt);
      this.adapt(raw);
    };
    this.frameId = requestAnimationFrame(tick);
  }

  stop(): void {
    cancelAnimationFrame(this.frameId);
    this.frameId = 0;
  }

  dispose(): void {
    this.stop();
    this.resizeObserver.disconnect();
    this.reducedMotionQuery.removeEventListener('change', this.onReducedMotion);
    document.removeEventListener('visibilitychange', this.onVisibility);
    for (const layer of this.layers) layer.dispose?.();
    this.director.dispose();
    this.composer.dispose();
    this.env.dispose();
    this.renderer.dispose();
  }

  private applyPixelRatio(): void {
    const cap = this.quality === 'high' ? 2 : this.quality === 'medium' ? 1.5 : 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
  }

  private adapt(dt: number): void {
    if (this.quality === 'low' || this.explicitQuality) return;
    if (dt > 0.25 || document.hidden || !document.hasFocus()) return;
    this.slowFrames = dt > 1 / 35 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 2);
    if (this.slowFrames > 120) {
      this.slowFrames = 0;
      this.quality = this.quality === 'high' ? 'medium' : 'low';
      this.applyPixelRatio();
      if (this.aoPass) {
        this.aoPass.configuration.halfRes = true;
        if (this.quality === 'low') this.aoPass.enabled = false;
      }
      this.resize();
    }
  }

  private resize(): void {
    const host = this.canvas.parentElement ?? this.canvas;
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h, false);
    const css = getComputedStyle(document.documentElement);
    const left = Math.min(w / 2, parseFloat(css.getPropertyValue('--rail-w')) || 0);
    const right = Math.min(w / 2, parseFloat(css.getPropertyValue('--sheet-w')) || 0);
    let bottom = 0;
    const sheet = document.querySelector('.sheet');
    if (!right && sheet) {
      const box = sheet.getBoundingClientRect();
      if (box.height > 0) {
        bottom = Math.min(h * 0.6, Math.max(0, host.getBoundingClientRect().bottom - box.top));
      }
    }
    this.director.setViewport(w, h, { left, right, top: 0, bottom });
  }

  private onReducedMotion = (e: MediaQueryListEvent) => {
    this.director.reducedMotion = e.matches;
    if (this.brain) this.brain.reducedMotion = e.matches;
  };

  private onVisibility = () => {
    if (document.hidden) this.stop();
    else this.start();
  };
}
