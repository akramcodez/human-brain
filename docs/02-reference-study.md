# 02. Reference study: How Human Eye Works

A teardown of [human-eye.wasmer.app](https://human-eye.wasmer.app/), done by reading its shipped source and using it in a browser. The goal is to copy its *qualities*, not its code or art. Everything here is an observation followed by what we do with it.

## 1. What it is

A single page with a large 3D eye in the centre. Along the top a pill switcher picks a mode (Anatomy, Optics, Defects and more). Along the bottom a glass capsule holds the controls for the current mode. On the side a card explains what you are looking at. Clicking a part of the eye opens an inspector card with a title, a tag, a short body and a key metric. A "Through their eyes" canvas shows what the person sees given the current defect.

## 2. Stack observed

| Area | What it uses | Our take |
| --- | --- | --- |
| Rendering | three.js 0.168 loaded through an `importmap` from unpkg | Same library, but bundled with Vite and pinned, no runtime CDN |
| Structure | One large HTML file with inline CSS and JS | Split into TypeScript modules (see [Architecture](06-architecture.md)) |
| Model | `human_eye.glb` (about 4.6 MB) with named meshes | Same idea: one GLB with strictly named parts, but compressed (Meshopt, KTX2) |
| Textures | Iris albedo (2.1 MB PNG), iris normal (2.7 MB PNG), sclera albedo (609 KB) | Use KTX2 / Basis, aim for a tenth of the size |
| Controls | OrbitControls with per-mode limits | Same, plus a custom camera director for glides |
| Environment | PMREM from a procedural studio scene, no HDR download | Same, zero-byte environment |

## 3. Rendering techniques worth copying

### 3.1 Lighting and tone

- `renderer.toneMapping = ACESFilmicToneMapping`, `toneMappingExposure = 1.05`, sRGB output.
- `setPixelRatio(Math.min(devicePixelRatio, 2))`: never render above 2x.
- A procedural studio environment run through `PMREMGenerator` (a room with a few emissive panels), so reflections look expensive with no texture download.
- A four-light rig: hemisphere fill, a warm key from upper left, a cool rim from behind, a soft fill from the right.
- A canvas-drawn radial gradient as a fake contact shadow under the model. Cheap and soft, never a hard shadow map.

**For the brain:** the same rig, tuned for a wet, soft tissue look. See [Visual design](05-visual-design.md#lighting).

### 3.2 Materials

- `MeshPhysicalMaterial` with clearcoat on the cornea and sclera gives the wet look.
- Separate materials per named mesh, chosen by mesh name prefix when the GLB loads.
- Fresnel rim terms in custom shaders so edges glow softly against the paper background.

**For the brain:** clearcoat for the wet pia surface, subsurface-style wrap lighting for tissue, a fresnel rim that is stronger in "x-ray" view.

### 3.3 The volumetric beam shader

Light rays in the Optics mode are not lines. They are camera-facing ribbons with a shader that fakes a glowing beam:

- Gaussian cross-section: `exp(-d * d * 2.6)`
- Brightens where the beam narrows: `clamp(0.15 / max(0.022, halfWidth), 0.72, 3.0)`
- A travelling shimmer: `0.86 + 0.14 * sin(u * 28.0 - time * 4.6)`
- Soft fades at both ends.
- Additive blending, no depth write.

**For the brain:** this is exactly how nerve signals along tracts should look. A pulse is a bright Gaussian packet that travels along a streamline. See [Visual design](05-visual-design.md#signal-shader).

### 3.4 Living detail

- The eye floats slightly on a sine wave.
- Micro-saccades every 1.8 to 3.6 seconds.
- The eye follows the cursor.
- The pupil "breathes" (hippus) with a small random oscillation.

These four tiny motions are a big part of why it feels alive. **For the brain:** a slow breathing scale (under 0.5%), pulsing CSF in the ventricles, faint background "spontaneous activity" sparkles on the cortex, and a gentle idle turntable that stops when the user interacts.

## 4. Interaction patterns worth copying

| Pattern | How the eye site does it | Brain version |
| --- | --- | --- |
| Mode switcher | Pill at the top, each mode reconfigures camera, controls and visible parts through one `setMode()` | Same, one `setMode()` entry point |
| Camera presets | Per mode and per view, glided to with a lerp (factor about 0.08 per frame) | Same, but with a critically damped spring so it is frame-rate independent |
| "Fix" animation | Applying a correction tweens over 520 ms with cubic ease-out | Same timing family for all state transitions |
| Callouts | A fixed list of anchor points projected with `vector.project(camera)`, clamped into safe zones, drawn as an SVG leader line to a label | Same, plus collision avoidance and occlusion fade |
| Inspector card | Title, tag, body, one metric, from a dictionary keyed by part | Same structure, plus "connects to" chips that jump to a pathway |
| Study card | Diagram, formula, an exam trap ("CBSE / JEE trap"), copy to clipboard | Same, with NEET / AP / A level traps |
| POV canvas | "Through their eyes": Snellen chart, scene or Ishihara plate, blurred and colour-transformed by the current defect | "Through their brain": visual field, motor control, speech, memory demos driven by the current lesion |
| Presets | A defect preset applies a known state in one click | Disorder presets do the same |

## 5. Code structure observed

- One global `state` object, for example `{ mode, viewStyle, showLabels, notesOpen, defect, cvd, povScene, ... }`.
- A pure computation step (`computeOptics()`) derives everything numeric from state.
- `syncAll()` pushes state into the 3D scene, the DOM controls and the cards.
- `setMode()`, `applyDefectPreset()`, `configureControlsForMode()` are the main transitions.
- One `animate()` loop does tweens, camera lerp, living detail, uniforms, `controls.update()`, render, then callout projection.

**Our take:** keep the pattern (single source of truth, pure derive step, one sync step, one loop) but make it typed and reactive. See [Architecture](06-architecture.md#state).

## 6. Visual design observed

| Token | Value | Use |
| --- | --- | --- |
| Paper | `#f6f3eb` plus a 28 px grid | Page background, makes it feel like a notebook |
| Ink | near-black warm grey | Text |
| Accent blue | `#1d5394` | Links, active states, beams |
| Highlight yellow | `#fde79e` | Marker highlight behind handwritten titles |
| Good | `#147a56` | "Normal" status |
| Warn | `#b46d04` | "Mild" status |
| Bad | `#bf3928` | "Severe" status |
| Fonts | Caveat (titles), Patrick Hand (notes), Plus Jakarta Sans (UI) | Handwritten and friendly, with a clean UI face |
| Cards | Frosted glass, soft shadow, large radius | All panels |

**Our take:** keep the notebook feel, it is the identity of the series. Add a dark "lab" theme for the brain because glowing pathways read far better on dark. See [Visual design](05-visual-design.md).

## 7. Weaknesses to avoid

- **Asset weight.** About 10 MB of uncompressed PNG and GLB. We target under 6 MB for first load, all compressed.
- **Single file.** Hard to test and extend. We use modules and tests.
- **Frame-rate dependent lerps.** Camera speed changes with refresh rate. We use time-based damping.
- **Labels can overlap** at some angles. We add collision avoidance.
- **Limited accessibility.** Canvas content has no text alternative. We mirror every structure and pathway in an accessible DOM list. See [Accessibility](10-performance-accessibility.md#accessibility).
- **No deep links.** We serialise state to the URL hash so any view can be shared.

## 8. The five things that make it feel premium

If we get only five things right, these are they:

1. A real, high-quality mesh, lit with tone mapping and a studio environment.
2. Glow done with a proper shader (Gaussian profile, additive, animated), not lines.
3. Tiny constant motion so it never looks frozen.
4. Smooth eased transitions for every change, nothing ever snaps.
5. A restrained, warm, handmade UI that frames the model instead of competing with it.
