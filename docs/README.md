# Planning docs

These documents are the full plan for **How Human Brain Works**. They are written so that someone who has never seen the reference site can build the app from them alone.

| # | Doc | Read it when |
| --- | --- | --- |
| 01 | [Vision](01-vision.md) | You want the why, the audience and the quality bar |
| 02 | [Reference study](02-reference-study.md) | You want to know exactly what makes the eye site feel premium |
| 03 | [Product spec](03-product-spec.md) | You are building a feature and need its exact behaviour |
| 04 | [Science content](04-science-content.md) | You are writing labels, cards, pathways or numbers |
| 05 | [Visual design](05-visual-design.md) | You are touching colour, type, materials, shaders, light or motion |
| 06 | [Architecture](06-architecture.md) | You are writing code |
| 07 | [3D asset pipeline](07-3d-asset-pipeline.md) | You are producing or changing the brain model or fibre data |
| 08 | [Simulation models](08-simulation-models.md) | You are working on the neuron, signals or disorders |
| 09 | [Interaction and UX](09-interaction-ux.md) | You are working on input, camera, panels or onboarding |
| 10 | [Performance and accessibility](10-performance-accessibility.md) | You are checking budgets or a11y |
| 11 | [Roadmap](11-roadmap.md) | You want to know what to build next |
| 12 | [Testing and QA](12-testing-qa.md) | You are verifying anything |
| 13 | [Deployment](13-deployment.md) | You are shipping |
| 14 | [Risks and decisions](14-risks-decisions.md) | You want the open questions and the decision log |

## Ground rules for everything in this repo

1. **Science first.** Every number shown to a user has a source in [Science content](04-science-content.md). If a simplification is made for the visual, the card says so.
2. **Beauty is a feature.** The app must look as good in a still screenshot as in motion. See the quality bar in [Vision](01-vision.md#quality-bar).
3. **Everything is interactive.** If something is drawn, it can be hovered, clicked or driven by a control.
4. **Fast on a mid-range laptop and a recent phone.** Budgets in [Performance](10-performance-accessibility.md).
5. **Licences are respected.** Attribution for every dataset ships with the app. See [3D asset pipeline](07-3d-asset-pipeline.md#licences).
6. **Not medical advice.** Disorder content is educational; the app says so where it matters.

## Glossary

| Term | Meaning here |
| --- | --- |
| Structure | A named anatomical part, for example `hippocampus_l`. Has a mesh, an info card and a colour. |
| Region | A coarser grouping of structures, for example "frontal lobe". |
| Tract | A bundle of white-matter fibres, for example the corticospinal tract. Drawn as streamlines. |
| Pathway | An ordered list of structures and tracts that a signal travels through for one function, for example "vision". |
| Mode | One of the top-level views: Anatomy, Pathways, Neuron, Disorders, Activity. |
| Lesion | A user-placed or preset damaged volume used by the Disorders mode. |
| Study card | The panel that explains the current view with a diagram, formula or fact and an exam trap. |
| POV panel | "Through their brain": a 2D simulation of what a person experiences given the current state. |
