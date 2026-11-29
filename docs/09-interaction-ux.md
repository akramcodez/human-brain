# 09. Interaction and UX

## 1. First visit flow

1. **0 s:** paper background, title, mode switcher skeleton, a thin progress ring.
2. **Under 2.5 s:** the reveal: the brain fades up and settles; the idle turntable starts.
3. **After 1.5 s idle:** a single hint bubble near the brain, in Patrick Hand: "Drag to turn. Click any part." It disappears on first interaction and never shows again (remembered in `localStorage`, wrapped in try/catch).
4. **After the first click on a structure:** a second hint points at the mode switcher: "Now watch it work: try Pathways."
5. No modal tutorial, no sign-up, no cookie banner (no tracking cookies are used).

## 2. Input map

### 2.1 Pointer and touch

| Gesture | Desktop | Touch |
| --- | --- | --- |
| Rotate | Left drag | One-finger drag |
| Pan | Right drag or Shift + drag | Two-finger drag |
| Zoom | Wheel or trackpad pinch | Pinch |
| Hover info | Move over a structure | Not available; first tap selects |
| Select | Click | Tap |
| Deselect | Click empty space or `Esc` | Tap empty space |
| Reset view | Double-click empty space | Double-tap empty space |
| Move slice plane | Drag the plane handle | Drag the handle (large 44 px hit area) |
| Place lesion | Click on the surface in lesion mode | Tap; a drag adjusts radius |

Zoom limits per mode. Rotation has inertia (damping 0.08). Polar angle is limited so the user cannot go under the "floor" in Anatomy.

### 2.2 Keyboard

| Key | Action |
| --- | --- |
| `1` to `5` | Switch mode |
| `L` | Toggle labels |
| `R` | Reset view |
| `T` | Toggle theme |
| `/` | Search |
| `?` | Help |
| `Space` | Play or pause (Pathways, Neuron continuous, Epilepsy) |
| `.` and `,` | Step forward or back one stage |
| Arrow keys | Orbit camera 10 degrees (when the canvas has focus) |
| `+` and `-` | Zoom |
| `Tab` | Moves through UI, then into the structure list (see accessibility) |
| `Esc` | Close the top-most panel, else deselect |

## 3. Selection model

- One selection at a time (multi-select is not needed and confuses the cards).
- Selection persists across modes when the structure is visible in the new mode; otherwise it is cleared quietly.
- In Pathways, clicking a structure on the active pathway jumps playback to that stage.
- In Disorders with the lesion tool active, clicks place lesions instead of selecting; a clear "Lesion tool" chip shows the tool is on, `Esc` leaves it.

## 4. Callouts and labels

- Only labels for the current view are shown (about 8 to 14 at a time), chosen by a priority list per view, never all 60.
- Projection: anchors are projected each frame; a label hides when its anchor is behind the visible surface (checked with a depth sample or a ray to the anchor, throttled to 10 Hz) and fades over 160 ms.
- Collision: labels are placed in two columns (left and right of the brain) and sorted by screen y, with simple vertical relaxation to keep 26 px between labels. Leader lines never cross the centre of the brain silhouette when avoidable.
- Safe zones: labels stay inside the stage and never sit under the plate marks.

## 5. Cards

- **Study card** is open by default on desktop (collapsed to a tab on mobile), updates on mode, view, pathway stage and selection with a 120 ms crossfade, and has a copy button that copies a plain-text revision note (title, key fact, common mistake) to the clipboard.
- **Inspector** opens on selection. Its "See it work" buttons switch to Pathways with that pathway loaded and the selected structure highlighted at its stage.
- **POV panel** opens automatically the first time a Disorders preset is chosen, then remembers the user's choice.
- All cards are draggable on desktop (snap back to their dock on double-click of the header) and closeable with `Esc`.

## 6. Mode transitions

`setMode(next)`:

1. Fade out mode-specific UI (160 ms).
2. Camera glides to the mode's default preset (spring) while visible parts crossfade (cortex tissue to glass, tracts in, neuron scene swap).
3. For Neuron mode: a "zoom in" transition: the camera dives toward a point in the motor cortex, a radial blur and a crossfade reveal the neuron scene at the same screen position. Reverse on exit. This keeps spatial continuity: "the neuron came from there".
4. Fade in the new UI (260 ms).
5. Total under 800 ms. Interruptible: switching again mid-transition starts from the current animated values.

<a id="mobile"></a>

## 7. Mobile

- Breakpoint 760 px.
- Top bar: title shrinks to an icon, mode switcher becomes a horizontally scrollable pill showing icons with short labels.
- Controls: a bar along the bottom, horizontally scrollable, safe-area aware (`env(safe-area-inset-bottom)`).
- Study card: bottom sheet with three snap points (peek 64 px, half, full).
- Inspector: replaces the study card sheet while a selection exists.
- POV: full-width sheet toggled from the controls bar.
- Labels: fewer (max 6), larger touch targets.
- Quality defaults to Low or Medium based on GPU tier.
- Pinch-zoom of the page is disabled only over the canvas (`touch-action: none` on the canvas), never globally.

## 8. Presenter mode (for teachers)

- `P` toggles presenter mode: UI scales up 125%, labels larger, idle turntable off, cards collapsed to titles, the cursor gets a soft highlight ring.
- Deep links from the Share button can include `&present=1`.

## 9. Empty, loading and error states

| State | What the user sees |
| --- | --- |
| Asset loading for a mode | The mode's UI appears, the 3D part shows a soft shimmer placeholder, text: "Loading fibres... 62%" |
| Worker failed | Card text: "The simulation could not start on this device." The rest still works |
| WebGL 2 missing | Fallback page: video turntable, text content, link to supported browsers |
| Offline after load | Everything already loaded keeps working (service worker caches assets, see [Deployment](13-deployment.md)) |

## 10. Copy and tone

- Short sentences, second person, present tense: "This is your hippocampus. It turns today into memories."
- Numbers in cards always with units and "about" where appropriate.
- Disorders tone: calm and factual, never alarming. Use "person with Parkinson's", not "Parkinson's patient" or "sufferer".
- No emojis, no exclamation marks in body copy.
