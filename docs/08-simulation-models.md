# 08. Simulation models

The maths that makes the brain "work". Each model is a real, published model at the level of detail a learner can trust, tuned so it runs in real time in a browser.

## 1. Time

- `realTime`: wall clock.
- `simTime`: biological time in milliseconds. `simTime += dt * speed`, where `speed` is 0.1, 0.25 or 1 (Pathways) or a per-mode factor (Neuron default 0.02, so a 2 ms spike lasts 100 ms on screen).
- The UI always shows biological time (for example "43.2 ms") and a "slowed down 10x" badge whenever `speed < 1`.

## 2. Hodgkin-Huxley neuron

### 2.1 Equations

Membrane potential `V` in mV (modern convention, rest about -65 mV), time in ms.

```
Cm dV/dt = I_ext - gNa m^3 h (V - ENa) - gK n^4 (V - EK) - gL (V - EL)

dx/dt = phi(T) * (alpha_x(V) (1 - x) - beta_x(V) x),   x in {m, h, n}

alpha_m = 0.1 (V + 40) / (1 - exp(-(V + 40) / 10))
beta_m  = 4 exp(-(V + 65) / 18)
alpha_h = 0.07 exp(-(V + 65) / 20)
beta_h  = 1 / (1 + exp(-(V + 35) / 10))
alpha_n = 0.01 (V + 55) / (1 - exp(-(V + 55) / 10))
beta_n  = 0.125 exp(-(V + 65) / 80)

phi(T) = 3 ^ ((T - 6.3) / 10)                      (Q10 = 3)
```

| Parameter | Value |
| --- | --- |
| Cm | 1 µF/cm² |
| gNa | 120 mS/cm² |
| gK | 36 mS/cm² |
| gL | 0.3 mS/cm² |
| ENa | +50 mV |
| EK | -77 mV |
| EL | -54.387 mV |

The removable singularities at V = -40 and V = -55 are handled with the limit values (`alpha_m = 1`, `alpha_n = 0.1`) when `|V - Vs| < 1e-6`.

### 2.2 Display convention

The textbook resting potential is about -70 mV. The UI shows `V_display = V - 5`, so rest reads about -70 mV and the peak about +35 to +40 mV. The study card notes "values shifted by 5 mV to match the textbook convention". Threshold line drawn at -55 mV display.

### 2.3 Integration

- Rush-Larsen (exponential Euler) for the gates, forward Euler for V, `dt = 0.01 ms`. Stable at 37 C where kinetics are fast; RK4 fallback in tests to check accuracy.
- Each animation frame advances `simDelta = frameDt * speed` biological ms, which is up to a few hundred substeps; trivial for one compartment, fine for 200 compartments in a worker.

### 2.4 Drugs

| Preset | Model change | Visible result |
| --- | --- | --- |
| Tetrodotoxin (TTX) | `gNa = 0` | No spike at any stimulus |
| Lidocaine | `gNa *= 0.35`, use-dependent: extra block that grows with firing rate | Higher threshold, failures at high rate |
| Tetraethylammonium (TEA) | `gK *= 0.15` | Broad spike, slow repolarisation |
| Cold (temperature slider) | `phi(T)` | Slower, wider spikes |
| Heat in demyelinated axon | `phi(T)` plus MS model | Conduction block (Uhthoff's phenomenon) |

### 2.5 Validation targets (unit tests)

- Rest settles to -65.0 mV (model units) plus or minus 0.5 within 50 ms with no input.
- 1 ms pulse of 10 µA/cm² at 6.3 C produces one spike with peak between +30 and +45 mV.
- 1 ms pulse of 2 µA/cm² produces no spike.
- Continuous 10 µA/cm² gives repetitive firing at about 60 to 70 Hz at 6.3 C.
- TTX: max V below -50 mV for any stimulus up to 50 µA/cm².

## 3. Axon conduction (cable model)

### 3.1 Model

Multi-compartment axon, about 120 to 200 compartments, each with HH channels at nodes and passive membrane on internodes:

```
c_i dV_i/dt = g_axial (V_{i-1} - 2 V_i + V_{i+1}) - I_ion,i(V_i) + I_ext,i
```

- **Unmyelinated:** every compartment active, diameter 1 µm. Visible speed about 0.5 to 2 m/s.
- **Myelinated:** nodes of Ranvier active (1 µm long), internodes (about 100x diameter long) passive with capacitance reduced about 50x and leak reduced by myelin. The spike visibly jumps node to node (saltatory conduction).
- Integration: implicit (backward Euler with a tridiagonal Thomas solve) for the axial term, Rush-Larsen for gates, so `dt = 0.01 ms` stays stable with fine compartments.

### 3.2 Mapping to the 3D axon

The compartment voltage array maps to the axon mesh through the baked `compartment` vertex attribute. Colour ramp: rest (cool) to peak (bright, bloom). The measured conduction velocity (from spike arrival time at two points) is shown live, so turning myelin off produces the number, not a scripted one.

### 3.3 MS demyelination

A plaque sets a range of internodes to "partly demyelinated": capacitance and leak raised by a severity factor. Mild: slower conduction. Severe or warm (phi up): block. This one model powers both the Neuron mode myelin toggle and the Disorders MS preset.

## 4. Synapse

Event driven, simple and honest:

1. Presynaptic spike arrives at the bouton (from the axon model).
2. Calcium influx: `Ca` rises by a fixed amount, decays with `tau_Ca = 10 ms`.
3. Release: each docked vesicle (pool of 8 to 12) releases with probability `p = p_max * Ca^4 / (Ca^4 + K^4)` (Dodge-Rahamimoff cooperativity of about 4). Default `p_max = 0.4`.
4. Transmitter in the cleft: concentration rises per vesicle, cleared with a time constant per transmitter (glutamate about 1 ms, GABA about 2 ms, dopamine about 50 to 100 ms by reuptake, serotonin extended by the SSRI preset).
5. Postsynaptic conductance: alpha-function `g(t) = g_max (t / tau) exp(1 - t / tau)` with `tau` 1 to 2 ms (AMPA), 5 to 10 ms (GABA-A); reversal 0 mV for glutamate (EPSP) and -70 mV for GABA (IPSP). Dopamine is modulatory: it changes the postsynaptic excitability gain rather than producing a fast EPSP, shown as a slow glow.
6. Postsynaptic neuron: a small HH or leaky integrate-and-fire cell, so the user sees summation: one EPSP is not enough, several close together cross threshold.

Vesicle recycling: pool refills with `tau = 500 ms` so high-frequency stimulation shows depression.

## 5. Pathway scheduler

Pathways are not simulated neuron by neuron; they are scheduled from real timing.

### 5.1 Stage timing

For each stage of a pathway (see [Science content](04-science-content.md#pathways-stages-and-timing)):

- Structure stage: duration `d = durMs` (a sampled value in the given range, seeded so it is the same every replay) plus synaptic delay 0.5 to 1 ms per relay.
- Tract stage: duration `d = lengthMm / velocity` (mm/ms equals m/s). Length comes from the median streamline length of that tract in `fibres.json`.
- Parallel stages (for example the dorsal and ventral streams, or low and high fear roads) start together; the next stage starts when its dependencies finish.

The scheduler compiles a pathway into a list of timed events `{ start, end, target }` once; playback is then a pure function of `simTime`, which makes scrubbing and stepping trivial.

### 5.2 Packets

For a tract stage the packet head at time `t` is `head = (t - start) / (end - start) * length`. Each fibre in the bundle gets a small offset (normal distribution, 0 to 3 ms jitter, seeded per fibre) and a per-fibre velocity spread (plus or minus 10%), so the front is ragged and natural.

### 5.3 Crossing rules

Every structure and tract id has `_l` or `_r`. A pathway's stage list is written for one side and the mirror function flips ids, with `cross` markers deciding where the side changes:

- `cross: "all"` (pyramidal decussation is about 85 to 90%: the engine sends 90% of fibres across and 10% down the uncrossed anterior corticospinal tract, which is visible).
- `cross: "nasal"` at the chiasm: fibres from the nasal hemiretina cross, temporal fibres stay; with `side` meaning visual field, the left field lands in the right hemisphere for both eyes.
- `cross: "both"` for the auditory pathway after the cochlear nucleus (bilateral).

## 6. Disorder models

### 6.1 Stroke

- Territories are precomputed sets of structures and a 3D mask (labels from the tissue volume intersected with hand-drawn territory volumes for ACA, MCA, PCA per side).
- Core grows with time since onset: `coreFraction(t) = 1 - exp(-t / tau)`, `tau` about 90 min for display, starting from a small seed; the penumbra is the rest of the territory until it too converts. Treated ("restore flow") freezes the core and recovers the remaining penumbra over 2 s with a visible wash of colour.
- Neuron counter: `lost = 1.9e6 * minutes` capped at a territory-dependent maximum. Card notes this is an average from Saver 2006.
- Symptoms come from the lesion engine (6.6) applied to the core.

### 6.2 Parkinson's: basal ganglia balance

A rate model with five populations (striatum D1, striatum D2, GPe, STN, GPi) is too heavy to explain, so the app uses a transparent reduced model:

```
D        = 1 - loss                          (dopamine level, 0..1; levodopa adds +0.35 clamped)
direct   = w_d * D                           (go)
indirect = w_i * (1.4 - D)                   (no-go)
output   = sigmoid(k * (indirect - direct))  (GPi inhibition of thalamus, 0..1)
movement = 1 - output
tremor   = smoothstep(0.6, 0.85, loss) * (1 - 0.6 * levodopa) * (1 - 0.8 * dbs)
```

`w_d`, `w_i`, `k` are tuned so movement stays near normal until loss is about 60%, then drops steeply (the clinical threshold). DBS of the STN reduces the indirect term. A balance-scale visual shows go versus no-go. The motor POV panel uses `movement` (speed and amplitude) and `tremor` (amplitude of a 5 Hz oscillation with slight frequency noise).

### 6.3 Alzheimer's

Braak stage (0 to 6) maps to per-structure atrophy values from a table (entorhinal first, then hippocampus, then association cortex, primary sensory and motor cortex last). Visuals:

- Shrink: vertex displacement along the normal, `-atrophy * 1.2 mm` on cortex, scale on the hippocampus (down to about 70%).
- Ventricles enlarge (scale up to about 1.6).
- Tau "tangles" shown as dark speckles (instanced) in affected regions in Lab theme.
- Memory POV: recall probability per word `p = p0 * (1 - 0.85 * hippocampalAtrophy)` with a forgetting curve over the delay.

### 6.4 Epilepsy: spreading activity on a cortical graph

- The cortex is reduced to a graph of about 2,000 nodes (k-means on cortex vertices), edges to geometric neighbours within 8 mm plus long-range edges along tracts (from `fibres.json` endpoints), including callosal edges.
- Each node runs a Wilson-Cowan excitatory-inhibitory pair (or FitzHugh-Nagumo for simplicity), with coupling to neighbours. Normal parameters give low, desynchronised activity. At the focus, excitability is raised past a bifurcation so it oscillates; coupling recruits neighbours.
- Generalise toggle raises callosal coupling so the seizure crosses hemispheres.
- Output: node activity drives a cortical emissive texture (scattered to vertices) and the EEG POV (eight virtual electrodes at 10-20 system positions, each a distance-weighted sum of node activity plus pink noise).
- Runs in `field.worker` at 30 Hz.

### 6.5 Multiple sclerosis

Per-tract plaques: each plaque has a position along the tract (arc length) and severity. In Pathways and Disorders, packets passing a plaque slow (`velocity *= 1 - 0.7 * severity`) and drop out (`p_block = severity^2`, raised by temperature). Uses the same conduction idea as the cable model, at the pathway level.

### 6.6 Lesion engine (location to symptom)

1. Input: a set of lesion spheres (centre, radius) or a stroke core mask.
2. Structure hits: sample the tissue volume inside each sphere (Poisson disk, 64 to 256 samples); fraction of each structure's volume affected.
3. Tract hits: for each tract, fraction of streamlines passing through any sphere (precomputed spatial hash of fibre segments).
4. Rules: a declarative rule table in `content/symptoms.json`, for example:

```json
[
  { "if": { "tract": "cst_l", "min": 0.3 }, "then": { "symptom": "weakness", "side": "right", "parts": ["arm", "leg", "face"] } },
  { "if": { "structure": "broca_area_l", "min": 0.4 }, "then": { "symptom": "aphasia_broca" } },
  { "if": { "tract": "optic_radiation_r", "min": 0.5 }, "then": { "symptom": "hemianopia", "field": "left" } },
  { "if": { "structure": "optic_chiasm", "min": 0.3 }, "then": { "symptom": "bitemporal_hemianopia" } },
  { "if": { "structure": "parietal_lobe_r", "min": 0.4 }, "then": { "symptom": "neglect", "side": "left" } },
  { "if": { "structure": "cerebellum", "min": 0.2 }, "then": { "symptom": "ataxia", "side": "same" } },
  { "if": { "structure": "hippocampus_l", "min": 0.5, "and": { "structure": "hippocampus_r", "min": 0.5 } }, "then": { "symptom": "anterograde_amnesia" } }
]
```

5. Severity scales with the fraction affected; symptoms feed the POV panel and the symptom list with plain-language text and the "why" (which structure or tract caused it).

The rule table is reviewed by the science reviewer and covered by a 20-case test set (see [Testing](12-testing-qa.md)).

## 7. Activity mode (stretch)

- Task maps: a curated table of task to region weights (0 to 1), based on meta-analytic association maps (Neurosynth-style terms such as "reading", "motor", "music"). Shown as a smooth emissive field on the cortex (weights spread to vertices by geodesic falloff). The card cites the method and notes its limits.
- Sleep and EEG: synthetic EEG generated as a sum of band-limited noise per band, with weights per stage, plus spindles (12 to 14 Hz bursts of 0.5 to 2 s) and K-complexes in N2, and large 0.5 to 2 Hz waves in N3. Thalamus and cortex pulse at the dominant frequency.

## 8. Determinism

All randomness goes through a seeded PRNG (`util/rng.ts`, mulberry32). Same state plus same seed gives the same visuals and timings, which is required for screenshot tests and for deep links that look the same for everyone.
