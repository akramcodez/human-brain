import { Box3, Color, Group, Mesh, Sphere, Vector3 } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { acceleratedRaycast, computeBoundsTree } from 'three-mesh-bvh';
import type { Theme } from '../app/state';
import { createTissueMaterial, setGlass } from './materials';
import type { TissueMaterial } from './materials';
import {
  CAP_GREY,
  CAP_WHITE,
  GLASS_COLOR,
  LOBE_COLORS,
  RIM_COLOR,
  SULCUS_COLOR,
  SYSTEM_COLORS,
} from './palette';
import type { Region, System } from './palette';

Mesh.prototype.raycast = acceleratedRaycast;

export type Side = 'l' | 'r' | 'm';

export interface Part {
  id: string;
  system: System;
  region: Region;
  schematic: boolean;
  side: Side;
  mesh: Mesh<BufferGeometry, TissueMaterial>;
  home: Vector3;
  centroid: Vector3;
  radius: number;
  anchor: Vector3;
  target: PartTarget;
  state: PartTarget;
}

export interface PartTarget {
  visible: number;
  glass: number;
  dim: number;
  glow: number;
  lobe: number;
  offset: Vector3;
  /** Uniform scale about the centroid (atrophy, enlargement). */
  scale: number;
}

function sideOf(id: string): Side {
  if (id.endsWith('_l')) return 'l';
  if (id.endsWith('_r')) return 'r';
  return 'm';
}

function emptyTarget(): PartTarget {
  return { visible: 1, glass: 0, dim: 0, glow: 0, lobe: 0, offset: new Vector3(), scale: 1 };
}

export class Brain {
  readonly root = new Group();
  readonly parts = new Map<string, Part>();
  readonly bounds = new Box3();
  readonly center = new Vector3();
  private breath = 0;
  private pulse = 0;
  reducedMotion = false;
  /** The first update jumps straight to the targets so nothing dissolves out on load. */
  private settled = false;

  static async load(url: string): Promise<Brain> {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.loadAsync(url);
    const brain = new Brain();
    brain.build(gltf.scene);
    return brain;
  }

  private build(scene: Object3D): void {
    const meshes: Mesh[] = [];
    scene.traverse((o) => {
      if ((o as Mesh).isMesh) meshes.push(o as Mesh);
    });
    scene.updateMatrixWorld(true);
    for (const src of meshes) {
      const extras = src.userData as { system: System; region: Region; schematic: boolean };
      const geometry = src.geometry.clone();
      geometry.applyMatrix4(src.matrixWorld);
      computeBoundsTree.call(geometry);
      geometry.computeBoundingSphere();
      const material = createTissueMaterial(SYSTEM_COLORS[extras.system].paper);
      const mesh = new Mesh(geometry, material) as Mesh<BufferGeometry, TissueMaterial>;
      mesh.name = src.name;
      mesh.userData.partId = src.name;
      const sphere = geometry.boundingSphere ?? new Sphere();
      const part: Part = {
        id: src.name,
        system: extras.system,
        region: extras.region,
        schematic: extras.schematic,
        side: sideOf(src.name),
        mesh,
        home: new Vector3(),
        centroid: sphere.center.clone(),
        radius: sphere.radius,
        anchor: sphere.center.clone(),
        target: emptyTarget(),
        state: emptyTarget(),
      };
      this.parts.set(part.id, part);
      this.root.add(mesh);
      if (!part.schematic && part.system !== 'visual') this.bounds.expandByObject(mesh);
    }
    this.bounds.getCenter(this.center);
    for (const part of this.parts.values()) part.anchor.copy(this.surfaceAnchor(part));
  }

  private surfaceAnchor(part: Part): Vector3 {
    const pos = part.mesh.geometry.getAttribute('position');
    const dir = part.centroid.clone().sub(this.center).normalize();
    const best = new Vector3();
    const v = new Vector3();
    let bestScore = -Infinity;
    for (let i = 0; i < pos.count; i += 3) {
      v.fromBufferAttribute(pos, i);
      const score = v.clone().sub(part.centroid).dot(dir) - v.distanceTo(part.centroid) * 0.35;
      if (score > bestScore) {
        bestScore = score;
        best.copy(v);
      }
    }
    return best;
  }

  setTheme(theme: Theme): void {
    for (const part of this.parts.values()) {
      const u = part.mesh.material.userData.uniforms;
      u.uSulcus.value.set(SULCUS_COLOR[theme]);
      u.uRim.value.set(part.state.glass > 0.01 ? GLASS_COLOR[theme] : RIM_COLOR[theme]);
      u.uRimStrength.value = theme === 'lab' ? 0.4 : 0.25;
      u.uCurvature.value = part.system === 'cortex' || part.system === 'cerebellum' ? 1 : 0.45;
      const cap =
        part.system === 'white_matter'
          ? CAP_WHITE[theme]
          : part.system === 'cortex' || part.system === 'cerebellum'
            ? CAP_GREY[theme]
            : SYSTEM_COLORS[part.system][theme];
      u.uCap.value.set(cap);
      part.mesh.material.userData.baseColor = new Color(SYSTEM_COLORS[part.system][theme]);
      const lobe = LOBE_COLORS[part.region];
      part.mesh.material.userData.lobeColor = new Color(
        lobe ? lobe[theme] : SYSTEM_COLORS[part.system][theme],
      );
      part.mesh.material.userData.glassColor = new Color(GLASS_COLOR[theme]);
      part.mesh.material.userData.rimColor = new Color(RIM_COLOR[theme]);
      part.mesh.material.clearcoat = part.region === 'deep' ? 0.5 : 0.35;
      part.mesh.material.roughness = part.region === 'deep' ? 0.55 : 0.48;
      part.mesh.material.sheen = theme === 'lab' ? 0.25 : 0.5;
    }
  }

  update(dt: number, time: number): void {
    const k = this.settled ? 1 - Math.pow(2, -dt / (this.reducedMotion ? 0.0001 : 0.12)) : 1;
    this.settled = true;
    for (const part of this.parts.values()) {
      const s = part.state;
      const t = part.target;
      s.visible += (t.visible - s.visible) * k;
      s.glass += (t.glass - s.glass) * k;
      s.dim += (t.dim - s.dim) * k;
      s.glow += (t.glow - s.glow) * k;
      s.lobe += (t.lobe - s.lobe) * k;
      s.offset.lerp(t.offset, k);
      s.scale += (t.scale - s.scale) * k;

      const mat = part.mesh.material;
      const u = mat.userData.uniforms;
      const data = mat.userData as {
        baseColor?: Color;
        lobeColor?: Color;
        glassColor?: Color;
        rimColor?: Color;
      };
      if (data.baseColor && data.lobeColor)
        mat.color.copy(data.baseColor).lerp(data.lobeColor, s.lobe);
      if (data.rimColor && data.glassColor)
        u.uRim.value.copy(data.rimColor).lerp(data.glassColor, s.glass);
      u.uDissolve.value = s.visible > 0.995 ? 0 : 1 - s.visible;
      u.uDim.value = s.dim;
      u.uGlow.value = s.glow;
      setGlass(mat, s.glass);
      part.mesh.visible = s.visible > 0.01;
      part.mesh.scale.setScalar(s.scale);
      part.mesh.position
        .copy(part.centroid)
        .multiplyScalar(1 - s.scale)
        .add(s.offset);
      part.mesh.renderOrder = s.glass > 0.01 ? 2 : 0;
    }

    if (!this.reducedMotion) {
      this.breath = time;
      this.pulse = time;
    }
    const scale = 1 + 0.003 * Math.sin((2 * Math.PI * this.breath) / 5);
    this.root.scale.setScalar(scale);
    const beat = Math.pow(Math.max(0, Math.sin(2 * Math.PI * this.pulse)), 6);
    for (const part of this.parts.values()) {
      if (part.system === 'ventricles') {
        const sc = part.state.scale * (1 + 0.015 * beat);
        part.mesh.scale.setScalar(sc);
        part.mesh.position
          .copy(part.centroid)
          .multiplyScalar(1 - sc)
          .add(part.state.offset);
        part.mesh.material.userData.uniforms.uGlow.value = part.state.glow + 0.08 * beat;
      }
    }
  }

  partFromObject(object: Object3D | null): Part | undefined {
    const id = object?.userData.partId as string | undefined;
    return id ? this.parts.get(id) : undefined;
  }

  get pickable(): Mesh[] {
    const list: Mesh[] = [];
    for (const p of this.parts.values()) {
      if (
        p.mesh.visible &&
        p.state.visible > 0.5 &&
        p.target.visible > 0.5 &&
        p.target.glass < 0.5
      ) {
        list.push(p.mesh);
      }
    }
    return list;
  }
}
