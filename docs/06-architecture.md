# 06. Architecture

## 1. Stack

| Layer | Choice | Why |
| --- | --- | --- |
| Build | Vite 8, TypeScript 6 (strict) | Fast dev server, simple static output |
| 3D | three.js (pinned, WebGL 2) | Same family as the reference, huge ecosystem, mature glTF support |
| Post-processing | `postprocessing` (pmndrs), `n8ao` | Merged effect passes, good AO |
| UI | Preact + `@preact/signals` | Tiny (about 4 KB), reactive, no virtual DOM churn on every frame |
| Styling | Plain CSS with custom properties, CSS modules | Tokens shared with the 3D palette |
| Simulation | Plain TS in Web Workers (Comlink for the API) | Keep the main thread for rendering |
| Assets | glTF 2.0 (GLB) with `EXT_meshopt_compression`, `KHR_texture_basisu` (KTX2), custom binary for fibres | Small, fast to decode |
| Tests | Vitest (unit), Playwright (e2e and screenshots) | |
| Lint and format | ESLint (typescript-eslint), Prettier | |
| Package manager | pnpm | |
| Hosting | Any static host (GitHub Pages, Cloudflare Pages, Netlify or Vercel) | See [Deployment](13-deployment.md) |

**Why not React Three Fiber?** It is excellent, but the render loop here is custom (time-scaled simulation, signal packets, camera director), and the UI is a thin layer of panels. Plain three.js plus Preact keeps the hot path explicit and the bundle small. Revisit only if the UI grows large (decision log in [Risks and decisions](14-risks-decisions.md)).

**WebGPU:** not in v1. three.js `WebGPURenderer` with TSL is the upgrade path once Safari support is broad; shaders are written so their logic ports to TSL. See [Risks](14-risks-decisions.md).

## 2. Folder structure

```
human-brain/
  index.html
  public/
    assets/              # processed, compressed runtime assets (see 07)
      brain.glb
      fibres.bin
      fibres.json
      tissue-volume.ktx2
      neuron.glb
      textures/*.ktx2
    fonts/*.woff2
    og-image.png
  src/
    main.ts              # boot: capability check, loader, app
    app/
      state.ts           # signals: the single source of truth
      actions.ts         # setMode, select, applyPreset, ...
      derive.ts          # pure functions: state -> derived values
      url.ts             # hash <-> state
      modes/
        anatomy.ts
        pathways.ts
        neuron.ts
        disorders.ts
        activity.ts
    render/
      renderer.ts        # WebGLRenderer, tone mapping, resize, quality tiers
      scene.ts           # scene graph, groups, layers
      loop.ts            # the frame loop
      camera/
        director.ts      # presets, spring glides, framing
        controls.ts      # OrbitControls wrapper with per-mode limits
      lights.ts
      environment.ts     # procedural PMREM studio
      post.ts            # effect composer
      materials/
        tissue.ts
        glass.ts
        fluid.ts
        signal.ts        # tract ribbon shader
        caps.ts          # slice caps
        outline.ts
      objects/
        brain.ts         # GLB load, name routing, structure registry
        fibres.ts        # streamline geometry, bundles
        signals.ts       # packet scheduler -> uniforms
        lesion.ts
        neuron/          # neuron mode scene parts
      picking.ts         # GPU id picking + raycast fallback
      callouts.ts        # 3D anchors -> screen positions
      shaders/*.glsl
    sim/
      hh.worker.ts       # Hodgkin-Huxley
      cable.ts           # multi-compartment axon
      synapse.ts
      pathways.ts        # stage scheduling, timing
      disorders/
        stroke.ts
        parkinson.ts
        alzheimer.ts
        epilepsy.ts
        ms.ts
      lesion.ts          # lesion -> hits -> symptoms
    pov/                 # "Through their brain" canvas scenes
      visual-field.ts
      motor.ts
      speech.ts
      memory.ts
      neglect.ts
      eeg.ts
    ui/
      tokens.css
      components/        # Rail, Sheet, PlateMarks, Slider, Chip, ...
      panels/            # StudyCard, Inspector, POV, Oscilloscope, Help, Search
      a11y/              # structure list mirror, live region
    content/
      structures.json
      pathways.json
      disorders.json
      study-cards.json
      sources.json
    util/
      spring.ts, ease.ts, math.ts, rng.ts, perf.ts
  tools/                 # asset pipeline scripts (see 07), not shipped
    blender/
    fibres/
    volume/
  tests/
    unit/
    e2e/
    visual/
  docs/
```

## 3. Runtime architecture

```
            user input
                |
                v
   +---------------------+        +------------------+
   |  actions.ts         | -----> |  state (signals) |  <---- url.ts (hash)
   +---------------------+        +------------------+
                                     |            |
                         derive.ts (pure, memoised computed signals)
                                     |            |
                   +-----------------+            +-----------------+
                   v                                                v
         render layer (three.js)                          UI layer (Preact)
         - reads signals once per frame                   - components subscribe
         - owns tweens, camera, uniforms                  - rail, sheet, POV
                   ^
                   |
          sim workers (HH, epilepsy field, ...)
          post typed-array snapshots every frame or tick
```

Rules:

1. **State is the only truth.** Nothing in the render or UI layer keeps its own copy of user-visible state.
2. **Derive is pure.** `derive.ts` takes state and content, returns values (visible structures, active tracts, stage timings, symptom list). Unit tested with no DOM or WebGL.
3. **Render reads, never writes state** (except picking, which calls an action).
4. **Animated values are separate from target values.** State holds targets (`splitAmount: 1`); the render layer tweens displayed values toward them. Interrupting a tween never jumps.

<a id="state"></a>

## 4. State shape

```ts
type Mode = 'anatomy' | 'pathways' | 'neuron' | 'disorders' | 'activity';

interface AppState {
  mode: Mode;
  theme: 'paper' | 'lab' | 'auto'; // shown as Atlas and Night
  quality: 'auto' | 'high' | 'low';
  showLabels: boolean;
  selection: StructureId | null;
  hover: StructureId | null;          // transient, not serialised
  camera: { preset: string | null };  // free camera is not serialised by default

  anatomy: {
    view: 'whole' | 'lobes' | 'deep' | 'split' | 'slice';
    hemi: 'both' | 'left' | 'right';
    slice: { orient: 'axial' | 'coronal' | 'sagittal' | 'free'; pos: number; normal?: Vec3 };
    explode: number;                  // 0..1
  };

  pathways: {
    id: PathwayId;
    side: 'left' | 'right' | 'both';
    playing: boolean;
    speed: 0.1 | 0.25 | 1;
    t: number;                        // 0..1 progress
    variant?: 'low' | 'high' | 'both';
  };

  neuron: {
    scene: 'neuron' | 'membrane' | 'synapse';
    stimulus: { amp: number; durMs: number; continuous: boolean };
    myelin: boolean;
    tempC: number;
    drug: 'none' | 'ttx' | 'lidocaine' | 'tea' | 'ssri';
    transmitter: 'glutamate' | 'gaba' | 'dopamine';
  };

  disorders: {
    id: 'stroke' | 'parkinson' | 'alzheimer' | 'epilepsy' | 'ms' | 'none';
    stroke: { territory: 'lmca' | 'rmca' | 'aca' | 'pca'; minutes: number; treated: boolean };
    parkinson: { loss: number; levodopa: boolean; dbs: boolean };
    alzheimer: { braak: 0 | 1 | 2 | 3 | 4 | 5 | 6 };
    epilepsy: { focus: StructureId; generalise: boolean; running: boolean };
    ms: { plaques: TractId[] };
    lesions: Lesion[];                // user-placed spheres
  };

  pov: { open: boolean; scene: PovScene | 'auto' };
  ui: { studyOpen: boolean; helpOpen: boolean; searchOpen: boolean };
}
```

Implemented as nested signals (`signal()` per leaf group) with typed action functions. A dev-only panel (Tweakpane, excluded from production builds) exposes the whole state plus render tuning values.

## 5. The frame loop

```
frame(now):
  dt = clamp(now - last, 0, 50 ms)        // avoid huge jumps after tab switch
  simTime += dt * speedFactor              // pathways and disorders use simTime
  perf.sample(dt)                          // adaptive quality

  applyStateDiffs()                        // only if signals changed since last frame
  tweens.update(dt)                        // split, explode, opacity, dissolve
  director.update(dt)                      // spring camera, framing
  controls.update()
  living.update(dt)                        // breathing, turntable, pulse
  signals.update(simTime)                  // packet heads -> uniforms
  simBridge.pull()                         // latest worker snapshot (HH voltage, epilepsy field)
  picking.maybe()                          // throttled to pointer move, 1 per frame max
  composer.render(dt)
  callouts.update()                        // project anchors, write SVG transforms
```

- Rendering pauses when the tab is hidden (`visibilitychange`) and drops to on-demand rendering when nothing is moving (idle, no tweens, no playback, turntable off). This saves battery.
- `renderer.setAnimationLoop` drives the loop so WebXR remains possible later.

## 6. Scene graph

```
scene
  rig (lights, environment, contact shadow)
  brainRoot                      // scaled to metres, centred on the anterior commissure
    cortex_l, cortex_r           // tissue + glass variants
    deep (group per system)
    cerebellum, brainstem
    ventricles
    caps                         // slice cap meshes
  fibresRoot                     // one object per tract
  signalsRoot                    // packet ribbons (same geometry, different material) or uniforms on fibres
  lesionsRoot
  neuronRoot                     // only loaded and visible in Neuron mode
  helpers (dev only)
```

Layers: 0 default, 1 pickable, 2 bloom-only, 3 selection mask. Clipping planes are set per material for the slice view (`renderer.localClippingEnabled = true`).

## 7. Picking

- **Primary:** GPU id picking. On pointer move (throttled to animation frames) render pickable meshes with a flat `structureIndex` colour into a 1 x 1 pixel render target around the cursor, read back with `readPixels` (async via a pixel buffer object pattern where available). Cost is constant regardless of mesh complexity.
- **Fallback:** three-mesh-bvh accelerated raycasting (also used for the lesion tool, which needs the 3D hit point).
- Transparent glass cortex is skipped when the user is in x-ray mode so clicks reach deep structures.

## 8. Camera director

- Each mode and view defines presets: `{ position, target, fov, minDistance, maxDistance, polarLimits }`.
- `director.glideTo(preset)` drives position and target with a critically damped spring (half-life 180 ms), independent of frame rate.
- `director.frame(structureId)` computes a bounding sphere and moves along the current view direction to fit it at 45% of the viewport height, only if the structure is less than 8% of the viewport or off-screen.
- Named presets: `lateral-l`, `lateral-r`, `superior`, `inferior`, `anterior`, `posterior`, `medial-l`, `medial-r`, plus per-pathway "best view" presets authored by hand.

<a id="data-formats"></a>

## 9. Data formats

### 9.1 `content/structures.json`

```json
{
  "hippocampus_l": {
    "name": "Hippocampus",
    "side": "left",
    "aliases": ["hippocampal formation"],
    "system": "limbic",
    "region": "temporal",
    "tag": "Memory maker",
    "body": "A curled ridge of grey matter inside the temporal lobe...",
    "metric": { "label": "Length", "value": "about 4 to 5 cm", "source": "S6" },
    "connects": ["entorhinal_cortex_l", "fornix", "amygdala_l"],
    "pathways": ["remember"],
    "examTrap": "It forms new memories; storage is spread across the cortex.",
    "mesh": "deep_limbic_hippocampus_l",
    "anchor": [-0.027, -0.021, -0.012]
  }
}
```

Every `source` must exist in `sources.json`; a test enforces it.

### 9.2 `content/pathways.json`

```json
{
  "see": {
    "name": "See",
    "color": "#7fb2ff",
    "bestView": "inferior-oblique",
    "sides": ["left", "right", "both"],
    "stages": [
      { "id": "retina",    "structure": "retina_stub_l",  "durMs": [20, 40], "label": "Retina turns light into signals" },
      { "id": "nerve",     "tract": "optic_nerve_l",     "velocity": 20,     "label": "Optic nerve" },
      { "id": "chiasm",    "structure": "optic_chiasm",   "cross": "nasal",   "label": "Nasal fibres cross" },
      { "id": "tract",     "tract": "optic_tract_r",     "velocity": 20 },
      { "id": "lgn",       "structure": "lgn_r",          "durMs": [2, 5] },
      { "id": "radiation", "tract": "optic_radiation_r", "velocity": 15 },
      { "id": "v1",        "structure": "visual_cortex_r" },
      { "id": "streams",   "parallel": [["slf_r", "parietal_lobe_r"], ["ilf_r", "temporal_lobe_r"]] }
    ]
  }
}
```

Side variants are generated by mirroring ids (`_l` and `_r`) according to `cross` rules, not hand-written twice.

### 9.3 Fibres: `fibres.bin` and `fibres.json`

Custom compact binary, read with a `DataView` straight into GPU buffers:

```
header (json in fibres.json):
  tracts: [{ id, fibreCount, pointOffset, pointCount, lengthMm, colour }]
  quantisation: { min: [x,y,z], scale: [sx,sy,sz] }   // positions as uint16
fibres.bin:
  positions   uint16 x 3 per point   (quantised to the brain bounding box, sub-0.1 mm error)
  fibreStarts uint32 per fibre
  arcLength   float16 per point      (mm from fibre start)
```

Budget: 40,000 to 80,000 points per tract family, about 1.5 to 3 MB total, gzip or brotli on top. See [3D asset pipeline](07-3d-asset-pipeline.md#fibres).

### 9.4 Volume: `tissue-volume.ktx2`

128 cubed, single channel labels (uint8), used by slice caps and by the lesion tool to know which tissue a point is in.

<a id="url-state"></a>

## 10. URL state

- `url.ts` serialises a whitelist of state fields to a compact hash (`#m=pathways&p=see&side=left`).
- Writes are debounced (300 ms) with `history.replaceState`, so the back button is not spammed.
- Mode changes use `pushState` so back returns to the previous mode.
- Parsing is defensive: unknown keys ignored, values validated against enums and ranges.

## 11. Workers

| Worker | Job | Message rate |
| --- | --- | --- |
| `hh.worker` | Hodgkin-Huxley single compartment and multi-compartment axon | Posts a `Float32Array` snapshot (voltage per compartment, gate values, time) every animation frame via transferable buffers; or a SharedArrayBuffer ring when cross-origin isolated |
| `field.worker` | Epilepsy spread and spontaneous activity on a coarse cortical graph (about 2,000 nodes) | 30 Hz |

Pathway scheduling is cheap and runs on the main thread.

## 12. Loading strategy

1. HTML and critical CSS inline, app shell visible immediately (wordmark, rail skeleton, plain background).
2. `main.ts` (target under 120 KB gzip including three.js core parts used) loads, checks WebGL 2.
3. Load `brain.glb` with a progress ring around the logo (stream progress from `fetch`).
4. First frame: brain visible, Anatomy mode usable.
5. Idle-time prefetch: `fibres.bin` (needed for Pathways), then `tissue-volume.ktx2`, then `neuron.glb`. A mode that needs an unloaded asset shows a small inline loader, never a blank screen.
6. Decoders: Meshopt decoder (small, wasm), KTX2 transcoder (Basis, wasm) loaded from our own origin.

## 13. Error handling and capability checks

- No WebGL 2: show a static, beautiful fallback page with a pre-rendered turntable video and the text content (structures, pathways), so the content is still useful.
- Context lost: show a toast and rebuild on `webglcontextrestored`.
- Asset failure: retry once, then a friendly error with a reload button.
- Low memory devices (`navigator.deviceMemory <= 2`): start in Low quality.

## 14. Code conventions

- Strict TypeScript, no `any` except at JSON boundaries (validated with Zod or Valibot schemas at load time in dev builds).
- Dispose every geometry, material and texture on mode unload where the mode owns it.
- Shaders live in `.glsl` files, imported with Vite raw imports, with shared chunks (`#include <brain_common>` via a tiny preprocessor).
- Minimal comments; comment only non-obvious reasons and constraints.
- Conventional Commits, one-line messages.
