# 05. Visual design

The look is the product. This doc defines the art direction, design tokens, materials, shaders, lighting, post-processing, motion and UI components.

## 1. Art direction

**"A living specimen on a scientist's notebook."**

- **Paper theme (default in light OS mode):** the warm graph-paper world of the eye site. The brain is a soft, wet, pinkish-grey specimen under studio light. Handwritten titles with a marker highlight. This is the series identity.
- **Lab theme (dark):** deep blue-black, the brain becomes a glass specimen in a dark room and the pathways glow like fibre optics. This is the "wow" theme for Pathways and recordings.
- **Never:** neon cyberpunk HUDs, rainbow tract soup, flat clip-art colours, gore or realistic blood.

Mood references to collect into `design/moodboard/` (not shipped): museum specimen photography, glass anatomical models, diffusion MRI tractography renders (colour by direction), scientific illustration by Frank Netter (form language only), studio product shots with soft contact shadows.

## 2. Design tokens

Defined once in `src/ui/tokens.css` as CSS custom properties and mirrored in `src/render/palette.ts` for the 3D side.

### 2.1 Colour: UI

| Token | Paper | Lab | Use |
| --- | --- | --- | --- |
| `--bg` | `#f6f3eb` | `#0b1020` | Page background |
| `--grid` | `rgba(29,83,148,0.07)` | `rgba(140,170,255,0.05)` | 28 px grid lines |
| `--ink` | `#1f1d1a` | `#e8ecf6` | Primary text |
| `--ink-2` | `#5b574f` | `#a3acc2` | Secondary text |
| `--glass` | `rgba(255,253,248,0.72)` | `rgba(18,24,44,0.62)` | Card fill (with backdrop blur 14 px) |
| `--glass-line` | `rgba(31,29,26,0.08)` | `rgba(255,255,255,0.08)` | Card border |
| `--accent` | `#1d5394` | `#7fb2ff` | Active, links, focus ring |
| `--marker` | `#fde79e` | `#5a4a12` | Highlight behind handwritten titles |
| `--good` | `#147a56` | `#4fd1a1` | Normal |
| `--warn` | `#b46d04` | `#f2b24a` | Mild, caution |
| `--bad` | `#bf3928` | `#ff7a66` | Severe, lesion |
| `--shadow` | `0 10px 30px rgba(31,29,26,0.10)` | `0 10px 30px rgba(0,0,0,0.45)` | Card shadow |

All text and token pairs meet WCAG AA contrast (4.5:1 for body text, 3:1 for large text and UI). Verified with a script in CI (see [Testing](12-testing-qa.md)).

### 2.2 Colour: anatomy

Systems get a hue family so related parts read together. Values are linear-space friendly and tested for colour-vision deficiency (deuteranopia, protanopia, tritanopia) so no two adjacent systems are confused.

| System | Paper | Lab | Members |
| --- | --- | --- | --- |
| Cortex tissue | `#e9b7ae` base, `#c98b84` sulci | `#c9b8e8` glass | All cortex |
| Frontal | `#f0a988` | `#ff9e7a` | Lobes view |
| Parietal | `#9fc4e8` | `#79b8ff` | |
| Temporal | `#a9d6a0` | `#7ee0a0` | |
| Occipital | `#d8b2e6` | `#c99bff` | |
| Insula | `#f2d58a` | `#ffd36b` | |
| Limbic | `#e58fa8` | `#ff7fae` | Hippocampus, amygdala, cingulate, fornix, mammillary |
| Basal ganglia | `#7fb7b0` | `#5fe0d0` | Caudate, putamen, pallidum, STN, accumbens |
| Diencephalon | `#e7c07a` | `#ffc861` | Thalamus, hypothalamus |
| Brainstem | `#c7a58f` | `#d9b49a` | Midbrain, pons, medulla |
| Cerebellum | `#d9a3a0` | `#f2a0a0` | |
| Ventricles / CSF | `#8fc9ef` (translucent) | `#5ad1ff` (glowing) | |
| Dopamine neurons | `#3b2a26` (neuromelanin dark) | `#ff8b3d` | Substantia nigra, VTA |
| White matter cut | `#f3efe6` | `#dfe5f5` | Slice caps |
| Grey matter cut | `#b49a8c` | `#8f86a8` | Slice caps |
| Lesion | `#bf3928` | `#ff5a48` | Disorders |

### 2.3 Colour: tracts

Default tract colouring uses the standard diffusion MRI direction convention, which experts recognise instantly: **red** for left-right, **green** for front-back, **blue** for up-down, computed per vertex from the local tangent: `rgb = abs(tangent)`, then lifted to a pastel in Paper (`mix(rgb, white, 0.35)`) and saturated in Lab. In Pathways mode the active pathway overrides this with its own colour so it stands out:

| Pathway | Colour (Lab) |
| --- | --- |
| See | `#7fb2ff` |
| Move | `#ff9e7a` |
| Feel touch | `#ffd36b` |
| Hear | `#7ee0a0` |
| Speak | `#c99bff` |
| Remember | `#ff7fae` |
| Fear | `#ff5a48` (low road), `#ffb199` (high road) |
| Reward | `#ff8b3d` |
| Reflex | `#5fe0d0` |

### 2.4 Typography

| Role | Font | Size (desktop / mobile) | Notes |
| --- | --- | --- | --- |
| App title, card titles | Caveat 700 | 34 / 28 px | Marker highlight underlay (`--marker`, skewed -1 deg, 0.55 em tall, offset to the lower half) |
| Handwritten notes, callouts | Patrick Hand 400 | 17 / 16 px | Leader-line labels |
| UI, body | Plus Jakarta Sans 400, 600, 700 | 14 to 15 / 14 px | |
| Numbers, oscilloscope, timing | JetBrains Mono 500 | 13 px | Tabular figures |

Fonts are self-hosted WOFF2, subset to Latin, `font-display: swap`, preloaded for Plus Jakarta Sans and Caveat only.

### 2.5 Shape and spacing

- Spacing scale: 4, 8, 12, 16, 24, 32, 48 px.
- Radii: cards 20 px, pills 999 px, buttons 12 px, chips 10 px.
- Card backdrop blur 14 px with saturation 1.2; fall back to opaque `--glass` with alpha 0.95 when `backdrop-filter` is unsupported or in low-power mode.

### 2.6 Icons

Lucide icons (MIT), 1.75 px stroke, 18 px. No emoji anywhere in the UI.

<a id="lighting"></a>

## 3. Lighting

Physically based rendering, linear workflow, sRGB output.

| Setting | Value |
| --- | --- |
| Tone mapping | `AgXToneMapping` (fallback `ACESFilmicToneMapping`), choose by A/B screenshot review; exposure 1.0 to 1.1 |
| Environment | Procedural studio: `RoomEnvironment`-style scene with 3 soft area emitters, through `PMREMGenerator`, intensity 0.6 |
| Hemisphere | Sky `#fff6ec`, ground `#c9b9a8`, 0.35 |
| Key | Directional, warm `#fff1e0`, 2.2, from upper front left (-0.6, 1.0, 0.8) |
| Rim | Directional, cool `#cfe3ff`, 1.6, from behind (0.2, 0.4, -1.0); this is what separates the brain from the paper |
| Fill | Directional, neutral, 0.5, from lower right |
| Shadows | None from lights. A soft contact shadow: a plane under the brain with a blurred radial texture (pre-baked 256 px canvas) at 35% opacity in Paper, 55% in Lab |

Lab theme: environment intensity 0.25, key 1.2, rim 2.4 and tinted `#8fb0ff`, background vignette.

## 4. Materials

All materials are created in `src/render/materials/` and chosen by mesh name prefix at load time (see [3D asset pipeline](07-3d-asset-pipeline.md#naming)).

### 4.1 Cortex tissue

`MeshPhysicalMaterial` extended through `onBeforeCompile`:

- Base colour from the palette, modulated by a **curvature map** baked into a vertex attribute (`curv`): sulci (concave) darker and redder, gyri crowns lighter. This one trick is what makes a brain read as a brain.
- Roughness 0.48, clearcoat 0.35, clearcoat roughness 0.28 for a thin wet layer (pia and CSF).
- **Wrap lighting** for a subsurface feel: `NdotL_wrapped = (dot(N, L) + w) / (1 + w)`, `w = 0.35`, plus a red-shifted term in the terminator band (`smoothstep` around NdotL = 0) to mimic light scattering through tissue.
- Optional micro detail: a tiling KTX2 normal map (512 px) of fine vessels on the surface, faded by distance.
- Fresnel rim added in emissive: `pow(1 - dot(N, V), 3.0) * rimStrength`.

### 4.2 Glass (x-ray) mode

When the cortex must show what is inside:

- Transparent, `depthWrite: false`, rendered after opaque deep structures.
- Opacity `base 0.06 + fresnel * 0.5`, so silhouettes and gyri edges stay readable while the middle disappears.
- Colour slightly cool. In Lab theme add an inner glow.
- Order-independent transparency is not needed because only one large transparent shell is drawn at a time; deep structures stay opaque.

### 4.3 Deep structures

Same tissue base with system colours, roughness 0.55, stronger clearcoat (0.5) so they look like polished glass models. Selected state: emissive lift plus outline.

### 4.4 Ventricles

Translucent fluid: transmission 0.6 in High quality (`MeshPhysicalMaterial.transmission`), otherwise alpha 0.55 with fresnel. A slow pulse (period 1 s, synced to a simulated heartbeat, amplitude 1.5%) and drifting caustic noise.

### 4.5 Neuron mode materials

- Membrane: soft lipid look, subsurface wrap, slight iridescence (`iridescence 0.3`) for a microscope feel.
- Myelin: pearly white with clearcoat, segmented with visible nodes of Ranvier.
- Ion channels: small instanced meshes coloured by species (Na+ `#ff9e7a`, K+ `#7fb2ff`, Ca2+ `#ffd36b`, Cl- `#7ee0a0`), open state animates pore width.
- Ions and vesicles: instanced spheres, additive glow sprites in Lab.

<a id="cut-caps"></a>

## 5. Cut caps (slice view)

A slice must look like a real brain section: grey matter rim, white matter core, deep nuclei as islands. Two techniques, chosen by quality:

1. **High: volume-textured caps.** Bake a low-res 3D texture (128 cubed, R8, KTX2 or raw gzip, about 0.5 to 2 MB) of tissue class (0 outside, 1 CSF, 2 grey, 3 white, 4 to N deep structure ids) from the atlas. The clipping plane renders a full-screen-in-bounds quad that samples this 3D texture at world position, mapped to colours with soft edges. Accurate and beautiful.
2. **Fallback: stencil caps.** Classic stencil buffer technique: render back faces incrementing, front faces decrementing, then draw a plane where stencil is non-zero, coloured by the mesh that was cut. Works per closed mesh; less detail but zero extra data.

Both draw a thin ink outline along the cut (screen-space edge detect on the cap mask) to match the notebook style.

<a id="signal-shader"></a>

## 6. Signal shader (pathways)

Signals are the hero visual. Inspired by the eye site's beam shader.

### 6.1 Geometry

Each streamline is a polyline with per-vertex arc length `s` (mm from the start) and total length `L`. Rendered as camera-facing ribbons (two vertices per point, expanded in the vertex shader along `cross(tangent, viewDir)`) with width 0.35 to 0.6 mm in world units, clamped to at least 1.2 px on screen.

### 6.2 Fragment logic (sketch)

```glsl
uniform float uTime;        // seconds of simulated time
uniform float uHead;        // packet head position in mm along the tract
uniform float uPacketLen;   // mm
uniform float uBaseAlpha;   // resting visibility of the tract
uniform vec3  uColor;
varying float vS;           // arc length
varying float vAcross;      // -1..1 across the ribbon

void main() {
  float core = exp(-vAcross * vAcross * 2.6);              // Gaussian cross-section
  float d = (uHead - vS) / uPacketLen;                      // 0 at head, positive behind
  float packet = d >= 0.0 ? exp(-d * d * 4.0) : exp(-d * d * 60.0); // sharp front, soft tail
  float shimmer = 0.88 + 0.12 * sin(vS * 1.7 - uTime * 9.0);
  float a = core * (uBaseAlpha + packet * 1.6 * shimmer);
  gl_FragColor = vec4(uColor * a, a);                       // additive blending
}
```

- Blending additive, `depthWrite: false`, `depthTest: true` against opaque deep structures, so signals pass "behind" the thalamus correctly.
- Many fibres per tract (a bundle of 30 to 200 streamlines) are drawn with small per-fibre time offsets (jitter 0 to 3 ms) so the wave looks organic, like a school of fish rather than one line.
- When a packet reaches a structure, the structure gets an emissive "ping" (rise 60 ms, decay 400 ms in display time) and a ring ripple on its surface.

### 6.3 Idle connectome

In Pathways and Lab theme, all tracts render at `uBaseAlpha = 0.04` with random faint packets (spontaneous activity) at a low rate. Batched into one draw call per tract with `InstancedBufferGeometry` or merged geometry plus a per-vertex fibre id.

## 7. Selection and hover

- **Outline:** screen-space outline pass on a selection mask (render selected and hovered ids into a small mask target, edge detect, composite). Colour `--accent`, 2 px hover, 3 px selected, soft 1 px glow.
- **Dimming:** non-selected structures fade to 35% (eased 250 ms).
- **Hover label:** follows the cursor at a 14 px offset, Patrick Hand.

## 8. Post-processing

Using `pmndrs/postprocessing` (one merged effect pass):

| Effect | Paper | Lab | Low quality |
| --- | --- | --- | --- |
| SMAA | on | on | FXAA |
| Bloom (selective, luminance threshold 0.8, mipmap blur) | subtle, 0.25 | strong, 0.9 | off |
| Ambient occlusion (N8AO, half res) | 0.6 | 0.4 | off |
| Vignette | 0.15 | 0.35 | on |
| Film grain | 0.02 (adds a printed paper feel) | 0.03 | off |
| Depth of field | off by default; on for "photo mode" screenshots | | off |

## 9. Background

- Paper: CSS background (not WebGL) with a 28 px grid and a 140 px major grid at slightly higher alpha, plus a faint paper fibre texture (tiny tiling WebP, 8 KB). The canvas has `alpha: true` so the CSS shows through.
- Lab: radial gradient `#141b33` centre to `#070a14` edge, with a very faint grid.
- The canvas never draws a solid background, which keeps theme switching instant.

## 10. Motion

| Token | Value | Use |
| --- | --- | --- |
| `--ease-out` | cubic-bezier(0.22, 1, 0.36, 1) | Most UI |
| `--ease-in-out` | cubic-bezier(0.65, 0, 0.35, 1) | Mode changes |
| `dur-fast` | 160 ms | Hover, chips |
| `dur-base` | 260 ms | Cards, dimming |
| `dur-slow` | 520 ms | State "fix" tweens (same as the eye site) |
| `dur-scene` | 700 ms | Split, explode, mode camera glides |
| Camera | Critically damped spring, half-life 180 ms | All camera moves |

Living detail (always on, paused with `prefers-reduced-motion`):

- Breathing: scale 1 + 0.003 sin(2 pi t / 5 s).
- Idle turntable: 4 degrees per second around the vertical axis after 8 s of no input; eases in over 1.2 s and stops instantly on input.
- Ventricle pulse at 1 Hz.
- Spontaneous activity sparkles on the cortex in Lab theme (instanced points, 200 max, lifetime 600 ms).

## 11. UI components

| Component | Spec |
| --- | --- |
| Mode switcher | Pill, glass, 44 px tall, active segment is a sliding filled capsule (`--ink` fill, `--bg` text) that animates position with `dur-base` |
| Control capsule | Bottom centre, glass, max width 920 px, 56 px tall, holds segmented controls, sliders, toggles; groups separated by 1 px `--glass-line` |
| Slider | 4 px track, 18 px thumb with a 2 px ring, value bubble on drag in mono font |
| Segmented control | Like the mode switcher, smaller (32 px) |
| Chip | 28 px tall, outline style; selected chip filled with system colour at 20% |
| Study card | 340 px wide, left side; Caveat title with marker; sections: "What you see", diagram (inline SVG), "Key number", "Exam trap" (with a small red margin rule, like a teacher's note), copy button |
| Inspector card | 320 px wide, right side; title, tag chip, body, metric row (big number in mono, label, source link), Connected to chips, See it work buttons |
| Callouts | SVG layer above the canvas: 1.25 px ink leader line with a 3 px dot at the anchor, label in Patrick Hand on a tiny glass pill |
| Oscilloscope | Canvas 2D, phosphor-green trace in Lab, ink trace in Paper, 10 ms grid, labels in mono |
| Toasts | Bottom-left, glass, 3 s |

## 12. Signature moments

These are the shots people will screen-record. Each gets polish time in the roadmap.

1. **The reveal:** on load the brain fades up from the contact shadow while the cortex settles from glass to tissue.
2. **Peel:** cortex dissolves (noise-threshold dissolve with a glowing edge) to reveal deep structures.
3. **The split:** hemispheres slide apart, the corpus callosum fibres stretch like threads then fade.
4. **Seeing:** a flash in the left visual field, fibres light up through the chiasm, and the right occipital pole blooms.
5. **The spike:** in Neuron mode, the action potential races down the myelinated axon, jumping node to node in bright beads.
6. **Stroke:** the territory darkens as the neuron counter ticks up; restoring flow (the "treat" button) saves the penumbra.

## 13. Asset look test

Before any feature work, milestone 1 produces a "look test" page: the brain alone, Paper and Lab themes, three camera angles, with each material toggleable. Screenshots of this page are the reference for all later visual regression tests (see [Testing](12-testing-qa.md#visual-regression)).
