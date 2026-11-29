# 11. Roadmap

Milestones are ordered so that something beautiful and shareable exists as early as possible, and every milestone ends with a deployable build. Estimates assume one experienced developer working full time; they are planning numbers, not promises.

## Overview

| # | Milestone | Outcome | Estimate |
| --- | --- | --- | --- |
| M0 | Foundations | Repo, tooling, CI, deploy of an empty shell | 3 days |
| M1 | Asset pipeline and look test | A gorgeous, lit, rotating real brain in both themes | 2 to 3 weeks |
| M2 | Anatomy mode | Select, inspect, lobes, deep, split, slice | 2 to 3 weeks |
| M3 | Pathways mode | Fibres, signal shader, scheduler, 9 pathways | 3 weeks |
| M4 | Neuron mode | HH model, axon, membrane, synapse | 3 weeks |
| M5 | Disorders mode | 5 presets, lesion tool, POV panel | 3 weeks |
| M6 | Polish and launch | Signature moments, a11y, perf, science review, launch | 2 weeks |
| M7 | Activity mode and extras (post-launch) | Tasks, sleep, quizzes, translations | ongoing |

Total to launch: about 14 to 17 weeks.

## M0. Foundations

- [x] Vite + TypeScript strict + pnpm project; ESLint, Prettier, Vitest, Playwright set up
- [x] Folder structure from [Architecture](06-architecture.md#2-folder-structure)
- [x] Design tokens CSS and fonts (self-hosted, subset)
- [x] App shell: top bar, mode switcher (non-functional), control panel, plain background
- [x] GitHub Actions: typecheck, lint, unit tests, build, size check
- [x] Preview deploys per PR and production deploy from `main` (see [Deployment](13-deployment.md))
- [x] `CREDITS.md` and licence files
- **Done when:** the shell is live at a public URL and CI is green.

## M1. Asset pipeline and look test

This milestone decides whether the project looks premium. Do not rush it.

- [x] Download BodyParts3D, write `tools/mesh/fma_map.json` for all v1 structures (89 meshes)
- [x] Mesh pipeline: import, merge, weld, decimate, centre on AC, curvature attribute, name, export. Done in Node (`tools/mesh/build-brain.ts`) instead of Blender; AO is computed at runtime by N8AO instead of baked
- [x] `gltf-transform` optimisation (meshopt, quantisation); validator and mesh-to-content cross-check still to add
- [x] Renderer setup: tone mapping, procedural environment, light rig, contact shadow
- [x] Tissue material with curvature tint, wrap lighting, clearcoat, fresnel rim
- [x] Glass material and the dissolve "peel" transition
- [x] Post: SMAA, bloom, N8AO, vignette, grain
- [x] Atlas and Night themes
- [x] Living detail: breathing, turntable, ventricle pulse
- [x] Camera director with spring glides and presets
- [x] Look test panel (`?look`): angles, both themes, material toggles. Reference screenshots not committed yet
- [x] Quality tiers and adaptive quality
- **Done when:** a 10 s screen recording of the brain turning in both themes is good enough to post.

## M2. Anatomy mode

- [x] Structure registry, `structures.json` for all 54 content entries covering all 89 meshes, with sources
- [x] Picking, hover outline, selection, dimming. Done with BVH raycasts (clip-plane aware) instead of GPU picking
- [x] Inspector card with About and Study tabs
- [x] Views: Whole, Lobes (lobe tint), Deep (glass cortex), Split (hemisphere offset), Slice
- [ ] Tissue volume bake and 3D-texture cut caps. The back-face cap fallback is in use; the volume bake is not done
- [x] Slice plane outline, axial, coronal and sagittal presets with a position slider
- [x] Explode slider
- [x] Callouts with collision avoidance and occlusion fade
- [x] Structure list mirror and live region (accessibility)
- [x] URL state for Anatomy
- [x] Search (substring over names, tags and aliases; not fuzzy yet)
- **Done when:** every structure is selectable with correct content, slices are hole-free, acceptance criteria in the [spec](03-product-spec.md#35-acceptance) pass.

## M3. Pathways mode

- [x] Fibre pipeline: fetch HCP1065 tracts, cluster, orient, resample, pack; hand-authored tracts. Done in Node (`tools/fibres/build-fibres.ts`): 33 atlas tracts plus 43 hand tracts drawn through the brain.glb part bounds, 390 KB
- [x] Fibre loader and ribbon geometry
- [x] Signal shader with packets, jitter, structure pings (pings are part glow driven by the schedule)
- [x] Idle connectome (faint all-tract view)
- [x] `pathways.json` for all 9 pathways with stage timings and crossing rules. Crossings are encoded with side tokens (`_i` ipsilateral, `_c` contralateral, `_b` both) instead of `cross` markers; the uncrossed corticospinal fibres are the `acst` tract. Peripheral nerves and the cord use real body lengths for timing while the drawn tracts are shortened
- [x] Scheduler (compile to timed events), mirroring, playback controls, scrubber, real-time timeline
- [ ] Per-pathway best-view camera presets and "crosses here" callouts. Presets done; callouts not yet
- [ ] Side controls (visual field, hand), fear road variants. Side controls done (the visual field choice uses the same left/right switch as the hand); the fear low and high roads play together instead of as toggles
- [x] Study card per stage
- [x] URL state for Pathways (`pw`, `side`)
- **Done when:** all 9 pathways play correctly at every speed and side, packet timings pass unit tests, and the "seeing" signature shot is recorded. Timings pass; the signature shot is not recorded yet.

## M4. Neuron mode

- [x] HH model with Rush-Larsen integration and the validation tests from [Simulation models](08-simulation-models.md#25-validation-targets-unit-tests). Runs on the main thread instead of a worker: about 80 compartments at a 0.01 ms step is at most a few thousand steps per frame, well under a millisecond. The TTX test checks that no spike occurs (peak below 0 mV) instead of "below -50 mV", which passive charging alone exceeds
- [x] Cable model (backward Euler, Thomas solve), myelinated and unmyelinated. At the squid default of 6.3 C the myelinated axon conducts at about 4.8 m/s and the bare axon at about 0.7 m/s (about 7 times slower). Heat speeds conduction up to a point, then the squid kinetics block it (heat block), so the default stays at 6.3 C
- [x] Neuron scene built procedurally in code (soma, dendrites with spines, axon, myelin sheaths, terminals) instead of a Geometry Nodes GLB; the axon samples compartment voltage from a 256-texel texture
- [x] Oscilloscope panel with phase labels and gate traces
- [x] Membrane scene: Na and K channels open from the live m3h and n4, ion particles and flux, pump
- [x] Synapse scene: calcium, vesicles, release, cleft, receptors, postsynaptic cell. GABA reversal is -78 mV so it hyperpolarises from the -70 mV rest
- [x] Drug presets (TTX, lidocaine use-dependent block, TEA, SSRI) and temperature
- [x] Zoom-in transition from the motor cortex
- **Done when:** model validation tests pass, conduction velocity readouts are in range for myelin on and off, and the spike signature shot is recorded. Tests and velocity readouts pass; the signature shot is not recorded and the e2e suite was not run for this milestone.

## M5. Disorders mode

- [x] Stroke territories (masks), core and penumbra growth, neuron counter, treat action
- [x] Parkinson's balance model, substantia nigra fade, levodopa and DBS
- [x] Alzheimer's Braak staging, atrophy, ventricle enlargement, tangles
- [x] Epilepsy cortical graph, field worker, EEG output (the field runs on about 40 gyrus nodes on the main thread, not in a worker)
- [x] MS plaques on tracts, slowing and block
- [x] Lesion tool and lesion engine with `symptoms.json` rules
- [x] POV panel scenes: visual field, motor, speech, memory, neglect, EEG
- [x] Safety notes and FAST card
- [x] 20-case lesion test set
- **Done when:** each preset updates 3D, symptoms and POV consistently, the lesion test set passes. The lesion set and model tests pass. Known gaps: territory masks have no internal capsule, the parahippocampal gyrus stands in for entorhinal cortex, stroke symptoms use the whole territory before treatment, and blocked MS packets are simply not drawn. The e2e suite and screenshots were not run for this milestone.

## M6. Polish and launch

- [ ] Signature moments pass (see [Visual design](05-visual-design.md#12-signature-moments))
- [x] Onboarding hints, help overlay, presenter mode, share links
- [ ] Mobile layout pass on real devices
- [ ] Accessibility audit (axe, VoiceOver, NVDA, keyboard)
- [ ] Performance pass on all three device tiers
- [ ] Science review of every card, number and rule (external reviewer)
- [x] Credits panel, Open Graph image, meta tags (the image is a drawn card from `tools/offline/og.svg`, not a 3D render; `og:image` is relative until the deploy domain is set)
- [x] Service worker for offline after first load (generated at build by `tools/offline/sw-plugin.ts`, with an update toast)
- [ ] Launch video (30 s) and screenshots
- **Done when:** all quality bar items in [Vision](01-vision.md#quality-bar) hold.

## M7. After launch

- Activity mode (task maps, sleep stages, brain waves)
- Quiz mode ("click the structure", "which lesion causes this?") with exam board tags
- Translations (Hindi, Spanish, others) via `strings/*.json`
- Cranial nerve explorer
- Development and ageing slider (infant to old age volume changes)
- WebGPU renderer (TSL ports of the shaders)
- WebXR view for headsets

## Working agreement

- Small PRs, one feature each, with a short screen recording for anything visual.
- Visual changes update reference screenshots in the same PR.
- Every number added to content cites a source id.
