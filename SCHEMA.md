# SCHEMA v2.0 — Resonance Hall · Architectural Refinement & True-Stereo Binaural Edition

**Directory:** `/home/gagekappes/the-window/artifacts/soundstage-hall/`  
**Live URL:** `http://127.0.0.1:8860/artifacts/soundstage-hall/`  
**Updated:** 2026-12-30 (Iteration 2 from Christopher's direct critique)

## Christopher's Iteration 2 Direction
1. **Cut the clutter:** Remove the floating chandelier/octahedron/rings, remove floating dust-mote particles, remove floor light waves/lasers, and remove the floating white waveform line.
2. **Real tactile speakers:** Upgrade all 4 speaker towers (2 Left, 2 Right) with genuine procedural material textures—bookmatched wood grain veneer, woven acoustic grille fabric, brushed anodized metal baffles, woven Kevlar/carbon woofer cones with ribbed surrounds, subtle machined fasteners—like bespoke architectural reference monitors.
3. **Clean switchable wall visualization (`audioState.vizMode`):** Clean architectural bars on the back wall (no waveform ribbon), plus switchable modes: `'bars'` (default), `'stereo'` (explicit Left vs. Right wall columns), `'slats'` (calm backlit architectural louvers), and `'off'` (pure dark-wood listening room).
4. **True Left-vs-Right Atmospheric & Binaural Audio:** Generate local stereo-separated & binaural-beat musical showcase tracks (where Left and Right stacks play distinct harmonic/rhythmic parts and pure binaural carrier offsets converge in the Sweet Spot) + keep Christopher's Window songs & `+ Load MP3`.

## Collision-Proof Ownership
- **Helium (`helium/` ONLY):**
  - Update `helium/stage_and_viz.js` (`v2.0`) exporting `createStageAndVisualizer(THREE, scene, config) -> { group, colliders, update(dt, elapsed, audioState) }`:
    - **Removed:** Chandelier/octahedron/rings, `THREE.Points` dust motes, floor standing-wave interference shader, and the white waveform ribbon.
    - **Upgraded Speakers (4 towers):** High-craft procedural `CanvasTexture` + bump/roughness maps (walnut veneer wood grain, woven acoustic fabric, brushed aluminum, Kevlar/carbon woofer cone weave + ribbed surround, copper/brass phase plugs, subtle driver excursion on `leftBass`/`rightBass`). No glowing neon edge strips!
    - **Wall Visualizer with `audioState.vizMode` (`'bars' | 'stereo' | 'slats' | 'off'`):**
      - `'bars'` (default): Clean, architectural vertical bars mounted flush on the stage wall (warm amber-brass gradient, smooth decay, optional crisp peak caps, NO waveform).
      - `'stereo'`: Mirrored Left (warm amber) vs. Right (cool slate-blue/silver) stereo spectrum wings showing clear L-vs-R speaker activity.
      - `'slats'`: Calm minimalist backlit horizontal acoustic louver strips / studio VU wall.
      - `'off'`: All visualizer lights/bars cleanly hidden.
  - Write `helium/READY.json` LAST with `"version": "2.0"`.
- **Neon (`neon/`, `fallback/`, root `index.html`, `styles.css`, `cover.jpg`):**
  - Synthesize 2 local true-L/R atmospheric & binaural-beat showcase MP3s (`neon/audio-tracks/between-two-walls-binaural.mp3` & `neon/audio-tracks/stereo-call-and-response.mp3`) + add live optional **L/R Spatial Test & Binaural Tone** generator in `neon/audio.js` + tighten true-stereo HRTF separation.
  - Refine `neon/architecture.js`: remove ceiling oculus glow ring (clean dark timber coffered ceiling), tone down glowing neon wall stripes into warm understated architectural cove washes, keep terrazzo floor clean with subtle matte brass Sweet Spot medallion.
  - Add `Viz Mode` switcher (`Bars` / `Stereo` / `Louvers` / `Off`, hotkey `V`) in `index.html` & `neon/main.js`, passing `audioState.vizMode` every frame to `stageViz.update()`.
  - Re-verify in headless Chromium (`1280×800` & `390×844`) and refresh `cover.jpg`.

## Added `audioState` field in v2.0
```js
audioState.vizMode // 'bars' | 'stereo' | 'slats' | 'off' (default: 'bars')
```
All other `config` and `audioState` fields remain backwards-compatible with `v1.0`.
