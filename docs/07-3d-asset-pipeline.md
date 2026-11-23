# 07. 3D asset pipeline

Where every 3D asset comes from, how it is processed, how it is named, how big it may be, and what licence it carries.

## 1. Asset list

| Asset | Content | Source | Runtime budget (compressed) |
| --- | --- | --- | --- |
| `brain.glb` | Cortex (per hemisphere, split by lobe), deep structures, cerebellum, brainstem, ventricles, cranial nerve stubs, eye stubs for the visual pathway | BodyParts3D 4.0 (primary), cross-checked with Z-Anatomy | 2.5 to 3.5 MB |
| `fibres.bin` + `fibres.json` | Streamlines for about 20 tracts | HCP1065 tractography atlas | 1.5 to 3 MB |
| `tissue-volume.ktx2` | 128 cubed label volume for slice caps and lesion hits | Derived from the meshes (voxelised), optionally from an MNI atlas | 0.5 to 2 MB |
| `neuron.glb` | Pyramidal neuron, membrane patch, synapse kit | Hand-modelled in Blender; optionally a NeuroMorpho.org reconstruction for the dendrite tree | under 1.5 MB |
| `textures/*.ktx2` | Tissue micro-normal, vessel detail, contact shadow | Authored | under 0.8 MB |

**First-load budget: under 4 MB** (app code plus `brain.glb`). Everything else loads in the background.

## 2. Sources considered

| Source | What it offers | Licence | Verdict |
| --- | --- | --- | --- |
| **BodyParts3D 4.0** (DBCLS, Japan) | Whole-body anatomical meshes from a real male subject, with FMA (Foundational Model of Anatomy) ids per part. Brain parts include gyri, deep nuclei, ventricles. OBJ download (`isa_BP3D_4.0_obj_99.zip`) | **CC BY** per the official archive page (older releases were CC BY-SA 2.1 JP) | **Primary geometry.** Permissive, labelled by FMA id, good detail |
| **Z-Anatomy** | Blender atlas built on BodyParts3D plus additions, very well organised | CC BY-SA 4.0 (some content NC-SA from third parties) | Reference and cross-check only, or use the BY-SA parts with share-alike on that asset. Avoid any NC-SA parts |
| **HCP1065 tractography atlas** (Yeh et al. 2022) | Population-averaged streamlines of about 80 named tracts, from 1,065 Human Connectome Project subjects, TRK format, ICBM 2009a (MNI) space | CC BY-SA 4.0, with HCP data use acknowledgement | **Primary fibres.** `fibres.bin` is a derivative and ships under CC BY-SA 4.0 with attribution |
| fsaverage (FreeSurfer) | Smooth cortical surface, inflated and pial | FreeSurfer licence (not plain open source) | Not used in v1; licence review needed |
| Brainder.org | Brain meshes for printing and art | Check per file | Not used |
| Sketchfab models | Many beautiful brains | Mostly non-commercial or unclear | Not used; licence risk |
| Allen Human Brain Atlas | Labels, gene expression | Allen Institute terms of use | Optional later for the Activity mode, review terms |
| NeuroMorpho.org | Real neuron reconstructions (SWC) | Per-reconstruction, mostly open with citation | Optional for the neuron dendrite tree |

## 3. Coordinate system

- **Runtime space:** metres, right-handed, Y up, origin at the anterior commissure (AC), +X to the subject's left (matches three.js lateral view conventions after a flip we define once), +Z anterior. One constant matrix `MNI_TO_WORLD` in `src/render/space.ts` and in the pipeline scripts.
- MNI (RAS, mm) to runtime: `x_w = -x_mni * 0.001`, `y_w = z_mni * 0.001`, `z_w = y_mni * 0.001`. Whatever the final convention, it is defined in exactly one place and covered by a test that checks a known landmark (for example the left V1 centroid lands on the left posterior side).
- BodyParts3D meshes are in their own body coordinate frame (mm). They are registered to MNI with a similarity transform (scale, rotation, translation) fitted on landmarks: AC, posterior commissure, frontal pole, occipital pole, vertex, temporal poles. A small non-linear warp is allowed if the fibres visibly miss the deep structures (see step 6 below).

## 4. Brain mesh pipeline (Blender 4.x, scripted)

All steps are Python scripts in `tools/blender/` that run headless (`blender -b -P script.py -- args`), so the pipeline is reproducible. Raw downloads live outside the repo (`tools/.cache/`, gitignored).

1. **Fetch:** download the BodyParts3D 4.0 OBJ archive, verify checksum, unzip into an empty cache folder.
2. **Select:** a mapping file `tools/blender/fma_map.csv` lists `fma_id, our_id, system, side`. Only listed parts are imported (about 120 FMA parts merge into about 60 runtime structures).
3. **Merge:** gyri merge into lobe meshes per hemisphere (keeping a vertex attribute `gyrus_id` so the Lobes view can tint and the cards can name gyri on hover).
4. **Clean:** weld vertices (0.01 mm), remove non-manifold edges, fill holes, recalculate normals outward, make every structure watertight (required for stencil caps and voxelisation).
5. **Remesh and decimate:**
   - Cortex: voxel remesh at 0.6 mm, then Decimate (collapse) to the triangle budget. Keep silhouette and sulcal depth.
   - Deep structures: decimate to budget, smooth shading.
   - Budget table below.
6. **Register:** apply the landmark fit to MNI, then the runtime transform. Overlay the HCP1065 tracts as curves in Blender and check that the corticospinal tract passes through the internal capsule between thalamus and lentiform nucleus, the optic radiation reaches the calcarine sulcus, and the fornix arcs over the thalamus. Adjust with a lattice if needed.
7. **Bake attributes:**
   - `curv` (curvature, 0 to 1) per vertex from mean curvature, smoothed. Drives sulcal darkening.
   - `ao` (ambient occlusion, 0 to 1) per vertex, baked with Cycles at low samples. Adds depth even with real-time AO off.
   - `gyrus_id` for cortex.
   - Optionally a second UV set for the vessel detail texture (triplanar mapping in the shader avoids needing UVs; preferred).
8. **Name:** apply the naming convention below.
9. **Export:** glTF 2.0 binary, Y up, no materials (materials are code), no textures, include custom attributes (`_CURV`, `_AO`, `_GYRUS`).
10. **Optimise:** `gltf-transform` CLI:
    ```
    gltf-transform weld in.glb a.glb
    gltf-transform meshopt a.glb b.glb --level medium
    gltf-transform prune b.glb brain.glb
    ```
    Quantise positions (14 bit), normals (10 bit), custom attributes (8 bit).
11. **Validate:** `gltf-validator` must report zero errors. A script checks that every `mesh` referenced in `content/structures.json` exists in the GLB and vice versa.

### Triangle budgets

| Group | Triangles (High) | Triangles (Low, generated LOD) |
| --- | --- | --- |
| Cortex (both hemispheres) | 360,000 | 120,000 |
| Cerebellum | 80,000 | 25,000 |
| Brainstem and spinal stub | 25,000 | 10,000 |
| Deep structures (all) | 60,000 | 25,000 |
| Ventricles | 20,000 | 8,000 |
| Nerves and stubs | 10,000 | 5,000 |
| **Total** | **about 555,000** | **about 193,000** |

Low LODs are separate meshes in the same GLB (suffix `__lod1`) or a second file `brain-low.glb`; the loader picks by quality tier.

<a id="naming"></a>

## 5. Naming convention

`<group>_<system>_<structure>[_<side>][__lod<n>]`

| Example | Meaning |
| --- | --- |
| `cortex_frontal_l` | Left frontal lobe |
| `cortex_temporal_r` | Right temporal lobe |
| `deep_limbic_hippocampus_l` | Left hippocampus |
| `deep_bg_putamen_r` | Right putamen (bg = basal ganglia) |
| `deep_dien_thalamus_l` | Left thalamus |
| `hind_cerebellum` | Cerebellum |
| `hind_stem_pons` | Pons |
| `csf_ventricle_lateral_l` | Left lateral ventricle |
| `nerve_optic_l` | Left optic nerve |
| `stub_eye_l` | Eye stub for the visual pathway start |

The loader routes materials by prefix (`cortex_` to tissue, `deep_` to deep tissue with the system colour, `csf_` to fluid, `nerve_` to nerve) exactly as the eye site routes by name, and registers each mesh into the structure registry by its full name.

<a id="fibres"></a>

## 6. Fibre pipeline

Scripts in `tools/fibres/` (Python 3.11, `nibabel`, `numpy`, `scipy`, run in a virtualenv inside `tools/`).

1. **Fetch** the HCP1065 TRK atlas files for the chosen tracts from brain.labsolver.org (one file per tract, left and right separate where lateralised).
2. **Load** with `nibabel.streamlines.load`, convert to MNI mm with the file's affine.
3. **Select fibres:** tracts have thousands of streamlines. Keep 60 to 200 per tract:
   - Cluster with QuickBundles-style distance (mean direct-flip distance, threshold 6 mm), keep cluster centroids weighted by cluster size, so the bundle shape is preserved with few lines.
   - Drop streamlines shorter than 60% of the median length.
4. **Orient** every streamline in the signal direction of its pathway (for example corticospinal: cortex to spinal cord). A per-tract `startRegion` decides which end comes first.
5. **Smooth and resample:** Catmull-Rom smoothing, resample by arc length at 1.5 mm spacing (0.75 mm for short tracts under 40 mm).
6. **Transform** to runtime space with `MNI_TO_WORLD`.
7. **Hand-authored tracts:** pathways that the atlas does not cover at our resolution (optic nerve to chiasm crossing details, medial lemniscus, retina stub, spinal segments, the reflex arc) are drawn as Blender curves, exported as JSON polylines, and merged in the same format.
8. **Pack** into `fibres.bin` (uint16 quantised positions, float16 arc length) and `fibres.json` (index, lengths, colours, licence string).
9. **Validate:** a script renders a top, side and front PNG of all tracts over the brain silhouette for review; checks that every tract id in `pathways.json` exists.

### Tracts to extract (v1)

Corticospinal (L, R), optic radiation (L, R), arcuate fasciculus (L, R), corpus callosum (forceps major, forceps minor, body), fornix, cingulum (L, R), superior longitudinal fasciculus (L, R), inferior longitudinal fasciculus (L, R), inferior fronto-occipital fasciculus (L, R), uncinate fasciculus (L, R), medial forebrain bundle where available, acoustic radiation (L, R), cerebellar peduncles (superior, middle, inferior), optic tract (L, R).

## 7. Tissue volume

Scripts in `tools/volume/`:

1. Voxelise each watertight structure mesh into a 128 cubed grid covering the brain bounding box (about 1.3 mm voxels), with priority: deep structures over white matter over grey matter over CSF.
2. White matter is defined as "inside the cortex mesh but more than the local cortical thickness (2.5 mm default) from the pial surface and not inside a deep structure".
3. Store labels as uint8, export as KTX2 (R8, no supercompression or Zstd) or a raw `.bin.gz` if KTX2 3D textures prove awkward; loaded into a `Data3DTexture` with nearest filtering (plus a smoothed copy for soft boundaries).
4. The label table (`volume-labels.json`) maps label to structure id and cap colour.

## 8. Neuron assets

- **Pyramidal neuron:** modelled in Blender with Geometry Nodes: soma, apical and basal dendrites (L-system or a NeuroMorpho SWC converted to tubes), spines as instances, axon with 8 to 12 myelin segments and visible nodes. About 80,000 triangles. Compartment ids baked as a vertex attribute so the voltage of each compartment colours the mesh.
- **Membrane patch:** lipid bilayer tile (instanced heads and tails, or a displaced plane with a normal map), channel meshes for Na+, K+, the Na+/K+ pump. Channel open states as morph targets.
- **Synapse:** presynaptic bouton, vesicles (instanced), active zone, cleft, postsynaptic density, receptors. Vesicle fusion as a morph target plus particle burst.

## 9. Texture pipeline

- Author in 16-bit PNG, convert with `toktx` (KTX-Software) to UASTC for normal maps and ETC1S for colour, mipmaps on.
- Max 1024 px; most 512 px.

<a id="licences"></a>

## 10. Licences

| Asset | Upstream | Licence of our derivative | Attribution required |
| --- | --- | --- | --- |
| `brain.glb` | BodyParts3D 4.0, DBCLS | CC BY 4.0 compatible (we attribute DBCLS) | "BodyParts3D, (c) The Database Center for Life Science, licensed under CC BY" |
| `fibres.bin` | HCP1065 atlas, Yeh 2022, HCP data | **CC BY-SA 4.0** (share-alike applies to this file) | Cite Yeh et al. 2022 and include the HCP acknowledgement: data provided by the Human Connectome Project, WU-Minn Consortium (Principal Investigators: David Van Essen and Kamil Ugurbil; 1U54MH091657) |
| `tissue-volume` | Derived from `brain.glb` | Same as `brain.glb` | As above |
| `neuron.glb` | Our own (or NeuroMorpho with citation) | Our choice (CC BY 4.0) | As applicable |
| Fonts | Google Fonts (OFL), JetBrains Mono (OFL) | OFL | Licence files shipped |
| Icons | Lucide | ISC | Licence file shipped |
| Code | Ours | MIT (proposed) | |

Rules:

1. A `CREDITS.md` at the repo root and an in-app "Credits" panel list every row above.
2. Share-alike assets stay as separate files so share-alike does not spread to the code. The code is a separate work that loads them.
3. Before shipping, re-check the BodyParts3D licence page and the HCP1065 page and record the date checked in [Risks and decisions](14-risks-decisions.md).
4. Never mix in NC (non-commercial) data, so the project stays free to fork and use anywhere.
