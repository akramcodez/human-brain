# 12. Testing and QA

## 1. Test pyramid

| Layer | Tool | What it covers |
| --- | --- | --- |
| Unit | Vitest | `derive.ts`, simulation models, scheduler, lesion engine, URL parsing, content validation, colour contrast |
| Component | Vitest + Testing Library (Preact) | Cards, capsule controls, sliders, accessibility attributes |
| End to end | Playwright (Chromium, WebKit, Firefox) | Mode flows, deep links, keyboard navigation, axe-core scans |
| Visual regression | Playwright screenshots on a fixed GPU-less renderer setup | Look test page, each mode's key states |
| Performance | Playwright with tracing on fixed scenes | Frame time, long tasks, memory growth |
| Manual | Real devices and screen readers | Feel, touch, VoiceOver, NVDA |

## 2. Unit tests: must-have list

### Simulation

- HH validation targets (rest, single spike, sub-threshold, repetitive firing, TTX) from [Simulation models](08-simulation-models.md#25-validation-targets-unit-tests).
- Rush-Larsen versus RK4 reference with `dt = 0.001 ms`: spike peak within 1 mV, timing within 0.05 ms.
- Cable: conduction velocity with myelin on is at least 10 times faster than with myelin off.
- Synapse: release probability rises with calcium with cooperativity, depression under 50 Hz stimulation.
- Parkinson's model: movement above 0.85 for loss under 50%, below 0.5 for loss above 80%.
- Determinism: two runs with the same seed give identical outputs.

### Pathways

- Packet travel time per tract stage equals length divided by velocity (within 1%).
- Mirroring: every pathway's left and right variants reference only existing ids.
- Crossing: "see" with the left visual field ends at `visual_cortex_r`; "move" with the right hand starts at `motor_cortex_l`.

### Content

- Schema validation of every JSON file in `content/`.
- Every `source` id exists in `sources.json`.
- Every structure `mesh` exists in the GLB manifest, and every GLB structure mesh has content.
- Every pathway stage target exists.
- No em dash characters and no emoji in content strings (a simple regex check, house style).

### Lesion engine

A fixed set of 20 lesion cases with expected symptoms, for example:

| Case | Lesion | Expected |
| --- | --- | --- |
| 1 | Left posterior limb of internal capsule, 5 mm | Right weakness of face, arm, leg |
| 2 | Optic chiasm midline, 4 mm | Bitemporal hemianopia |
| 3 | Right optic radiation, 8 mm | Left homonymous hemianopia (or quadrantanopia by position) |
| 4 | Left inferior frontal gyrus, 10 mm | Broca's aphasia |
| 5 | Left posterior superior temporal, 10 mm | Wernicke's aphasia |
| 6 | Right inferior parietal, 15 mm | Left neglect |
| 7 | Right cerebellar hemisphere, 12 mm | Right-sided ataxia |
| 8 | Both hippocampi, 8 mm each | Anterograde amnesia |
| 9 | Left arcuate fasciculus, 6 mm | Conduction aphasia |
| 10 | Left occipital pole, 10 mm | Right homonymous hemianopia with macular involvement |

Cases 11 to 20 are written with the science reviewer.

<a id="visual-regression"></a>

## 3. Visual regression

- A `?test=1` flag freezes time, disables living detail and randomness (seeded), fixes the camera, and sets pixel ratio 1.
- Screenshots: look test (3 angles x 2 themes), Anatomy views (5), each pathway at 3 progress points, Neuron scenes (3), each disorder preset (5), mobile layout (4).
- Compared with a perceptual threshold (Playwright `maxDiffPixelRatio` about 0.002). Runs in a Docker image with a fixed Chromium and SwiftShader or a GPU runner, so output is stable.
- Reference updates go in the same PR as the change that causes them.

<a id="performance"></a>

## 4. Performance tests

- Fixed scenes: Anatomy whole (idle turntable), Pathways "see" playing, Neuron continuous firing, Epilepsy running.
- Measure average and 95th percentile frame time over 10 s, long tasks, JS heap growth over 60 s (must be flat: no leaks).
- Run on a known machine in CI nightly; regressions over 15% fail the job. Real-device checks are manual per milestone.
- Bundle and asset size checks on every PR (`size-limit` and a script for `public/assets`).

## 5. Accessibility

- axe-core scan for each mode and each open panel: zero serious or critical violations.
- Keyboard flow test: reach every control and every structure in the list mirror without a pointer.
- Manual screen reader pass each milestone.
- Contrast script checks every token pair in both themes.

<a id="science-review"></a>

## 6. Science review

- Every card, number, pathway stage and symptom rule is reviewed by someone with a neuroscience or medical background before launch.
- Review checklist per item: correct, appropriately simplified, simplification flagged, source fits, no harmful framing.
- Reviewer sign-off is recorded in `content/REVIEW.md` with date and scope.
- Errors reported after launch get a fast path: a GitHub issue template "Science correction".

## 7. Manual QA checklist (per milestone)

- [ ] Chrome, Safari, Firefox on macOS; Chrome, Edge on Windows; Safari on iOS; Chrome on Android
- [ ] Both themes, all modes, all quality tiers
- [ ] Resize from 320 px to 2560 px wide; rotate a phone mid-animation
- [ ] Tab hidden and restored mid-playback (no jump, no runaway time)
- [ ] Context loss (simulate with `WEBGL_lose_context`) and recovery
- [ ] Deep links: open each sample link fresh
- [ ] Reduced motion on
- [ ] Slow network (Fast 3G throttle): loaders appear, nothing blank
- [ ] Offline after first load

## 8. Hallway test

Five people who have not seen the app, each given one minute and no instructions. Success: at least four of five find the hippocampus, play a pathway and fire a neuron. Notes go into an issue; fixes before launch.
