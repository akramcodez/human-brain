# Human Brain

An interactive 3D brain that runs in the browser. Explore its anatomy, watch signals travel along real fibre tracts, fire a single neuron and see what happens in common disorders.

**Live:** [akramcodez.github.io/human-brain](https://akramcodez.github.io/human-brain/)

## Features

- **Anatomy:** a realistic brain you can rotate, slice, explode and click to learn about each structure.
- **Pathways:** follow a signal, such as seeing a flash or moving a hand, through the brain with real timing.
- **Neuron:** a live Hodgkin-Huxley simulation with myelin, temperature and drugs.
- **Disorders:** stroke, Parkinson's, Alzheimer's, epilepsy, multiple sclerosis and a free lesion tool.

Also: light and dark themes, share links, presenter mode, keyboard shortcuts (press `?`) and offline use after the first visit.

## Getting started

Requires Node 22 or later.

```bash
corepack pnpm install
```

```bash
corepack pnpm dev
```

Other scripts: `build`, `preview`, `test`, `test:e2e` and `check`.

## Built with

Vite, TypeScript, Preact and three.js.

## Data and references

- Brain geometry: [BodyParts3D](https://lifesciencedb.jp/bp3d/), (c) DBCLS, CC BY-SA 2.1 JP.
- Fibre tracts: HCP1065 tractography atlas, Yeh FC et al. (2022), *Nature Communications* 13: 4933. Data provided in part by the Human Connectome Project, WU-Minn Consortium.
- Neuron model: Hodgkin AL, Huxley AF (1952), *J Physiol* 117: 500 to 544.
- Content: Kandel, *Principles of Neural Science*; Purves, *Neuroscience*; and the papers listed in [docs/04-science-content.md](docs/04-science-content.md#sources).

Full attributions are in [CREDITS.md](CREDITS.md). More detail on how the project works is in [docs/](docs/README.md).

## Disclaimer

For learning only. The disorder simulations are simplified and are not medical advice.

## License

Code is [MIT](LICENSE). The 3D data keeps its own licence, see [CREDITS.md](CREDITS.md).
