# 01. Vision

## One line

A gorgeous, scientifically honest, fully interactive 3D brain in the browser that lets anyone see how thinking, moving, seeing, remembering and feeling physically happen, and what goes wrong when parts break.

## Why this exists

Textbook brain diagrams are flat, static and disconnected. Students memorise "Broca's area: speech production" without ever seeing where it is, what it is wired to, or how long a signal takes to get there. Medical and neuroscience apps that do show 3D are either paid, ugly, slow, or locked inside an app store.

The [human eye site](https://human-eye.wasmer.app/) proved a different approach works: one beautiful model, a handful of clear modes, live controls that change real physics, and short explanations with real numbers. This project brings that approach to the most complex organ we have.

## Audience

| Who | What they need | How we serve them |
| --- | --- | --- |
| High school and pre-university students (biology, CBSE, NEET, AP, IB, A level) | Locate structures, know functions, understand reflex arcs and the neuron, avoid exam traps | Anatomy mode, Neuron mode, study cards with exam traps |
| Undergraduate students (psychology, medicine, neuroscience) | Pathways, tracts, lesion to symptom reasoning | Pathways and Disorders modes, the lesion tool, real tract data |
| Curious adults and patients' families | "What is actually happening in a stroke / Parkinson's?" | Disorders mode with the POV panel and plain-language cards |
| Teachers | Something to project in class | Presenter-friendly camera presets, deep links to any state, big labels |
| Creative coders | "How did they make that look?" | Clean open code, readable shaders, the docs in this folder |

## Principles

1. **Show the mechanism, not just the label.** Every mode answers "how does it work", not only "what is it called".
2. **One honest model.** Geometry comes from real anatomical datasets, fibres from real tractography. Stylisation is allowed (colour, glow, translucency), invention is not.
3. **Cause and effect is instant.** Moving a slider changes the 3D view, the POV panel and the numbers in the same frame.
4. **Few controls, deep behaviour.** A top mode switcher, a bottom control capsule and a side card. No menus inside menus.
5. **Calm, warm, handmade.** Graph-paper background, handwritten titles, glass cards, soft studio light. It should feel like a beautiful notebook, not a hospital monitor and not a sci-fi HUD.
6. **Respect the user's machine.** Loads fast, scales quality to the device, works on a phone.

## Quality bar

The app is "done" for a milestone only when all of these hold:

- A screenshot of any mode at any preset looks like a designed poster: no z-fighting, no aliasing shimmer on edges, no harsh unlit sides, no floating labels that overlap.
- The first meaningful frame (a lit, rotating brain) appears in under 2.5 seconds on a mid-range laptop over a 4G-class connection.
- It holds 60 fps on a 2021 MacBook Air and 30 fps or better on a 2022 mid-range Android phone in every mode.
- Every number shown matches a cited source in [Science content](04-science-content.md).
- A first-time visitor can find the hippocampus, watch the vision pathway, and fire an action potential within 60 seconds without reading instructions (verified by hallway tests, see [Testing](12-testing-qa.md)).

## What success looks like

- Shared widely because it is beautiful (the eye site spread on X from a short screen recording; this must record just as well).
- Used in classrooms: teachers deep link to a state ("open the motor pathway with a left capsule stroke").
- Referenced by students as "the place where it finally made sense".

## Non-goals

- Not a clinical or diagnostic tool. No patient data, no uploads of scans in v1.
- Not a full neuroanatomy atlas with every nucleus. Around 40 to 60 named structures are enough; depth comes from pathways and simulation.
- Not a research-grade biophysics simulator. Simulations are real models with real parameters but tuned for teaching and speed.
- No accounts, no backend, no tracking beyond privacy-friendly aggregate analytics.

## Naming

Working title: **How Human Brain Works** (matches "How Human Eye Works"). Alternatives considered: "Inside the Brain", "Brainworks", "Neuroscope". Decision in [Risks and decisions](14-risks-decisions.md).
