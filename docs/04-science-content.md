# 04. Science content

The scientific source of truth. Every user-facing number lives in the [numbers table](#key-numbers) with a source id from the [sources list](#sources). Content authors add text here first, then into `content/*.json` (see [Architecture](06-architecture.md#data-formats)).

## Rules for content

1. **Cite or cut.** A number with no source does not ship.
2. **Say "about".** Biology varies; show ranges or round numbers and say so.
3. **Flag simplifications.** If the visual compresses reality (timing slowed, a pathway with stages skipped), the card says "simplified".
4. **Plain words first, term second.** "The memory-forming seahorse (hippocampus)" on first mention in a card, then the term.
5. **Lateralisation with care.** Language is left-dominant in about 90% or more of right-handers and most left-handers; say "usually" not "always". Avoid the "left brain logical, right brain creative" myth; there is a myth-busting card for it.
6. **Myths we actively correct:** "we only use 10% of our brain", "left brain vs right brain personalities", "no new neurons in adults" (some adult neurogenesis in the hippocampus is debated), "alcohol kills brain cells outright".

## Structures

Target set for v1. `id` uses snake_case with `_l` or `_r` for paired structures (only the base id is listed). Function text is a seed for the 40 to 80 word card body.

### Cerebral cortex

| id | Name | Region | Core function | Notes for the card |
| --- | --- | --- | --- | --- |
| `frontal_lobe` | Frontal lobe | Cortex | Planning, decisions, personality, voluntary movement | Phineas Gage story (1848) as fun fact |
| `prefrontal_cortex` | Prefrontal cortex | Frontal | Working memory, self-control, planning | Matures last, into the mid 20s |
| `motor_cortex` | Primary motor cortex | Frontal (precentral gyrus) | Sends movement commands | Motor homunculus overlay |
| `premotor_cortex` | Premotor and supplementary motor areas | Frontal | Prepares and sequences movement | |
| `broca_area` | Broca's area | Left inferior frontal gyrus | Speech production, grammar | Paul Broca, patient "Tan", 1861 |
| `parietal_lobe` | Parietal lobe | Cortex | Body sense, space, attention, numbers | |
| `somatosensory_cortex` | Primary somatosensory cortex | Parietal (postcentral gyrus) | Touch, pain, position | Sensory homunculus overlay |
| `temporal_lobe` | Temporal lobe | Cortex | Hearing, language understanding, memory, faces | |
| `auditory_cortex` | Primary auditory cortex | Temporal (Heschl's gyrus) | Sound, organised by pitch (tonotopy) | |
| `wernicke_area` | Wernicke's area | Left posterior superior temporal | Language comprehension | Carl Wernicke, 1874 |
| `fusiform_gyrus` | Fusiform face area | Temporal underside | Face recognition | Prosopagnosia |
| `occipital_lobe` | Occipital lobe | Cortex | Vision | |
| `visual_cortex` | Primary visual cortex (V1) | Occipital (calcarine sulcus) | First cortical stage of vision; a map of the visual field | Left V1 sees the right visual field |
| `insula` | Insula | Hidden in the lateral sulcus | Body awareness, taste, disgust | Revealed by the "peel" view |
| `cingulate_gyrus` | Cingulate gyrus | Medial cortex | Emotion, error detection, attention | |
| `entorhinal_cortex` | Entorhinal cortex | Medial temporal | Gateway to the hippocampus; grid cells | 2014 Nobel (O'Keefe, Moser and Moser) |

### Deep structures

| id | Name | Core function | Notes |
| --- | --- | --- | --- |
| `thalamus` | Thalamus | Relay and gate for almost all senses (not smell) to the cortex | Contains LGN, MGN, VPL nuclei as sub-parts |
| `lgn` | Lateral geniculate nucleus | Visual relay | Six layers |
| `mgn` | Medial geniculate nucleus | Auditory relay | |
| `hypothalamus` | Hypothalamus | Temperature, hunger, thirst, hormones, body clock | About the size of an almond |
| `pituitary` | Pituitary gland | Master hormone gland | Controlled by the hypothalamus |
| `pineal` | Pineal gland | Melatonin | |
| `hippocampus` | Hippocampus | Forming new memories, spatial navigation | H.M., London taxi drivers study |
| `amygdala` | Amygdala | Fear, threat detection, emotional memory | |
| `caudate` | Caudate nucleus | Basal ganglia: goal-directed action, learning | |
| `putamen` | Putamen | Basal ganglia: movement | Caudate plus putamen form the striatum |
| `globus_pallidus` | Globus pallidus | Basal ganglia output | Deep brain stimulation target |
| `nucleus_accumbens` | Nucleus accumbens | Reward, motivation | |
| `subthalamic_nucleus` | Subthalamic nucleus | Basal ganglia control | Main DBS target for Parkinson's |
| `substantia_nigra` | Substantia nigra | Dopamine for movement (pars compacta) | Dark pigment (neuromelanin) |
| `vta` | Ventral tegmental area | Dopamine for reward | |
| `mammillary_bodies` | Mammillary bodies | Memory (Papez circuit) | Damaged in Korsakoff syndrome |
| `fornix` | Fornix | Hippocampus output tract | |
| `corpus_callosum` | Corpus callosum | Links the two hemispheres | About 200 million axons |
| `internal_capsule` | Internal capsule | Highway for motor and sensory fibres | Small strokes here cause large deficits |
| `ventricles` | Ventricular system | Makes and holds cerebrospinal fluid | Lateral, third, fourth ventricles, cerebral aqueduct |
| `choroid_plexus` | Choroid plexus | Produces CSF | |

### Hindbrain and below

| id | Name | Core function | Notes |
| --- | --- | --- | --- |
| `cerebellum` | Cerebellum | Coordination, timing, motor learning, balance | About 80% of all neurons, about 10% of brain volume |
| `midbrain` | Midbrain | Eye movement, reflexes to sight and sound | Superior and inferior colliculi |
| `superior_colliculus` | Superior colliculus | Orienting eyes and head | |
| `inferior_colliculus` | Inferior colliculus | Auditory relay | |
| `pons` | Pons | Relay to the cerebellum, breathing, sleep | |
| `medulla` | Medulla oblongata | Heart rate, breathing, blood pressure, reflexes | Pyramidal decussation |
| `spinal_cord` | Spinal cord (upper segment) | Reflexes, relay | Shown truncated |
| `optic_nerve` | Optic nerve | Retina to brain | About 1 million axons |
| `optic_chiasm` | Optic chiasm | Nasal retinal fibres cross | |
| `optic_tract` | Optic tract | Chiasm to LGN | |
| `olfactory_bulb` | Olfactory bulb | Smell, skips the thalamus | |
| `cranial_nerves` | Cranial nerves (selection) | I to XII stubs, labelled | Stretch: interactive cranial nerve quiz |

### White-matter tracts

| id | Name | Connects | Used by pathway |
| --- | --- | --- | --- |
| `cst` | Corticospinal tract | Motor cortex to spinal cord | Move |
| `optic_radiation` | Optic radiation (with Meyer's loop) | LGN to V1 | See |
| `arcuate_fasciculus` | Arcuate fasciculus | Wernicke's to Broca's | Speak |
| `cc_fibres` | Callosal fibres | Left to right cortex | Split view, epilepsy spread |
| `fornix_tract` | Fornix | Hippocampus to mammillary bodies | Remember |
| `medial_lemniscus` | Medial lemniscus | Medulla to thalamus | Feel touch |
| `ifof` | Inferior fronto-occipital fasciculus | Occipital to frontal | Context |
| `ilf` | Inferior longitudinal fasciculus | Occipital to temporal | See (ventral stream) |
| `slf` | Superior longitudinal fasciculus | Parietal to frontal | See (dorsal stream), attention |
| `uncinate` | Uncinate fasciculus | Temporal pole to orbitofrontal | Fear, memory |
| `cingulum` | Cingulum | Along the cingulate gyrus | Remember |
| `cerebellar_peduncles` | Cerebellar peduncles | Cerebellum to brainstem | Move (cerebellar loop) |
| `acoustic_radiation` | Acoustic radiation | MGN to auditory cortex | Hear |
| `mfb` | Medial forebrain bundle | VTA to accumbens and frontal | Reward |

All tracts except the medial lemniscus and the spinal segments exist in the HCP1065 atlas (see [3D asset pipeline](07-3d-asset-pipeline.md#fibres)); those two are hand-authored splines.

## Pathways: stages and timing

Timing is the honest part of the Pathways mode. Each stage has a structure or tract, a typical conduction velocity, and a cumulative latency range from the literature. Values are approximate and for teaching.

### See (light flash to cortex)

| # | Stage | Latency (cumulative, approx) | Note |
| --- | --- | --- | --- |
| 1 | Retina phototransduction and processing | 20 to 40 ms | Slowest step; photoreceptors are slow |
| 2 | Optic nerve, chiasm, tract | +5 to 10 ms | Nasal fibres (about 53%) cross |
| 3 | LGN | about 30 to 50 ms | |
| 4 | Optic radiation to V1 | about 40 to 70 ms | First V1 responses (macaque) |
| 5 | Ventral and dorsal streams | 70 to 150 ms | Object recognition signals in temporal cortex by about 100 to 150 ms |
| | Human scalp marker | P100 at about 100 ms | Visual evoked potential |

### Move (decide to muscle)

| # | Stage | Note |
| --- | --- | --- |
| 1 | Supplementary motor area and premotor cortex | Readiness potential begins up to about 1 s before self-paced movement |
| 2 | Primary motor cortex | Upper motor neurons (Betz cells in layer V) |
| 3 | Internal capsule (posterior limb), cerebral peduncle, pons | |
| 4 | Medullary pyramids | About 85 to 90% cross (pyramidal decussation) |
| 5 | Lateral corticospinal tract | Fastest fibres about 60 to 70 m/s |
| 6 | Spinal lower motor neuron, then muscle | Cortex to hand muscle about 20 ms (measured with TMS motor evoked potentials) |

### Feel touch (finger to cortex)

Dorsal root ganglion to dorsal column (Aβ fibres, 35 to 75 m/s), gracile and cuneate nuclei, cross as internal arcuate fibres, medial lemniscus, VPL thalamus, S1. First cortical response (N20 somatosensory evoked potential from the wrist) at about 20 ms.

### Hear (sound to cortex)

Cochlea, auditory nerve, cochlear nucleus, superior olivary complex (first binaural comparison, the basis of sound localisation from microsecond time differences), lateral lemniscus, inferior colliculus, MGN, A1. Auditory brainstem response waves I to V within about 6 ms; cortex by about 15 to 20 ms (middle latency).

### Speak (Wernicke to Broca, classic model)

Hear or read a word, Wernicke's area, arcuate fasciculus, Broca's area, motor cortex face area, corticobulbar fibres, cranial nerves V, VII, X, XII. The card states that the modern view is a dual-stream network, and that the Wernicke-Geschwind model is a simplification.

### Remember (encoding)

Association cortex, entorhinal cortex (perforant path), dentate gyrus, CA3, CA1, subiculum, back to entorhinal cortex and cortex. The Papez circuit is a separate playback: hippocampus, fornix, mammillary bodies, mammillothalamic tract, anterior thalamus, cingulate, back to hippocampus.

### Fear (two roads)

| Route | Path | Speed |
| --- | --- | --- |
| Low road | Sensory thalamus to amygdala | Fast: about 12 ms in rats for auditory stimuli; crude |
| High road | Thalamus to sensory cortex to amygdala | Slower (roughly double or more) but detailed |
| Output | Central amygdala to hypothalamus (stress hormones), periaqueductal grey (freezing), brainstem (heart rate, startle) | |

### Reward

VTA dopamine neurons fire to unexpected reward and to cues that predict reward (reward prediction error, Schultz 1997). Mesolimbic: VTA to nucleus accumbens. Mesocortical: VTA to prefrontal cortex. Nigrostriatal (movement): SNc to dorsal striatum. Dopamine neuron baseline firing about 2 to 8 Hz, bursts of about 15 to 30 Hz.

### Reflex (knee jerk)

Muscle spindle stretch, Ia afferent (fastest sensory fibres, 70 to 120 m/s), one synapse on the alpha motor neuron in L2 to L4, back to the quadriceps. Total latency about 20 ms. The brain is informed but not needed.

### Conduction velocities used by the engine

| Fibre class | Diameter | Velocity |
| --- | --- | --- |
| Aα / Ia (myelinated) | 13 to 20 µm | 80 to 120 m/s |
| Aβ (myelinated) | 6 to 12 µm | 35 to 75 m/s |
| Aδ (thinly myelinated, sharp pain) | 1 to 5 µm | 5 to 30 m/s |
| C (unmyelinated, slow pain) | 0.2 to 1.5 µm | 0.5 to 2 m/s |
| Central myelinated tracts (typical) | | 5 to 70 m/s |
| Callosal fibres (typical) | | 5 to 20 m/s, many thin fibres |
| Synaptic delay (chemical) | | about 0.5 to 1 ms per synapse |

## Key numbers

| Fact | Value | Source |
| --- | --- | --- |
| Neurons in the human brain | about 86 billion | [S1] |
| Neurons in the cerebellum | about 69 billion (about 80%) | [S1] |
| Neurons in the cerebral cortex | about 16 billion | [S1] |
| Non-neuronal cells | about 85 billion (roughly 1:1, not the old 10:1 myth) | [S1] |
| Brain mass, adult | about 1.2 to 1.4 kg, about 2% of body mass | [S2] |
| Share of resting energy | about 20% (about 20 W) | [S2] |
| Synapses | on the order of 100 trillion (wide estimates) | [S3] |
| Total myelinated fibre length | about 150,000 to 180,000 km | [S4] |
| Corpus callosum axons | about 200 million | [S5] |
| Optic nerve axons | about 1 million per eye | [S6] |
| Cortex thickness | about 1.5 to 4.5 mm, average about 2.5 mm | [S7] |
| CSF volume | about 150 mL, about 500 mL produced per day (replaced 3 to 4 times daily) | [S8] |
| Cerebral blood flow | about 750 mL/min, about 15% of cardiac output | [S2] |
| Resting membrane potential | about -70 mV | [S9] |
| Action potential peak | about +40 mV | [S9] |
| Action potential threshold | about -55 mV | [S9] |
| Action potential duration | about 1 to 2 ms | [S9] |
| Fastest conduction | about 120 m/s | [S9] |
| Slowest (unmyelinated) | about 0.5 to 2 m/s | [S9] |
| Neurons lost per minute in untreated large-vessel stroke | about 1.9 million | [S10] |
| People with epilepsy worldwide | about 50 million | [S11] |
| Dopamine loss before Parkinson's motor symptoms | about 60 to 80% of striatal dopamine | [S12] |
| People living with dementia worldwide | about 57 million (2021), Alzheimer's 60 to 70% of cases | [S13] |
| Corticospinal fibres crossing at the pyramids | about 85 to 90% | [S6] |

## Disorders: content notes

### Stroke

- Ischaemic (about 85%) versus haemorrhagic. The app simulates ischaemic territories.
- Territories and classic signs:
  - Left MCA: right face and arm weakness more than leg, aphasia.
  - Right MCA: left weakness, left neglect.
  - ACA: contralateral leg weakness.
  - PCA: contralateral homonymous hemianopia, often with macular sparing.
- Core and penumbra: the penumbra is salvageable tissue, the reason "time is brain".
- FAST: Face drooping, Arm weakness, Speech difficulty, Time to call emergency services.

### Parkinson's disease

- Loss of dopamine neurons in the substantia nigra pars compacta. Lewy bodies (alpha-synuclein).
- Cardinal signs: resting tremor (about 4 to 6 Hz), bradykinesia, rigidity, postural instability.
- Basal ganglia model: direct pathway (go) and indirect pathway (no-go). Dopamine loss tips the balance to "no-go". The app shows this as a balance meter.
- Treatment shown: levodopa (precursor), deep brain stimulation of the subthalamic nucleus.

### Alzheimer's disease

- Amyloid plaques and tau tangles. Braak tau staging: I and II transentorhinal and entorhinal, III and IV limbic (hippocampus), V and VI isocortex.
- Hippocampal atrophy, ventricular enlargement, cortical thinning.
- Early symptom: trouble forming new memories; old memories survive longer.

### Epilepsy

- A seizure is excessive, synchronous neural firing. Focal versus generalised. Focal to bilateral spread via the corpus callosum.
- Temporal lobe epilepsy is the most common focal type in adults.
- EEG: spikes, sharp waves, 3 Hz spike-and-wave in absence seizures.

### Multiple sclerosis

- Autoimmune demyelination in the central nervous system. Saltatory conduction fails, so signals slow or block.
- Optic neuritis is a common first sign. Symptoms worsen with heat (Uhthoff's phenomenon), which the temperature slider in Neuron mode can demonstrate.

## Common mistakes (seed list)

| Topic | Trap |
| --- | --- |
| Crossing | Motor and touch pathways cross, so the left hemisphere controls the right body. The cerebellum is the exception in effect: it affects the same side. |
| Optic chiasm | Only nasal fibres cross. A chiasm lesion (pituitary tumour) causes bitemporal hemianopia, not blindness in one eye. |
| Smell | Smell is the only sense that does not relay through the thalamus first. |
| Reflexes | The knee jerk is a monosynaptic spinal reflex; the brain is not needed. |
| Action potential | It is all-or-none; stimulus strength is coded by firing rate, not spike size. |
| Refractory period | The absolute refractory period comes from Na+ channel inactivation (h gate), not from K+ channels. |
| Myelin | Myelin is made by oligodendrocytes in the CNS and Schwann cells in the PNS. |
| Cerebellum | It holds most of the brain's neurons, not the cerebrum. |
| Hippocampus | It forms new memories; it is not the store of all memories. |
| Broca versus Wernicke | Broca's: non-fluent, understands. Wernicke's: fluent, does not understand. |
| Medulla | Controls breathing and heart rate; damage is life-threatening. |

## Sources

| id | Source |
| --- | --- |
| S1 | Azevedo FAC et al. (2009). Equal numbers of neuronal and nonneuronal cells make the human brain an isometrically scaled-up primate brain. *J Comp Neurol* 513(5): 532 to 541. |
| S2 | Raichle ME, Gusnard DA (2002). Appraising the brain's energy budget. *PNAS* 99(16): 10237 to 10239. Also standard physiology texts (Guyton and Hall). |
| S3 | Kandel ER et al. *Principles of Neural Science*, 6th ed. (2021). |
| S4 | Marner L et al. (2003). Marked loss of myelinated nerve fibers in the human brain with age. *J Comp Neurol* 462(2): 144 to 152. |
| S5 | Aboitiz F et al. (1992). Fiber composition of the human corpus callosum. *Brain Res* 598: 143 to 153. |
| S6 | Purves D et al. *Neuroscience*, 6th ed. (2018). |
| S7 | Fischl B, Dale AM (2000). Measuring the thickness of the human cerebral cortex from MRI. *PNAS* 97(20): 11050 to 11055. |
| S8 | Sakka L et al. (2011). Anatomy and physiology of cerebrospinal fluid. *Eur Ann Otorhinolaryngol Head Neck Dis* 128(6): 309 to 316. |
| S9 | Hodgkin AL, Huxley AF (1952). A quantitative description of membrane current and its application to conduction and excitation in nerve. *J Physiol* 117(4): 500 to 544. Plus [S3]. |
| S10 | Saver JL (2006). Time is brain, quantified. *Stroke* 37(1): 263 to 266. |
| S11 | World Health Organization. Epilepsy fact sheet. |
| S12 | Kordower JH et al. (2013). Disease duration and the integrity of the nigrostriatal system in Parkinson's disease. *Brain* 136(8): 2419 to 2431. Plus [S6]. |
| S13 | World Health Organization. Dementia fact sheet. |
| S14 | Braak H, Braak E (1991). Neuropathological stageing of Alzheimer-related changes. *Acta Neuropathol* 82(4): 239 to 259. |
| S15 | LeDoux JE (1996). *The Emotional Brain*. And LeDoux (2000), Emotion circuits in the brain, *Annu Rev Neurosci* 23: 155 to 184. |
| S16 | Schultz W, Dayan P, Montague PR (1997). A neural substrate of prediction and reward. *Science* 275: 1593 to 1599. |
| S17 | Scoville WB, Milner B (1957). Loss of recent memory after bilateral hippocampal lesions. *J Neurol Neurosurg Psychiatry* 20(1): 11 to 21. |
| S18 | Schmolesky MT et al. (1998). Signal timing across the macaque visual system. *J Neurophysiol* 79(6): 3272 to 3278. |
| S19 | Yeh FC et al. (2022). Population-based tract-to-region connectome of the human brain and its hierarchical topology. *Nat Commun* 13: 4933. doi:10.1038/s41467-022-32595-4 |

Before launch, a reviewer with a neuroscience or medical background checks every row of this file. See [Testing](12-testing-qa.md#science-review).
