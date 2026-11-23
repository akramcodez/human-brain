import { Color, DoubleSide, FrontSide, MeshPhysicalMaterial } from 'three';
import type { Plane, WebGLProgramParametersWithUniforms } from 'three';

export interface TissueUniforms {
  uSulcus: { value: Color };
  uRim: { value: Color };
  uRimStrength: { value: number };
  uCurvature: { value: number };
  uDissolve: { value: number };
  uDissolveEdge: { value: Color };
  uDim: { value: number };
  uGlow: { value: number };
  uGlowColor: { value: Color };
  uCap: { value: Color };
  uCapOn: { value: number };
  uGlass: { value: number };
}

export type TissueMaterial = MeshPhysicalMaterial & { userData: { uniforms: TissueUniforms } };

const VERTEX_HEAD = /* glsl */ `
attribute float _curvature;
varying float vCurv;
varying vec3 vWorldPos;
`;

const FRAGMENT_HEAD = /* glsl */ `
uniform vec3 uSulcus;
uniform vec3 uRim;
uniform float uRimStrength;
uniform float uCurvature;
uniform float uDissolve;
uniform vec3 uDissolveEdge;
uniform float uDim;
uniform float uGlow;
uniform vec3 uGlowColor;
uniform vec3 uCap;
uniform float uCapOn;
uniform float uGlass;
varying float vCurv;
varying vec3 vWorldPos;

float hb_hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float hb_noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hb_hash(i), hb_hash(i + vec3(1, 0, 0)), f.x),
        mix(hb_hash(i + vec3(0, 1, 0)), hb_hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hb_hash(i + vec3(0, 0, 1)), hb_hash(i + vec3(1, 0, 1)), f.x),
        mix(hb_hash(i + vec3(0, 1, 1)), hb_hash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
`;

export function createTissueMaterial(color: string): TissueMaterial {
  const uniforms: TissueUniforms = {
    uSulcus: { value: new Color('#a9615c') },
    uRim: { value: new Color('#cfe3ff') },
    uRimStrength: { value: 0.35 },
    uCurvature: { value: 1 },
    uDissolve: { value: 0 },
    uDissolveEdge: { value: new Color('#ffb36b') },
    uDim: { value: 0 },
    uGlow: { value: 0 },
    uGlowColor: { value: new Color('#7fb2ff') },
    uCap: { value: new Color('#b49a8c') },
    uCapOn: { value: 0 },
    uGlass: { value: 0 },
  };

  const material = new MeshPhysicalMaterial({
    color,
    roughness: 0.48,
    metalness: 0,
    clearcoat: 0.35,
    clearcoatRoughness: 0.28,
    sheen: 0.5,
    sheenRoughness: 0.6,
    sheenColor: new Color('#ffd9d0'),
    side: FrontSide,
  }) as TissueMaterial;
  material.userData.uniforms = uniforms;

  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = VERTEX_HEAD + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vCurv = _curvature;
      vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;`,
    );

    shader.fragmentShader = FRAGMENT_HEAD + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>
      float hbN = hb_noise(vWorldPos * 140.0) * 0.7 + hb_noise(vWorldPos * 420.0) * 0.3;
      if (uDissolve > 0.0 && hbN < uDissolve) discard;`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float sulcus = smoothstep(0.42, 0.72, vCurv) * uCurvature;
      float crown = smoothstep(0.5, 0.25, vCurv) * uCurvature;
      diffuseColor.rgb = mix(diffuseColor.rgb, uSulcus, sulcus * 0.55);
      diffuseColor.rgb *= 1.0 + crown * 0.12;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.333))) * 0.9 + 0.08, uDim * 0.75);`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `vec3 hbV = normalize(vViewPosition);
      float hbFres = pow(1.0 - clamp(abs(dot(normal, hbV)), 0.0, 1.0), 3.0);
      outgoingLight += uRim * hbFres * uRimStrength * (1.0 - uDim * 0.7);
      outgoingLight += uGlowColor * (uGlow * (0.35 + hbFres * 1.4));
      float hbEdge = uDissolve > 0.0 ? smoothstep(uDissolve + 0.06, uDissolve, hbN) : 0.0;
      outgoingLight += uDissolveEdge * hbEdge * 1.6;
      if (uGlass > 0.0) {
        diffuseColor.a = mix(diffuseColor.a, 0.06 + hbFres * 0.5, uGlass);
        outgoingLight = mix(outgoingLight, uRim * (0.4 + hbFres * 1.2), uGlass * 0.85);
      }
      if (uCapOn > 0.5 && !gl_FrontFacing) {
        outgoingLight = uCap;
        diffuseColor.a = 1.0;
      }
      #include <opaque_fragment>`,
    );
  };
  material.customProgramCacheKey = () => 'hb-tissue';
  return material;
}

export function setGlass(material: TissueMaterial, amount: number): void {
  material.userData.uniforms.uGlass.value = amount;
  const glass = amount > 0.001;
  if (material.transparent !== glass) {
    material.transparent = glass;
    material.depthWrite = !glass;
    material.needsUpdate = true;
  }
}

export function setClipping(material: TissueMaterial, planes: Plane[] | null): void {
  const on = !!planes;
  material.clippingPlanes = planes;
  material.side = on ? DoubleSide : FrontSide;
  material.userData.uniforms.uCapOn.value = on ? 1 : 0;
  material.needsUpdate = true;
}
