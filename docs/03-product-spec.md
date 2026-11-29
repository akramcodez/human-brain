# 03. Product spec

Every mode, control, panel and acceptance criterion. Science details live in [Science content](04-science-content.md); visual details in [Visual design](05-visual-design.md); maths in [Simulation models](08-simulation-models.md).

## 1. Screen layout

```
+------------------+-------------------------------------------+---------------+
| Neuroscope       |                                           | Specimen      |
| a 3D atlas ...   |                                           | sheet         |
|                  |                                           | (docked,      |
| 01 Anatomy  -    |              3D VIEWPORT                  |  on select    |
| 02 Pathways      |        (no chrome over the model)         |  or per mode) |
| 03 Neuron        |                                           |               |
| 04 Disorders     |                                           |               |
|                  |                                           |               |
| CONTROLS         |  Plate 1. Anatomy, coronal     S   10 mm  |               |
| (current mode)   |  section                      A+P  |---|  |               |
|                  |                                I          |               |
| tools            |                                           |               |
+------------------+-------------------------------------------+---------------+
  rail                stage with plate marks                     sheet
```

- The window is split like an anatomical plate: a rail on the left, the stage in the middle, and a docked sheet on the right that opens when there is something to explain. The canvas only fills the stage, so no panel ever covers the model.
- The stage carries plate marks: a serif figure caption (mode, view and plane), an orientation marker (superior, inferior, anterior, posterior, left, right) that turns with the camera, and a scale bar computed from the camera distance.
- On screens narrower than 760 px: the rail becomes a top header with a scrolling mode list, the controls move to a bar along the bottom, and the sheet becomes a bottom sheet. See [Interaction and UX](09-interaction-ux.md#mobile).

## 2. Global controls

| Control | Where | Behaviour |
| --- | --- | --- |
| Mode list | Left rail, numbered | Switches mode with a camera glide and a crossfade of visible parts (600 ms). Keyboard `1` to `5`. |
| Theme toggle | Rail tools | Atlas (light) and Night (dark). Default follows the OS. |
| Labels toggle | Rail tools | Shows or hides callout labels. Key `L`. |
| Reset view | Rail controls, all modes | Glides to the mode's default camera. Key `R` or double-click empty space. |
| Help | Rail tools | Opens a short overlay with gestures and shortcuts. Key `?`. |
| Share | Rail tools | Copies a deep link of the current state (URL hash). |
| Quality | Inside help overlay | Auto (default), High, Low. |
| Search | Key `/` or the structure list | Fuzzy search over structures, pathways and disorders, jumps there. |

## 3. Mode: Anatomy

**Goal:** know where every major structure is, what it looks like and what it does.

### 3.1 Views (segmented control in the rail)

| View | What is visible |
| --- | --- |
| **Whole** | Intact brain with cortex, cerebellum, brainstem, top of spinal cord. Slow idle turntable. |
| **Lobes** | Cortex tinted by lobe (frontal, parietal, temporal, occipital, insula behind the temporal lobe on peel), with major sulci (central, lateral) drawn as soft ink lines. |
| **Deep** | Cortex fades to 8% opacity glass with a fresnel rim. Deep structures solid: thalamus, basal ganglia (caudate, putamen, globus pallidus), hippocampus, amygdala, hypothalamus, pituitary, corpus callosum, fornix, ventricles. |
| **Split** | Hemispheres separate by 30 mm along the midline (tweened), showing the medial surface: corpus callosum cut face, cingulate gyrus, thalamus, brainstem midline. |
| **Slice** | A clipping plane the user drags. The cut face shows grey and white matter correctly (see [Visual design](05-visual-design.md#cut-caps)). Presets: axial, coronal, sagittal. |

### 3.2 Controls

- View segmented control (above).
- Hemisphere chips: Both, Left, Right.
- Slice plane: orientation (axial, coronal, sagittal, free) and position slider; in free mode a 3D gizmo.
- "Explode" slider (0 to 100%) in Deep view: deep structures move outward along their centroid directions for clarity.
- Labels toggle.

### 3.3 Interaction

- Hover a structure: outline glow (2 px screen-space), cursor label with its name.
- Click: select. The structure stays highlighted, others dim to 35%, the inspector card opens, the camera eases to frame it (only if it is off-screen or tiny).
- Click empty space or `Esc`: deselect.
- Inspector card contents: name, a tag (for example "Limbic system"), 2 to 4 sentence body, one key metric, a "Connected to" chip row (each chip selects that structure), and "See it work" buttons for every pathway that uses it.

### 3.4 Study card (Anatomy)

Changes with view and selection. Example for the hippocampus: a mini diagram of the trisynaptic loop, the fact "Patient H.M. lost the ability to form new declarative memories after both hippocampi were removed in 1953", and a common mistake "The hippocampus forms new memories; long-term storage is distributed across the cortex."

### 3.5 Acceptance

- All 40+ structures in the [structure list](04-science-content.md#structures) are selectable and have a card.
- Slice view shows no holes or inside-out faces at any plane position.
- Split view animation takes 700 ms and is reversible mid-animation without a jump.

## 4. Mode: Pathways

**Goal:** see how a signal flows through the brain for a real function, with realistic order and relative timing.

### 4.1 Pathway picker (rail)

| Pathway | Route (simplified) |
| --- | --- |
| **See** | Retina, optic nerve, optic chiasm (nasal fibres cross), optic tract, lateral geniculate nucleus (thalamus), optic radiation, primary visual cortex (V1), then the dorsal "where" stream to parietal and the ventral "what" stream to temporal |
| **Move** | Premotor and supplementary motor area, primary motor cortex, corticospinal tract through the internal capsule, cerebral peduncle, pons, medullary pyramids (about 90% cross), lateral corticospinal tract, spinal motor neuron. Side loops: basal ganglia and cerebellum |
| **Feel touch** | Skin receptor, dorsal column, gracile and cuneate nuclei, cross in the medulla, medial lemniscus, VPL thalamus, primary somatosensory cortex |
| **Hear** | Cochlea, cochlear nerve, cochlear nuclei, superior olive (both sides), lateral lemniscus, inferior colliculus, medial geniculate nucleus, primary auditory cortex (Heschl's gyrus) |
| **Speak** | Wernicke's area (comprehension), arcuate fasciculus, Broca's area (planning), motor cortex face area, cranial nerves to the mouth |
| **Remember** | Cortex, entorhinal cortex, dentate gyrus, CA3, CA1, subiculum, back to cortex; fornix to mammillary bodies, thalamus, cingulate (Papez circuit) |
| **Fear** | Two routes from the same sound or sight: the fast "low road" thalamus to amygdala (about 12 ms in rats) and the slower "high road" thalamus to cortex to amygdala; then amygdala to hypothalamus and brainstem (heart rate, freezing) |
| **Reward** | Ventral tegmental area dopamine neurons to nucleus accumbens and prefrontal cortex (mesolimbic and mesocortical pathways); substantia nigra to striatum (nigrostriatal) shown for contrast |
| **Reflex** | Knee-jerk: muscle spindle, sensory neuron, one synapse in the spinal cord, motor neuron, muscle. Shown to prove that not everything goes through the brain |

### 4.2 Playback

- Play, pause, step (next stage), speed (0.1x, 0.25x, 1x real time) and a scrubber.
- Real time is honest: at 1x the "see" pathway reaches V1 in about 50 to 70 ms, which is too fast to see, so the default is 0.1x with a visible "slowed down 10x" badge. A timeline under the scrubber shows the real milliseconds.
- Each stage highlights its structure (glow pulse) and its tract (signal packets travel along streamlines at a speed proportional to the real conduction velocity).
- The study card shows the current stage's name, what it does and the elapsed real time.

### 4.3 Visuals

- The brain switches to "x-ray" glass (cortex 10% opacity) so tracts are visible.
- Only the tracts in the current pathway are drawn at full strength; the full connectome is shown at 4% as context.
- Crossing points (optic chiasm, pyramidal decussation, medial lemniscus) get a small callout "crosses here", because "the left brain controls the right body" is the most important fact in this mode.

### 4.4 Side and target controls

- For See: which visual field is stimulated (left, right, both). Watching the left field land in the right V1 is the point.
- For Move and Feel: which hand (left, right).
- For Fear: toggle "low road only" and "high road only".

### 4.5 Acceptance

- Every pathway runs start to finish at all speeds with no stutter at 60 fps on the target laptop.
- Packet travel time per segment equals segment length divided by the configured velocity times the speed factor (unit tested).
- Changing side (left / right) mirrors the route correctly through every crossing.

## 5. Mode: Neuron

**Goal:** understand how one neuron fires and how it talks to the next one.

### 5.1 Scenes (segmented control)

| Scene | Content |
| --- | --- |
| **Neuron** | A single pyramidal neuron: dendritic tree with spines, soma, axon hillock, myelinated axon with nodes of Ranvier, axon terminals. A live voltage trace (oscilloscope) in a panel. |
| **Membrane** | Close-up of a patch of membrane at a node: voltage-gated Na+ and K+ channels open and close with the simulated gates; ions (dots) flow through. The Na+/K+ pump runs in the background (3 Na+ out, 2 K+ in per cycle). |
| **Synapse** | A chemical synapse: vesicles dock, Ca2+ enters, vesicles fuse, neurotransmitter crosses the cleft, binds receptors, the postsynaptic potential rises. Transmitter selector: glutamate (excitatory), GABA (inhibitory), dopamine (modulatory). |

### 5.2 Controls

- Stimulus current (0 to 30 µA/cm²) and duration.
- "Fire once" button and "Continuous" toggle.
- Myelin on or off (watch conduction slow from tens of m/s to about 1 m/s).
- Temperature (6.3 to 37 C, scales channel kinetics by Q10 = 3).
- Drug and toxin presets: tetrodotoxin (blocks Na+ channels: no spike), lidocaine (partial Na+ block), tetraethylammonium (blocks K+: broadened spike), SSRI (in Synapse scene: slower serotonin reuptake).
- In Synapse: transmitter, release probability.

### 5.3 Displays

- Oscilloscope: membrane voltage (mV) over time, with threshold (about -55 mV) and rest (about -70 mV) lines, plus optional gate variables m, h, n.
- Phase labels appear on the trace: depolarisation, peak, repolarisation, hyperpolarisation (undershoot), refractory period.
- Spike count and firing rate when continuous.

### 5.4 Acceptance

- Hodgkin-Huxley output matches reference values: resting potential about -65 mV in the original convention (shown shifted to about -70 mV), peak about +40 mV, threshold behaviour (sub-threshold stimulus gives no spike).
- TTX preset abolishes spikes for any stimulus.
- With myelin off, the visual spike speed along the axon is visibly slower and the readout shows the right value.

## 6. Mode: Disorders

**Goal:** connect a real condition to the anatomy and pathways it damages, and feel its effect.

### 6.1 Presets (rail)

| Preset | What happens in 3D | What the POV panel shows |
| --- | --- | --- |
| **Stroke** | A vessel territory (choice: left MCA, right MCA, PCA, ACA) turns dark; a "time since onset" slider grows the core and shrinks the penumbra; counter of neurons lost (about 1.9 million per minute) | Depending on territory: right-sided weakness and aphasia (left MCA), left neglect (right MCA), homonymous hemianopia (PCA), leg weakness (ACA) |
| **Parkinson's** | Substantia nigra pars compacta fades as dopamine neurons are lost (slider: 0 to 90% loss); nigrostriatal pathway dims | A hand-tracing task: tremor and slowness appear past about 60 to 80% loss; a "levodopa" toggle partially restores |
| **Alzheimer's** | Staged spread (Braak stages I to VI): entorhinal cortex, then hippocampus, then association cortex; cortex thins and ventricles enlarge | A memory task: recall a short list; the forgetting curve worsens with stage |
| **Epilepsy** | A focus (default: left temporal lobe) starts rhythmic firing that spreads to neighbours; optional generalisation across the corpus callosum | An EEG strip: normal background, then spike-and-wave discharges |
| **Multiple sclerosis** | Plaques of demyelination appear on chosen tracts (optic nerve, corticospinal tract) | Signal packets slow and drop out on that tract; vision blurs (optic neuritis) or a limb weakens |
| **Concussion** (stretch) | The brain moves inside the skull on impact; frontal and temporal poles highlighted | Short-term confusion, headache description |

### 6.2 Lesion tool

- "Place lesion" lets the user click anywhere on the brain to drop a spherical lesion (radius 3 to 20 mm).
- The engine finds which structures and tracts intersect it, and the POV panel and a symptom list update. This is the core teaching loop: *lesion location predicts symptoms*.
- Example: a lesion in the left internal capsule gives right-sided weakness of face, arm and leg, because the corticospinal tract is packed tightly there.

### 6.3 Safety and tone

- A one-line note: "Educational simulation. Not medical advice. If you think someone is having a stroke, call emergency services." With the FAST signs (Face, Arms, Speech, Time) in the stroke card.
- Neutral, respectful language. No shock imagery.

### 6.4 Acceptance

- Every preset changes the 3D view, the symptom list and the POV panel consistently.
- The lesion tool returns correct structure hits on a test set of 20 coordinates (see [Testing](12-testing-qa.md)).

## 7. Mode: Activity (stretch, milestone 6)

- **Tasks:** "read a word", "move your right hand", "listen to music", "solve a sum", "remember yesterday". Regions light up based on a curated mapping from meta-analysis (Neurosynth-style terms), shown as warm glows on the cortex.
- **Sleep:** stages wake, N1, N2 (spindles, K-complexes), N3 (slow waves), REM. An EEG strip shows the rhythm; the thalamus and cortex pulse at the matching frequency.
- **Brain waves:** delta (0.5 to 4 Hz), theta (4 to 8), alpha (8 to 13), beta (13 to 30), gamma (30+).
- Clear caveat on the card: "fMRI shows blood flow changes linked to activity; real activity is spread across networks."

## 8. "Through their brain" POV panel

A 2D canvas, 320 x 220 px on desktop, opened from the rail. It is shared by Pathways and Disorders.

| Scene | Driven by | Rendering |
| --- | --- | --- |
| Visual field | Lesions on the visual pathway | A photo-like scene with the field cut blacked out with soft edges: optic nerve gives one-eye loss; chiasm gives bitemporal hemianopia; optic tract, radiation or V1 give homonymous hemianopia; Meyer's loop gives "pie in the sky" |
| Motor | Lesions on the motor pathway, Parkinson's | A hand trying to trace a spiral: weakness reduces reach, Parkinson's adds tremor (4 to 6 Hz) and slowness, cerebellar lesions add overshoot (ataxia) |
| Speech | Broca, Wernicke, arcuate lesions | A short sentence rendered as the patient would say it: halting and telegraphic (Broca), fluent but meaningless (Wernicke), repetition errors (conduction aphasia) |
| Memory | Hippocampus, Alzheimer's stage | A list of words; recall after a delay drops with damage |
| Neglect | Right parietal lesions | A drawing of a clock with the left half missing |
| EEG | Epilepsy, sleep | Eight channels of scrolling waveform |

## 9. Deep links

The URL hash serialises the whole user-visible state, for example:

```
#m=pathways&p=see&side=left&speed=0.1&t=0.42&cam=preset:lateral-r
#m=disorders&d=stroke&terr=lmca&time=180
#m=anatomy&v=slice&plane=coronal&pos=0.38&sel=hippocampus_l
```

Opening a link restores the state with a short camera glide. See [Architecture](06-architecture.md#url-state).

## 10. Content per structure (data contract)

Every structure has one entry (see [Architecture](06-architecture.md#data-formats)):

- `id`, `name`, `aliases`, `region`, `system` (for example limbic)
- `tag`, `body` (40 to 80 words), `metric` (label and value with source id)
- `connects` (structure ids), `pathways` (pathway ids)
- `examTrap` (optional), `funFact` (optional)
- `side` (left, right, midline)
