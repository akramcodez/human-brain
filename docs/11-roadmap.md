# 11. Status

What the site does today, where it still falls short, and ideas that may come later. The site is updated in place: there are no versions or release dates.

## Built

### Foundations

- Vite, strict TypeScript and pnpm; ESLint, Prettier, Vitest and Playwright
- Design tokens, self-hosted fonts, the rail, stage and docked sheet layout
- CI on every push and pull request (types, lint, format, unit, build, size budget, end to end) and a GitHub Pages deploy from `main` (see [Deployment](13-deployment.md))
- `CREDITS.md`, licence files and an in-app credits panel

### Brain model and look

- BodyParts3D meshes mapped to structures (`tools/mesh/fma_map.json`, 89 meshes) and processed in Node (`tools/mesh/build-brain.ts`): merge, weld, decimate, centre on the anterior commissure, curvature attribute, meshopt compression
- Tone mapping, procedural environment, light rig and contact shadow
- Tissue material with curvature tint, wrap lighting, clearcoat and fresnel rim; a glass material with a dissolve transition
- Post-processing: SMAA, bloom, N8AO (ambient occlusion at runtime), vignette and grain
- Atlas and Night themes, subtle living motion, a camera director with spring glides and presets
- Quality tiers with adaptive quality, and a look test panel (`?look`)

### Anatomy

- 54 content entries covering all 89 meshes, each with sources
- Picking, hover outline, selection and dimming through BVH raycasts that respect the slice plane
- Inspector with About and Study tabs
- Whole, Lobes, Deep, Split and Slice views; axial, coronal and sagittal planes with a position slider; Explode slider; one or both hemispheres
- Callouts with collision avoidance and occlusion fade
- Searchable structure index that mirrors the 3D view for screen readers

### Pathways

- Fibre pipeline in Node (`tools/fibres/build-fibres.ts`): 33 HCP1065 atlas tracts plus 43 hand-drawn tracts, 390 KB in total
- Ribbon geometry, a signal shader with packets and jitter, and an idle connectome view
- Nine pathways in `pathways.json` with stage timings and crossing rules; peripheral nerves and the cord use real body lengths for timing while the drawn tracts are shortened
- Scheduler, playback controls, scrubber, speed control, left and right side choice, and a study card per stage

### Neuron

- Hodgkin-Huxley model with Rush-Larsen integration and a cable model (backward Euler), validated by unit tests
- At the squid default of 6.3 C the myelinated axon conducts at about 4.8 m/s and the bare axon at about 0.7 m/s; heat speeds conduction up to a point, then blocks it
- Procedural neuron, membrane and synapse scenes, an oscilloscope with phase labels and gate traces
- Drugs (TTX, lidocaine, TEA, SSRI) and temperature

### Disorders

- Stroke territories with core and penumbra growth, a neuron counter and a treat action
- Parkinson's balance model with levodopa and deep brain stimulation
- Alzheimer's Braak staging, atrophy and ventricle enlargement
- Epilepsy on a cortical graph with an EEG readout
- MS plaques on tracts with slowing and block
- Free lesion tool driven by `symptoms.json` rules, with a 20-case test set
- "What they see" panel scenes, safety notes and the FAST card

### Shell

- Onboarding hints, help dialog, presenter mode, share links that restore the exact view
- Open Graph image and meta tags
- Service worker for offline use after the first visit, with an update toast

## Known gaps

- Slice caps use a back-face fallback; a baked tissue volume for true cut surfaces is not done.
- Search is substring matching, not fuzzy.
- Pathways have no "crosses here" callouts yet, and the fear pathway plays its low and high roads together instead of as a choice.
- Stroke territory masks have no internal capsule, the parahippocampal gyrus stands in for the entorhinal cortex, and blocked MS packets are simply not drawn.
- The neuron simulation runs on the main thread; it is fast enough at about 80 compartments.
- The content has not yet had a review by someone with a neuroscience or medical background. Corrections are welcome.
- Testing on real phones, a full screen reader pass and a performance pass on low-end devices are still to do.

## Ideas

- Activity mode (task maps, sleep stages, brain waves)
- Quizzes ("click the structure", "which lesion causes this?")
- Translations
- Cranial nerve explorer
- A development and ageing slider
- WebGPU renderer and a WebXR view

## Working agreement

- Small pull requests, one feature each, with a short screen recording for anything visual.
- Every number added to content cites a source id.
