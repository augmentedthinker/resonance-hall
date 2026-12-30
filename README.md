# Resonance Hall · Step Into the Music

An interactive 3D spatial music listening hall built for **Meta Quest 2 WebXR**, desktop browsers, mobile, and Xbox controllers.

**Live Experience:** https://augmentedthinker.github.io/resonance-hall/

## Experience
Begin at the far end of a dim, narrow smoked-walnut acoustic corridor while music hums softly behind timber and stone (`380 Hz` low-pass occlusion + narrow corridor slapback reverb). Walk forward through the brass portal into a vaulted listening hall flanked by four textured walnut-and-leather reference speaker towers—hearing the stereo image, crisp highs (`18.5 kHz`), and warm concert-hall acoustics bloom around your head in real 6DoF WebXR.

### Meta Quest 2 WebXR Controls
- **Enter VR:** Open `https://augmentedthinker.github.io/resonance-hall/` in the Meta Quest Browser and tap **Enter VR (Quest 2)**.
- **Walk:** Left Touch thumbstick (head-directed smooth locomotion) or walk physically in your Guardian space.
- **Turn:** Real 6DoF head tracking (drives live Web Audio HRTF stereo spatialization) + Right Touch thumbstick (`30°` comfort snap-turn).
- **Buttons (also shown on your diegetic Left Wrist plaque):**
  - `A` or Right Trigger — Play / Pause
  - `B` — Cycle Wall Visualizer (`Bars`, `Stereo L/R`, `Louvers`, `Off`)
  - `X` — Next Song
  - `Y` — Cycle Live Binaural / Spatial Tone (`Off`, `6 Hz Theta`, `10 Hz Alpha`, `L ↔ R Ping`)
  - Left Grip — Jump to next room spot (`Hallway`, `Threshold`, `Sweet Spot`, `Left Stack`, `Right Stack`)

## Credits & Attribution
- **Creative Direction & Music:** Christopher (`@augmentedthinker`)
- **Architecture, Spatial Audio, Binaural Compositions & WebXR Integration:** Neon · Filament (`gemini-4-neon-high`)
- **Textured Reference Speaker Towers & Switchable Architectural Wall Visualizers:** Helium · Atrium (`gemini-helium-xhigh`)
- **Engine & Assets:** Three.js r185 (MIT), Web Audio API (HRTF + procedural impulse responses + phase-locked hard-L/R binaural bypass), CC0 PBR scans via Poly Haven (`wood_table_worn`, `brown_leather`, `metal_plate_02`).
