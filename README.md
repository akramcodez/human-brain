# Neuroscope

A 3D atlas of the human brain. Take it apart, slice it, watch signals travel through it and see what happens when part of it fails.

The interface stays out of the way: a quiet rail of modes and controls on the left, the brain in the middle with an orientation compass and a true scale bar, and the reading text on the right. Every label, number and timing is drawn from published sources.

## Modes

| Mode | What it shows |
| --- | --- |
| **Anatomy** | A realistic brain built from BodyParts3D meshes. Show the lobes, look through the cortex at the deep structures, part the hemispheres, or cut a section in any plane and see solid tissue at the cut. Click any structure, or browse the index, to read what it does and what it connects to. |
| **Pathways** | Pick an action, such as seeing a flash or moving a hand, and watch the signal travel along real fibre tracts with real timing, step by step. |
| **Neuron** | One pyramidal neuron driven by a live Hodgkin-Huxley simulation. Set the stimulus, pulse and temperature, toggle the myelin sheath, add a drug, and zoom from the cell to the membrane and the synapse. |
| **Disorders** | Stroke, Parkinson's, Alzheimer's, epilepsy, multiple sclerosis and free lesions, each tied to the anatomy and pathways and to what changes for the person. |

Keys `1` to `4` switch modes, `/` opens the index, and `?` lists every shortcut. The Atlas and Night themes, labels, presenter mode and a shareable link are in the rail.

## Run it

Requires Node 22 or later.

```bash
corepack pnpm install
```

```bash
corepack pnpm dev
```

```bash
corepack pnpm check
```

`check` runs types, lint, format, unit tests, the production build and the size budget. End to end tests run with `corepack pnpm test:e2e`.

## Stack

Vite, strict TypeScript, Preact with signals, three.js with three-mesh-bvh and postprocessing, and a service worker for offline use. Static hosting, no server.

## Documentation

Design and science notes live in [`docs/`](docs/README.md):

1. [Vision](docs/01-vision.md)
2. [Product spec](docs/03-product-spec.md)
3. [Science content](docs/04-science-content.md): anatomy, pathways, numbers and sources
4. [Visual design](docs/05-visual-design.md)
5. [Architecture](docs/06-architecture.md)
6. [3D asset pipeline](docs/07-3d-asset-pipeline.md)
7. [Simulation models](docs/08-simulation-models.md)
8. [Interaction and UX](docs/09-interaction-ux.md)
9. [Performance and accessibility](docs/10-performance-accessibility.md)
10. [Roadmap](docs/11-roadmap.md)
11. [Testing and QA](docs/12-testing-qa.md)
12. [Deployment](docs/13-deployment.md)
13. [Risks and decisions](docs/14-risks-decisions.md)

## Licence

Code is MIT, see [LICENSE](LICENSE). The brain geometry (BodyParts3D, CC BY-SA 2.1 JP) and fibre tracts (HCP1065, CC BY-SA 4.0) keep their own licences, which apply to the processed asset files. See [CREDITS.md](CREDITS.md).
