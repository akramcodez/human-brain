import {
  AlwaysStencilFunc,
  BackSide,
  Color,
  DecrementWrapStencilOp,
  DoubleSide,
  FrontSide,
  Group,
  IncrementWrapStencilOp,
  LessDepth,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NotEqualStencilFunc,
  PlaneGeometry,
  Quaternion,
  Ray,
  ReplaceStencilOp,
  Sphere,
  Vector3,
} from 'three';
import type { BufferGeometry, Plane, Side, StencilOp } from 'three';
import type { MeshBVH } from 'three-mesh-bvh';
import type { Brain, Part } from './brain';

const CAP_SIZE = 1;
const DIM_GREY = new Color();
const Z = new Vector3(0, 0, 1);

export interface CapHit {
  part: Part;
  point: Vector3;
  distance: number;
  cap: true;
}

interface Cap {
  part: Part;
  mesh: Mesh<PlaneGeometry, MeshStandardMaterial>;
  back: Mesh;
  front: Mesh;
}

function volume(geometry: BufferGeometry): number {
  const pos = geometry.getAttribute('position');
  const index = geometry.index;
  const n = index ? index.count : pos.count;
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  let sum = 0;
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(pos, index ? index.getX(i) : i);
    b.fromBufferAttribute(pos, index ? index.getX(i + 1) : i + 1);
    c.fromBufferAttribute(pos, index ? index.getX(i + 2) : i + 2);
    sum += a.dot(b.cross(c));
  }
  return Math.abs(sum) / 6;
}

/**
 * Where solids overlap on the cut, the first part in this order wins: deep nuclei and ventricles
 * over the hemisphere white matter, and white matter over the cortical ribbon.
 */
function tier(part: Part): number {
  if (part.id === 'white_matter_l' || part.id === 'white_matter_r') return 1;
  if (part.system === 'cortex' || part.system === 'cerebellum') return 2;
  return 0;
}

function stencilMaterial(side: Side, op: StencilOp, plane: Plane): MeshBasicMaterial {
  return new MeshBasicMaterial({
    side,
    colorWrite: false,
    depthWrite: false,
    depthTest: false,
    clippingPlanes: [plane],
    stencilWrite: true,
    stencilFunc: AlwaysStencilFunc,
    stencilFail: op,
    stencilZFail: op,
    stencilZPass: op,
  });
}

/**
 * Solid cross sections for the slice view. Each closed part counts its back faces minus its front
 * faces into the stencil buffer, then a quad on the cut plane fills wherever the count is non-zero
 * and resets it, so every part gets its own flat, opaque section.
 */
export class SectionCaps {
  readonly group = new Group();
  private caps: Cap[] = [];
  private geometry = new PlaneGeometry(CAP_SIZE, CAP_SIZE);
  private back: MeshBasicMaterial;
  private front: MeshBasicMaterial;
  private sections = new Map<string, { key: string; point: Vector3 | null }>();
  private inverse = new Matrix4();
  private localRay = new Ray();
  private sphere = new Sphere();

  constructor(
    private brain: Brain,
    private plane: Plane,
  ) {
    this.back = stencilMaterial(BackSide, IncrementWrapStencilOp, plane);
    this.front = stencilMaterial(FrontSide, DecrementWrapStencilOp, plane);
    const ranked = [...brain.parts.values()]
      .filter((p) => !p.schematic)
      .map((p) => ({ p, t: tier(p), v: volume(p.mesh.geometry) }))
      .sort((x, y) => x.t - y.t || x.v - y.v);
    ranked.forEach(({ p }, i) => {
      const order = 10 + i * 3;
      const back = new Mesh(p.mesh.geometry, this.back);
      const front = new Mesh(p.mesh.geometry, this.front);
      back.renderOrder = order;
      front.renderOrder = order + 1;
      back.raycast = front.raycast = () => {};
      const mesh = new Mesh(
        this.geometry,
        new MeshStandardMaterial({
          side: DoubleSide,
          roughness: 0.82,
          metalness: 0,
          depthFunc: LessDepth,
          stencilWrite: true,
          stencilRef: 0,
          stencilFunc: NotEqualStencilFunc,
          stencilFail: ReplaceStencilOp,
          stencilZFail: ReplaceStencilOp,
          stencilZPass: ReplaceStencilOp,
        }),
      );
      mesh.renderOrder = order + 2;
      mesh.raycast = () => {};
      p.mesh.add(back, front);
      this.group.add(mesh);
      this.caps.push({ part: p, mesh, back, front });
    });
    this.place();
  }

  /** Moves every cap quad onto the current plane, centred on the brain. */
  place(): void {
    const centre = this.plane.projectPoint(this.brain.center, new Vector3());
    const q = new Quaternion().setFromUnitVectors(Z, this.plane.normal);
    for (const cap of this.caps) {
      cap.mesh.position.copy(centre);
      cap.mesh.quaternion.copy(q);
    }
    this.sections.clear();
  }

  update(): void {
    for (const { part, mesh, back, front } of this.caps) {
      const on = part.mesh.visible && part.state.visible > 0.5;
      mesh.visible = back.visible = front.visible = on;
      if (!on) continue;
      const u = part.mesh.material.userData.uniforms;
      const s = part.state;
      const c = mesh.material.color.copy(u.uCap.value);
      const lum = (c.r + c.g + c.b) / 3;
      DIM_GREY.setScalar(lum * 0.55 + 0.12);
      mesh.material.emissive.copy(c).multiplyScalar(s.glow * 0.45);
      c.lerp(DIM_GREY, Math.min(1, s.dim * 1.6)).multiplyScalar(1 - s.dim * 0.3);
    }
  }

  /** The nearest cap under the ray, if the ray crosses the plane inside a visible part. */
  hit(ray: Ray, far: number): CapHit | undefined {
    const point = ray.intersectPlane(this.plane, new Vector3());
    if (!point) return undefined;
    const distance = point.distanceTo(ray.origin);
    if (distance > far) return undefined;
    for (const { part } of this.caps) {
      if (!part.mesh.visible || part.target.visible < 0.5) continue;
      if (this.contains(part, point, ray.direction)) return { part, point, distance, cap: true };
    }
    return undefined;
  }

  /** Centre of the part's cross section on the plane, or null when the plane misses it. */
  sectionCenter(part: Part): Vector3 | null {
    const mesh = part.mesh;
    const key = `${mesh.position.x},${mesh.position.y},${mesh.position.z},${mesh.scale.x.toFixed(3)}`;
    const cached = this.sections.get(part.id);
    if (cached && cached.key === key) return cached.point?.clone() ?? null;
    mesh.updateMatrixWorld();
    const local = this.plane.clone().applyMatrix4(this.inverse.copy(mesh.matrixWorld).invert());
    const pos = mesh.geometry.getAttribute('position');
    const index = mesh.geometry.index;
    const n = index ? index.count : pos.count;
    const v = [new Vector3(), new Vector3(), new Vector3()] as const;
    const d = [0, 0, 0];
    const sum = new Vector3();
    const hits: Vector3[] = [];
    let weight = 0;
    for (let i = 0; i < n; i += 3) {
      for (let j = 0; j < 3; j++) {
        v[j]!.fromBufferAttribute(pos, index ? index.getX(i + j) : i + j);
        d[j] = local.distanceToPoint(v[j]!);
      }
      hits.length = 0;
      for (let j = 0; j < 3; j++) {
        const k = (j + 1) % 3;
        if (d[j]! < 0 !== d[k]! < 0) {
          const t = d[j]! / (d[j]! - d[k]!);
          hits.push(v[j]!.clone().lerp(v[k]!, t));
        }
      }
      if (hits.length === 2) {
        const len = hits[0]!.distanceTo(hits[1]!);
        sum.addScaledVector(hits[0]!.add(hits[1]!), len / 2);
        weight += len;
      }
    }
    const point = weight > 0 ? sum.divideScalar(weight).applyMatrix4(mesh.matrixWorld) : null;
    this.sections.set(part.id, { key, point });
    return point?.clone() ?? null;
  }

  dispose(): void {
    for (const { part, mesh, back, front } of this.caps) {
      part.mesh.remove(back, front);
      mesh.material.dispose();
    }
    this.caps = [];
    this.group.clear();
    this.geometry.dispose();
    this.back.dispose();
    this.front.dispose();
  }

  private contains(part: Part, point: Vector3, dir: Vector3): boolean {
    const mesh = part.mesh;
    this.sphere.set(part.centroid, part.radius).applyMatrix4(mesh.matrixWorld);
    if (!this.sphere.containsPoint(point)) return false;
    this.inverse.copy(mesh.matrixWorld).invert();
    this.localRay.set(point, dir).applyMatrix4(this.inverse);
    const bvh = mesh.geometry.boundsTree as MeshBVH | undefined;
    if (!bvh) return false;
    return bvh.raycast(this.localRay, DoubleSide).length % 2 === 1;
  }
}
