# 14. Risks and decisions

## 1. Risks

| # | Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- | --- |
| R1 | BodyParts3D meshes look blocky or noisy up close, so the brain does not look premium | Medium | High | Voxel remesh and smoothing in M1, curvature-driven shading, micro-normal detail; fallback: sculpt a clean cortex in Blender guided by the data, keeping its proportions; worst case evaluate Z-Anatomy geometry (BY-SA) |
| R2 | Meshes and HCP1065 fibres do not line up (different subjects and spaces) | High | Medium | Landmark registration plus a lattice warp in M1; acceptance checks on the internal capsule, optic radiation and fornix; allow small hand corrections to fibres near deep structures |
| R3 | Licence mistakes (share-alike spreading, missing attribution, NC data) | Low | High | Separate SA asset files, `CREDITS.md`, in-app credits, licence re-check before launch (see decision D6) |
| R4 | Too heavy for phones | Medium | High | Budgets, LODs, quality tiers, adaptive pixel ratio, on-demand rendering; test on a real low-tier device from M1 |
| R5 | Scientific errors or oversimplification | Medium | High | Sources for every number, flagged simplifications, external review, correction issue template |
| R6 | Scope creep (Activity mode, quizzes, XR) delays launch | High | Medium | M7 is explicitly post-launch; roadmap gates |
| R7 | Transparency sorting artefacts (glass cortex, ventricles, signals) | Medium | Medium | Strict render order: opaque, ventricles, glass shell, additive signals; signals do not write depth; test angles in visual regression |
| R8 | Safari and iOS WebGL quirks (memory limits, KTX2, float textures) | Medium | Medium | Test WebKit from M1; avoid float render targets where half float works; keep GPU memory under budget |
| R9 | Disorder content upsets users or is mistaken for medical advice | Low | Medium | Calm tone, disclaimers, FAST info, no gore, reviewer sign-off |
| R10 | Text labels clutter the view | Medium | Low | Per-view priority lists, collision avoidance, max label counts |

## 2. Decision log

| id | Date | Decision | Why | Status |
| --- | --- | --- | --- | --- |
| D1 | 2026-11-23 | three.js with WebGL 2, not WebGPU, for v1 | Universal support today; shaders ported to TSL later | Accepted |
| D2 | 2026-11-23 | Plain three.js plus Preact signals, not React Three Fiber | Custom hot loop, small UI, smaller bundle | Accepted, revisit if UI grows |
| D3 | 2026-11-23 | BodyParts3D 4.0 as primary geometry | CC BY per the official archive page, FMA-labelled, real subject | Accepted |
| D4 | 2026-11-23 | HCP1065 atlas as primary fibre source | Real population tractography, named tracts, open licence (CC BY-SA 4.0) | Accepted |
| D5 | 2026-11-23 | Two themes: Atlas (light) and Night (glow) | A plain light field reads like a printed plate; pathways read best on dark | Accepted |
| D6 | 2026-11-23 | Licences checked: the BodyParts3D archive page shows "CC BY", but the downloaded OBJ headers state CC BY-SA 2.1 Japan, so the brain mesh is treated as CC BY-SA 2.1 JP; HCP1065 is CC BY-SA 4.0 | Follow the stricter file-level licence; share-alike applies to `brain.glb` and `fibres.bin`, code stays MIT | Accepted |
| D7 | 2026-11-23 | Pathways are scheduled from literature timings, not simulated spiking networks | Honest timing, cheap, scrubbable; neuron-level simulation is shown in Neuron mode | Accepted |
| D8 | 2026-11-23 | Hodgkin-Huxley (1952) parameters with a 5 mV display shift | Classic, verifiable model; textbook resting value | Accepted |
| D9 | 2026-11-23 | Code under MIT, assets under their upstream-compatible licences | Keeps code reusable while honouring share-alike on data | Accepted |
| D10 | 2026-11-27 | Name: **Neuroscope**, with an anatomical-plate look (serif titles, plate caption, orientation marker, scale bar, docked panels) | A name and look of its own that frames the model cleanly and accurately | Accepted |
| D11 | 2026-11-23 | Host on GitHub Pages through Actions, built with a relative base (`./`) | Zero extra accounts, deploys from `main`; the same `dist` works unchanged on Cloudflare Pages if we move | Accepted |

## 3. Open questions

1. **Domain.** The name is decided (D10); a domain is still needed.
2. **Hosting:** decided in M0 (D11). GitHub Pages needs the repo to be public or a paid plan; the deploy job runs only when the repository variable `PAGES_ENABLED` is `true`.
3. **Exam boards:** which syllabi to tag first (CBSE and NEET, AP Psychology, A level Biology)? Affects the wording of common mistakes.
4. **Neuron mesh source:** fully hand-modelled versus a NeuroMorpho reconstruction (more real, needs citation and licence check per cell).
5. **Science reviewer:** who, and by when (needed before M6).
6. **Activity mode data:** curated weights versus derived from an open meta-analysis map (licence and accuracy trade-off).
7. **Translations:** which languages first.
