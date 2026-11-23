# How Human Brain Works

An interactive 3D brain you can take apart, light up and break on purpose, so you understand how it actually works.

Working title. It is the sister project of [How Human Eye Works](https://human-eye.wasmer.app/) and follows the same idea: a beautiful, physically grounded 3D model in the middle of the screen, a small number of modes along the top, live controls along the bottom, and a study card that explains what you are looking at with real numbers.

> Status: planning. There is no application code yet. Everything needed to build it is in [`docs/`](docs/README.md).

## What you will be able to do

| Mode | What it shows |
| --- | --- |
| **Anatomy** | A realistic 3D brain. Peel the cortex, split the hemispheres, slice it anywhere and see real grey and white matter at the cut. Click any structure to learn what it does. |
| **Pathways** | The connections. Pick an action ("see", "move your hand", "hear", "remember", "feel fear", "want a reward", "knee-jerk reflex") and watch the signal travel along real fibre tracts with real timing. |
| **Neuron** | Zoom into one neuron. Drive it with a stimulus and watch a live Hodgkin-Huxley simulation: ion channels open, the spike races down a myelinated axon, a synapse releases transmitter. |
| **Disorders** | Stroke, Parkinson's, Alzheimer's, epilepsy and multiple sclerosis, each tied to the anatomy and pathways above. Place a lesion anywhere and the **Through their brain** panel shows the result: a visual field cut, a weak hand, broken speech. |
| **Activity** (stretch) | The brain at work: tasks light up the regions they use, and sleep stages show their EEG rhythms. |

## Documentation

Start with [`docs/README.md`](docs/README.md). The short version:

1. [Vision](docs/01-vision.md): who it is for and what "great" means
2. [Reference study](docs/02-reference-study.md): a teardown of the eye site and what to copy
3. [Product spec](docs/03-product-spec.md): every mode, control and acceptance criterion
4. [Science content](docs/04-science-content.md): anatomy, pathways, numbers and sources
5. [Visual design](docs/05-visual-design.md): art direction, shaders, lighting, motion, UI
6. [Architecture](docs/06-architecture.md): stack, modules, state, data formats
7. [3D asset pipeline](docs/07-3d-asset-pipeline.md): where the brain and its fibres come from, and licences
8. [Simulation models](docs/08-simulation-models.md): the maths that makes it "work"
9. [Interaction and UX](docs/09-interaction-ux.md)
10. [Performance and accessibility](docs/10-performance-accessibility.md)
11. [Roadmap](docs/11-roadmap.md): milestones and task breakdown
12. [Testing and QA](docs/12-testing-qa.md)
13. [Deployment](docs/13-deployment.md)
14. [Risks and decisions](docs/14-risks-decisions.md)

## Planned stack

Vite, TypeScript, three.js (WebGL 2), Preact with signals for the interface, Web Workers for the simulations, glTF with Meshopt and KTX2 compression for assets. Static hosting. See [Architecture](docs/06-architecture.md).

## Licensing note

The brain geometry and fibre data come from open scientific datasets, some under CC BY-SA 4.0. Those terms apply to the processed asset files. See [3D asset pipeline](docs/07-3d-asset-pipeline.md#licences) before shipping anything.
