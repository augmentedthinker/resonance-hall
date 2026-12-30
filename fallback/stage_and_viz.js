// fallback/stage_and_viz.js — Neon's clean standalone fallback speaker stacks & 3D visualizer
// Used ONLY if helium/READY.json has not landed by cutoff. Never overwrites helium/.

export function createStageAndVisualizer(THREE, scene, config) {
  const group = new THREE.Group();
  group.name = 'FallbackStageAndVisualizer';
  const colliders = [];

  const matCabinet = new THREE.MeshStandardMaterial({ color: 0x181412, roughness: 0.42, metalness: 0.22 });
  const matBaffle = new THREE.MeshStandardMaterial({ color: 0x0e0f13, roughness: 0.52, metalness: 0.35 });
  const matBrass = new THREE.MeshStandardMaterial({ color: 0xd8b26e, roughness: 0.26, metalness: 0.86 });
  const matCone = new THREE.MeshStandardMaterial({ color: 0x262830, roughness: 0.45, metalness: 0.45 });

  const speakerInstances = [];

  function buildSpeakerTower(spec, side) {
    const isOuter = Math.abs(spec.x) > 7.4;
    const h = isOuter ? 4.9 : 3.9;
    const w = isOuter ? 1.55 : 1.28;
    const d = isOuter ? 1.45 : 1.18;
    const tower = new THREE.Group();
    tower.position.set(spec.x, spec.y + 0.20, spec.z);
    tower.rotation.y = spec.yaw;

    // Plinth + cabinet
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.24, d + 0.24), matBrass);
    plinth.position.y = 0.12;
    tower.add(plinth);

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matCabinet);
    body.position.y = 0.24 + h / 2;
    tower.add(body);

    const baffle = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, h * 0.94, 0.08), matBaffle);
    baffle.position.set(0, 0.24 + h / 2, d / 2 + 0.03);
    tower.add(baffle);

    const accentColor = side === 'left' ? 0xff7b3a : 0x58b4ff;
    const matTrim = new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: 1.1,
      roughness: 0.2,
    });
    for (const sx of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, h * 0.92, 0.06), matTrim);
      strip.position.set(sx * (w * 0.44), 0.24 + h / 2, d / 2 + 0.05);
      tower.add(strip);
    }

    // Drivers (2 large woofers + 1 mid + 1 glowing ribbon tweeter)
    const drivers = [];
    const driverSpecs = isOuter
      ? [
          { y: 1.15, r: 0.46, band: 'bass' },
          { y: 2.35, r: 0.46, band: 'bass' },
          { y: 3.45, r: 0.30, band: 'mid' },
          { y: 4.30, r: 0.18, band: 'treble' },
        ]
      : [
          { y: 1.05, r: 0.38, band: 'bass' },
          { y: 2.10, r: 0.34, band: 'mid' },
          { y: 3.05, r: 0.22, band: 'mid' },
          { y: 3.62, r: 0.15, band: 'treble' },
        ];

    for (const ds of driverSpecs) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(ds.r, 0.032, 12, 32), matBrass);
      ring.position.set(0, ds.y, d / 2 + 0.08);
      tower.add(ring);

      const cone = new THREE.Mesh(new THREE.CylinderGeometry(ds.r * 0.88, ds.r * 0.32, 0.18, 24), matCone);
      cone.rotation.x = Math.PI / 2;
      cone.position.set(0, ds.y, d / 2 + 0.02);
      tower.add(cone);

      const cap = new THREE.Mesh(new THREE.SphereGeometry(ds.r * 0.28, 16, 12), matTrim);
      cap.scale.set(1, 1, 0.45);
      cap.position.set(0, ds.y, d / 2 + 0.08);
      tower.add(cap);

      drivers.push({ cone, cap, baseZ: d / 2 + 0.02, capBaseZ: d / 2 + 0.08, band: ds.band });
    }

    group.add(tower);
    speakerInstances.push({ side, matTrim, drivers });
    colliders.push({
      minX: spec.x - w * 0.65,
      maxX: spec.x + w * 0.65,
      minZ: spec.z - d * 0.65,
      maxZ: spec.z + d * 0.65,
    });
  }

  for (const s of config.leftSpeakers) buildSpeakerTower(s, 'left');
  for (const s of config.rightSpeakers) buildSpeakerTower(s, 'right');

  // Suspended Harmonic Chandelier (64 instanced vertical frequency rods in concentric golden halo)
  const barCount = 64;
  const barGeo = new THREE.CylinderGeometry(0.038, 0.038, 1.0, 8);
  const barMat = new THREE.MeshStandardMaterial({
    color: 0xffe2ba,
    emissive: 0xff8b4a,
    emissiveIntensity: 1.4,
    roughness: 0.2,
    metalness: 0.4,
  });
  const bars = new THREE.InstancedMesh(barGeo, barMat, barCount);
  const color = new THREE.Color();
  for (let i = 0; i < barCount; i++) {
    const t = i / (barCount - 1);
    color.setHSL(0.06 + t * 0.50, 0.85, 0.62);
    bars.setColorAt(i, color);
  }
  bars.instanceColor.needsUpdate = true;
  group.add(bars);

  // Sculptural acoustic rings radiating from stage center
  const floorRings = [];
  for (let i = 0; i < 4; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xff8a4c : 0x62b8ff,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.8 + i * 1.4, 1.88 + i * 1.4, 64), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.025, -4.2);
    group.add(ring);
    floorRings.push({ ring, mat, baseScale: 1 + i * 0.12 });
  }

  scene.add(group);
  const dummy = new THREE.Object3D();

  function update(dt, elapsed, audioState) {
    const intensity = audioState.vizIntensity ?? 1.0;
    const lLvl = audioState.leftLevel || 0;
    const rLvl = audioState.rightLevel || 0;
    const lBass = audioState.leftBass || 0;
    const rBass = audioState.rightBass || 0;
    const treble = audioState.treble || 0;
    const beat = audioState.beatPulse || 0;

    for (const sp of speakerInstances) {
      const sideLvl = sp.side === 'left' ? lLvl : rLvl;
      const sideBass = sp.side === 'left' ? lBass : rBass;
      sp.matTrim.emissiveIntensity = 0.75 + (sideLvl * 2.8 + beat * 1.2) * intensity;
      for (const drv of sp.drivers) {
        const push = (drv.band === 'bass' ? sideBass * 0.14 : drv.band === 'mid' ? sideLvl * 0.07 : treble * 0.04) * intensity;
        drv.cone.position.z = drv.baseZ + push;
        drv.cap.position.z = drv.capBaseZ + push;
      }
    }

    const bins = audioState.bins;
    const cx = config.stageCenter.x;
    const cz = config.stageCenter.z + 1.4;
    for (let i = 0; i < barCount; i++) {
      const angle = (i / barCount) * Math.PI * 2 + elapsed * 0.16;
      const v = bins ? bins[i] : 0.1;
      const radius = 3.2 + Math.sin(angle * 3 + elapsed * 0.6) * 0.25 + beat * 0.35 * intensity;
      const h = 0.45 + v * 4.2 * intensity;
      dummy.position.set(cx + Math.cos(angle) * radius, 5.4 + Math.sin(elapsed * 1.2 + i * 0.2) * 0.18, cz + Math.sin(angle) * radius);
      dummy.rotation.set(0, -angle, 0);
      dummy.scale.set(1, h, 1);
      dummy.updateMatrix();
      bars.setMatrixAt(i, dummy.matrix);
    }
    bars.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < floorRings.length; i++) {
      const fr = floorRings[i];
      const pulse = 1 + ((audioState.bass || 0) * 0.22 + beat * 0.16) * intensity;
      fr.ring.scale.setScalar(pulse + Math.sin(elapsed * 1.8 - i * 0.9) * 0.04);
      fr.mat.opacity = (0.12 + (audioState.energy || 0) * 0.42 + beat * 0.22) * intensity;
    }
  }

  return { group, colliders, update };
}
