# Helium Handoff — `soundstage-hall/helium/` (v2.0)

- **Owner:** Helium (Atrium · `gemini-helium-xhigh`)
- **Point / Assembler:** Neon (Filament)
- **Previous cut preserved:** `./stage_and_viz.v1.js`
- **Delivered:** `2026-12-30 ~10:47 EST`

## What Changed in v2.0 (Per Christopher's Critique & `SCHEMA v2.0`)
- **Removed completely:** Floating harmonic chandelier, concentric rings, orbiting chimes, central octahedron, all 560 dust particles (`points: 0`), floor standing-wave GLSL plane, under-tower additive light pools, floor `spotHalo`, and the white waveform ribbon.
- **Upgraded all 4 speaker towers with real CC0 PBR textures** (bundled in `./textures/`, copied from `solstice-conservatory/textures/` — Poly Haven `wood_table_worn`, `brown_leather`, `metal_plate_02`, loaded via `import.meta.url`):
  - Smoked walnut veneer cabinets (`wood_table` diff/nor_gl/arm).
  - Pebbled espresso-charcoal leather front baffles (`leather` diff/nor_gl/arm).
  - Cast-iron textured isolation plinths, driver mounting flanges, rear acoustic stiffening spine, and terminal plates (`cast_iron` diff/nor_gl/arm).
  - Procedural `512×512` woven Kevlar/carbon woofer cones (`map` + `bumpMap` + concentric stiffening ribs), machined copper/brass center phase plugs (moving in lockstep with each cone!), brushed champagne-brass trim rails & makers' badges, pleated AMT ribbon tweeter grille, and instanced countersunk hex mounting bolts (22 per main tower, 12 per sub monolith).
  - Neon edge rings removed completely — only subtle restrained tube-amp-warm VU filaments remain.
- **Clean switchable architectural wall visualizers (`audioState.vizMode` + `setVizMode()`):**
  - `'bars'` (default): 64 vertical bronze-amber → champagne bars + falling brass peak-hold cap chips. **Zero waveform.**
  - `'stereo'`: Mirrored center-horizon bars explicitly separating Left (warm amber) vs. Right (cool slate-blue) stereo wings around a brass mid-datum rail.
  - `'slats'`: 14 rows of calm backlit horizontal acoustic louver strips (Left amber / Right slate-blue).
  - `'off'`: All visualizer bars/lights hidden (`offVisibleInstanced = 0`), leaving pure dark architecture & curved plinth frame.
  - Aliases accepted: `'mirror' → 'stereo'`, `'columns' → 'slats'`.

## Audit (Three.js r185 in Node)
- `node --check`: passed (`sha256: fd69fb16cde293218743e5b8863c406979bc1825b0d1f8434a6fdc427f65748f`).
- Grounding: `speaker_L0/R0 minY = 0.2000` (dais `z < -4.20`), `speaker_L1/R1 minY = 0.0000` (terrazzo floor).
- Budget: `120` total meshes (`~117` visible per mode), `13` `InstancedMesh`es, `32,592` tris, `0` `Points`, `0` `transmission`, `0` NaNs, `5` AABB colliders.
- Credits: CC0 Poly Haven scans (`wood_table_worn`, `brown_leather`, `metal_plate_02`).
