# 10. Performance and accessibility

## 1. Target devices

| Tier | Example | Target |
| --- | --- | --- |
| High | Desktop with discrete GPU, M-series Mac | 60 fps (120 on ProMotion when idle-cheap), High quality, all effects |
| Medium | 2021 MacBook Air, Intel Iris Xe laptop, iPhone 13+ | 60 fps, Medium quality |
| Low | 2022 mid-range Android (Adreno 6xx), older iPads | 30 fps or better, Low quality |

GPU tier detection: `detect-gpu` (benchmark table lookup) at startup, plus a runtime frame-time monitor.

## 2. Budgets

| Metric | Budget |
| --- | --- |
| First meaningful frame (lit brain), mid laptop, fast 4G | under 2.5 s |
| Largest Contentful Paint (app shell) | under 1.2 s |
| JS on first load (gzip) | app shell under 60 KB; lazy renderer chunk (three.js, postprocessing, N8AO, BVH) keeps total JS under 460 KB (raised from 400 KB when Pathways was added: the nine pathway scripts are about 7 KB of gzipped text content, not code; raised from 420 KB for Neuron mode: the neuron models, procedural neuron scene and panel add about 14 KB and replace a neuron GLB download; raised from 440 KB for Disorders mode: six disorder models, the disorder renderer, panel and point-of-view drawings add about 20 KB, with the atlas and symptom rules in a lazy chunk loaded only in Disorders mode) |
| First-load assets | under 4 MB |
| Total assets after all modes visited | under 12 MB |
| Draw calls per frame (Pathways, High) | under 150 |
| Triangles per frame | High 600k, Medium 300k, Low 200k |
| GPU memory | under 300 MB |
| Main-thread work per frame | under 6 ms on Medium tier |
| Interaction to next paint (INP) | under 100 ms |

Budgets are checked in CI (bundle size with `size-limit`, asset sizes with a script, frame timing with a Playwright performance test on a fixed scene). See [Testing](12-testing-qa.md#performance).

## 3. Quality tiers

| Setting | High | Medium | Low |
| --- | --- | --- | --- |
| Pixel ratio | min(dpr, 2) | min(dpr, 1.5) | 1 |
| Mesh LOD | lod0 | lod0 | lod1 |
| Fibres per tract | 200 | 120 | 60 |
| AO | N8AO half res | off (baked vertex AO only) | off |
| Bloom | mipmap blur | mipmap blur, fewer levels | off (emissive only) |
| Anti-aliasing | SMAA | SMAA | FXAA |
| Ventricle transmission | on | off | off |
| Slice caps | 3D texture | 3D texture | stencil |
| Spontaneous sparkles | 200 | 100 | 0 |

## 4. Adaptive quality

- A rolling average of frame time over 2 s. If it is over 20 ms (target 60) for 2 s, step pixel ratio down by 0.25, then drop one effect, then drop a tier. If it is under 12 ms for 6 s, step back up (with hysteresis so it never oscillates).
- During camera motion, temporarily lower pixel ratio by 0.25 (users do not notice during motion) and restore 300 ms after motion stops. This is the single biggest win on phones.
- On-demand rendering when idle (no tweens, no playback, turntable off): render only on input or state change.

## 5. Techniques

- Meshopt-compressed GLB, decoded in a wasm decoder; KTX2 textures; fonts subset.
- Merge static deep structures by material where they are never individually animated; keep pickable ids via a vertex attribute instead of separate meshes.
- Fibres: one `BufferGeometry` per tract family, ribbons expanded in the vertex shader (no CPU rebuild per frame). Packets are uniforms (head position per tract plus per-fibre offsets in an attribute), so animation costs zero CPU per fibre.
- Frustum culling on; bounding spheres precomputed.
- Avoid shader recompiles at runtime: warm up all material variants during load with `renderer.compileAsync`.
- No per-frame allocations in the loop (reuse vectors, typed arrays). Enforced by a dev-mode allocation sampler.
- Workers for simulations; transferable buffers.
- `requestIdleCallback` for prefetching mode assets.

<a id="accessibility"></a>

## 6. Accessibility

Target: WCAG 2.2 AA for all UI. The 3D view is inherently visual, so everything it conveys also exists as text.

### 6.1 Structure list mirror

- A visually hidden (but focusable when tabbed into) list of every structure visible in the current mode, grouped by system. Focusing an item highlights it in 3D (same as hover); Enter selects it (same as click). This makes the whole Anatomy mode usable with a keyboard and a screen reader.
- The list updates with the mode and view.

### 6.2 Live regions

- An `aria-live="polite"` region announces: selection ("Left hippocampus selected. Memory maker."), pathway stage changes ("Stage 4 of 8: lateral geniculate nucleus, 38 milliseconds"), disorder symptom changes ("New symptom: weakness of the right arm").
- Throttled so playback does not flood the reader (at most one announcement per 1.5 s; full stage list available as text in the study card).

### 6.3 Controls

- All controls are native elements or follow ARIA patterns (radiogroup for segmented controls, slider role with `aria-valuetext` in real units, for example "Stimulus 12 microamps per square centimetre").
- Visible focus ring (`--accent`, 2 px, offset 2 px) on every control.
- Touch targets at least 44 by 44 px on mobile.
- The canvas has `role="img"` with a dynamic `aria-label` describing the current view ("3D brain, deep structures view, rotated to the left side, hippocampus selected").

### 6.4 Motion

- `prefers-reduced-motion: reduce` disables the turntable, breathing, sparkles, camera springs (replaced by 150 ms crossfades) and the Neuron mode zoom-in transition. Pathways playback still works (it is user-initiated) but packets render as a stepped highlight instead of flowing shimmer.

### 6.5 Colour

- Never colour alone: every colour-coded thing has a label or pattern too. Lesions have a hatched pattern; pathway stages are numbered; status colours come with words (Normal, Mild, Severe).
- Palette tested for deuteranopia, protanopia and tritanopia (simulated in CI on reference screenshots, checked by eye after visual changes).
- Contrast checked for both themes.

### 6.6 Content

- Plain-language summaries at about a 12 to 14 year old reading level for card bodies, with technical detail below a "More" toggle.
- Language attribute set; text ready for translation (all strings in `content/` and `ui/strings/en.json`).

### 6.7 Testing

- Automated: axe-core in Playwright on every mode.
- Manual: VoiceOver (macOS, iOS) and NVDA (Windows) pass for the main flows after larger changes; keyboard-only walkthrough.
