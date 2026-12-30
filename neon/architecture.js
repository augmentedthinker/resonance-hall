// neon/architecture.js — Narrow Acoustic Corridor + Threshold Portal + Grand Soundstage Hall
// Owned by Neon (Filament). Built for locked 60 fps on Intel ADL-N Chromebook WebGL2.

function makeCanvasTexture(THREE, width, height, drawFn, repeatX = 1, repeatY = 1, srgb = true) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildProceduralTextures(THREE) {
  // 1. Dark honed terrazzo / obsidian listening floor with subtle warm mineral grain
  const floorDiff = makeCanvasTexture(THREE, 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#141519';
    ctx.fillRect(0, 0, w, h);
    // Subtle large architectural stone tile seams
    ctx.strokeStyle = 'rgba(216, 178, 110, 0.08)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      const p = (i * w) / 4;
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(w, p); ctx.stroke();
    }
    // Mineral terrazzo flecks
    let seed = 1337;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (let i = 0; i < 1600; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 0.6 + rand() * 2.2;
      const pick = rand();
      ctx.fillStyle = pick > 0.85
        ? 'rgba(216, 178, 110, 0.12)'
        : pick > 0.45
          ? 'rgba(255, 255, 255, 0.05)'
          : 'rgba(10, 10, 12, 0.28)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 8, 10, true);

  const floorRough = makeCanvasTexture(THREE, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#484848'; // smooth honed sheen
    ctx.fillRect(0, 0, w, h);
    let seed = 4242;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (let i = 0; i < 600; i++) {
      const v = 50 + Math.floor(rand() * 48);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * w, rand() * h, 6 + rand() * 14, 6 + rand() * 14);
    }
  }, 8, 10, false);

  // 2. Smoked walnut acoustic wall timber
  const woodDiff = makeCanvasTexture(THREE, 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#251a14';
    ctx.fillRect(0, 0, w, h);
    const slats = 16;
    const sw = w / slats;
    for (let i = 0; i < slats; i++) {
      const x = i * sw;
      const shade = 28 + ((i * 19) % 16);
      const grad = ctx.createLinearGradient(x, 0, x + sw, 0);
      grad.addColorStop(0.0, '#0d0907');
      grad.addColorStop(0.14, `rgb(${shade + 16}, ${shade + 4}, ${shade - 4})`);
      grad.addColorStop(0.55, `rgb(${shade + 24}, ${shade + 9}, ${shade})`);
      grad.addColorStop(0.88, `rgb(${shade + 10}, ${shade}, ${shade - 6})`);
      grad.addColorStop(1.0, '#0b0806');
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, sw, h);
    }
    // Fine vertical wood grain streaks
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let i = 0; i < 180; i++) {
      ctx.fillRect((i * 29) % w, 0, 1.5, h);
    }
  }, 4, 2, true);

  // 3. Acoustic dark charcoal plaster for upper hall vault
  const plasterDiff = makeCanvasTexture(THREE, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#181a21';
    ctx.fillRect(0, 0, w, h);
    let seed = 9001;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (let i = 0; i < 2000; i++) {
      const v = 18 + Math.floor(rand() * 20);
      ctx.fillStyle = `rgba(${v + 4},${v + 6},${v + 12},0.35)`;
      ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 5, 2 + rand() * 5);
    }
  }, 4, 3, true);

  return { floorDiff, floorRough, woodDiff, plasterDiff };
}

export function createHallArchitecture(THREE, scene) {
  const group = new THREE.Group();
  group.name = 'ResonanceHallArchitecture';
  const tex = buildProceduralTextures(THREE);

  // Shared materials
  const matFloor = new THREE.MeshStandardMaterial({
    map: tex.floorDiff,
    roughnessMap: tex.floorRough,
    roughness: 0.34,
    metalness: 0.16,
  });
  const matWood = new THREE.MeshStandardMaterial({
    map: tex.woodDiff,
    roughness: 0.62,
    metalness: 0.06,
  });
  const matPlaster = new THREE.MeshStandardMaterial({
    map: tex.plasterDiff,
    roughness: 0.85,
    metalness: 0.05,
  });
  const matObsidian = new THREE.MeshStandardMaterial({
    color: 0x111217,
    roughness: 0.38,
    metalness: 0.25,
  });
  const matBrass = new THREE.MeshStandardMaterial({
    color: 0xd8b26e,
    roughness: 0.26,
    metalness: 0.86,
  });
  const matStageWood = new THREE.MeshStandardMaterial({
    color: 0x261b15,
    roughness: 0.42,
    metalness: 0.12,
  });

  // Emissive reactive materials (animated per frame in update())
  const matCorridorGlow = new THREE.MeshStandardMaterial({
    color: 0xffa666,
    emissive: 0xff7733,
    emissiveIntensity: 1.35,
    roughness: 0.2,
    metalness: 0.1,
  });
  const matPortalGlow = new THREE.MeshStandardMaterial({
    color: 0xffcf88,
    emissive: 0xff9b4a,
    emissiveIntensity: 1.6,
    roughness: 0.18,
    metalness: 0.2,
  });
  const matLeftCove = new THREE.MeshStandardMaterial({
    color: 0xd9a870,
    emissive: 0xb87638,
    emissiveIntensity: 0.38,
    roughness: 0.35,
  });
  const matRightCove = new THREE.MeshStandardMaterial({
    color: 0xd9a870,
    emissive: 0xb87638,
    emissiveIntensity: 0.38,
    roughness: 0.35,
  });
  const matSweetRing = new THREE.MeshStandardMaterial({
    color: 0xc5a265,
    emissive: 0x3a2a14,
    emissiveIntensity: 0.14,
    roughness: 0.36,
    metalness: 0.82,
  });

  // -------------------------------------------------------------------------
  // 1. FLOORS (Continuous honed stone from hallway Z=+22.5 to rear Z=-14.0)
  // -------------------------------------------------------------------------
  const hallFloor = new THREE.Mesh(new THREE.PlaneGeometry(24, 23), matFloor);
  hallFloor.rotation.x = -Math.PI / 2;
  hallFloor.position.set(0, 0, -3.2);
  hallFloor.receiveShadow = true;
  group.add(hallFloor);

  const corridorFloor = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 15.5), matFloor);
  corridorFloor.rotation.x = -Math.PI / 2;
  corridorFloor.position.set(0, 0.002, 15.0);
  corridorFloor.receiveShadow = true;
  group.add(corridorFloor);

  // Subtle low walnut Soundstage Dais in front of the listener (front lip at z = -4.15, clear of L1/R1 sub towers)
  const dais = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.20, 7.9), matStageWood);
  dais.position.set(0, 0.10, -8.10);
  dais.receiveShadow = true;
  group.add(dais);

  const daisEdge = new THREE.Mesh(new THREE.BoxGeometry(19.64, 0.04, 0.08), matBrass);
  daisEdge.position.set(0, 0.19, -4.15);
  group.add(daisEdge);

  // Sweet Spot inlaid concentric brass medallion at (0, 0.01, +1.0)
  const sweetOuter = new THREE.Mesh(new THREE.RingGeometry(1.55, 1.66, 64), matSweetRing);
  sweetOuter.rotation.x = -Math.PI / 2;
  sweetOuter.position.set(0, 0.012, 1.0);
  group.add(sweetOuter);

  const sweetInner = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.65, 48), matBrass);
  sweetInner.rotation.x = -Math.PI / 2;
  sweetInner.position.set(0, 0.013, 1.0);
  group.add(sweetInner);

  // -------------------------------------------------------------------------
  // 2. NARROW ACOUSTIC ENTRY CORRIDOR (Z = +22.2 down to Z = +7.5)
  //    Width = 2.9m (X = -1.45 to +1.45), Height = 3.35m
  // -------------------------------------------------------------------------
  const corrLen = 14.8;
  const corrCenterZ = 14.9;
  const corrHalfW = 1.48;
  const corrH = 3.35;

  const leftCorrWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, corrH, corrLen), matWood);
  leftCorrWall.position.set(-corrHalfW - 0.175, corrH / 2, corrCenterZ);
  group.add(leftCorrWall);

  const rightCorrWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, corrH, corrLen), matWood);
  rightCorrWall.position.set(corrHalfW + 0.175, corrH / 2, corrCenterZ);
  group.add(rightCorrWall);

  const corrCeiling = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.3, corrLen), matObsidian);
  corrCeiling.position.set(0, corrH + 0.15, corrCenterZ);
  group.add(corrCeiling);

  const corrBackWall = new THREE.Mesh(new THREE.BoxGeometry(3.4, corrH + 0.3, 0.35), matWood);
  corrBackWall.position.set(0, corrH / 2, 22.3);
  group.add(corrBackWall);

  // Instanced timber ribs lining corridor ceiling & walls (1 draw call!)
  const ribCount = 15;
  const ribGeo = new THREE.BoxGeometry(0.14, 0.22, 0.14);
  const corrRibs = new THREE.InstancedMesh(ribGeo, matObsidian, ribCount * 3);
  const dummy = new THREE.Object3D();
  let rIdx = 0;
  for (let i = 0; i < ribCount; i++) {
    const z = 8.4 + i * 0.96;
    // Overhead beam
    dummy.position.set(0, corrH - 0.10, z);
    dummy.scale.set(21.2, 0.9, 1.0);
    dummy.updateMatrix();
    corrRibs.setMatrixAt(rIdx++, dummy.matrix);
    // Left vertical pilaster
    dummy.position.set(-corrHalfW + 0.05, corrH / 2, z);
    dummy.scale.set(0.85, corrH / 0.22, 1.0);
    dummy.updateMatrix();
    corrRibs.setMatrixAt(rIdx++, dummy.matrix);
    // Right vertical pilaster
    dummy.position.set(corrHalfW - 0.05, corrH / 2, z);
    dummy.scale.set(0.85, corrH / 2 / 0.11, 1.0);
    dummy.updateMatrix();
    corrRibs.setMatrixAt(rIdx++, dummy.matrix);
  }
  corrRibs.instanceMatrix.needsUpdate = true;
  group.add(corrRibs);

  // Warm recessed floor-level amber guide strips leading down the corridor into the hall
  for (const side of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, corrLen - 0.6), matCorridorGlow);
    strip.position.set(side * (corrHalfW - 0.04), 0.06, corrCenterZ);
    group.add(strip);
    const topBrass = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, corrLen - 0.6), matBrass);
    topBrass.position.set(side * (corrHalfW - 0.03), corrH - 0.28, corrCenterZ);
    group.add(topBrass);
  }

  // -------------------------------------------------------------------------
  // 3. CHAMFERED THRESHOLD PORTAL (Z = +7.5)
  // -------------------------------------------------------------------------
  const portalZ = 7.5;
  const portalLeft = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.85, 0.65), matObsidian);
  portalLeft.position.set(-1.68, 1.92, portalZ);
  group.add(portalLeft);

  const portalRight = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.85, 0.65), matObsidian);
  portalRight.position.set(1.68, 1.92, portalZ);
  group.add(portalRight);

  const portalLintel = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.55, 0.68), matObsidian);
  portalLintel.position.set(0, 3.68, portalZ);
  group.add(portalLintel);

  // Luminous brass inner portal trim
  const pTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 3.5, 0.72), matPortalGlow);
  pTrimL.position.set(-1.46, 1.75, portalZ);
  group.add(pTrimL);
  const pTrimR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 3.5, 0.72), matPortalGlow);
  pTrimR.position.set(1.46, 1.75, portalZ);
  group.add(pTrimR);
  const pTrimT = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.07, 0.72), matPortalGlow);
  pTrimT.position.set(0, 3.42, portalZ);
  group.add(pTrimT);

  // Threshold brass floor bar
  const pFloorBar = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.025, 0.24), matBrass);
  pFloorBar.position.set(0, 0.012, portalZ);
  group.add(pFloorBar);

  // -------------------------------------------------------------------------
  // 4. GRAND SOUNDSTAGE HALL (X = -11.5..+11.5, Z = +7.5..-13.5, H = 11.4m)
  // -------------------------------------------------------------------------
  const hallW = 23.0;
  const hallHalfW = hallW / 2;
  const hallH = 11.4;
  const hallMinZ = -13.5;
  const hallMaxZ = 7.5;
  const hallDepth = hallMaxZ - hallMinZ;
  const hallMidZ = (hallMinZ + hallMaxZ) / 2;

  // South wall (flanking the portal entrance on Z = +7.5)
  const southSideW = hallHalfW - 1.7;
  const southLeft = new THREE.Mesh(new THREE.BoxGeometry(southSideW, hallH, 0.45), matPlaster);
  southLeft.position.set(-1.7 - southSideW / 2, hallH / 2, hallMaxZ + 0.15);
  group.add(southLeft);

  const southRight = new THREE.Mesh(new THREE.BoxGeometry(southSideW, hallH, 0.45), matPlaster);
  southRight.position.set(1.7 + southSideW / 2, hallH / 2, hallMaxZ + 0.15);
  group.add(southRight);

  const southAbove = new THREE.Mesh(new THREE.BoxGeometry(3.6, hallH - 3.6, 0.45), matPlaster);
  southAbove.position.set(0, 3.6 + (hallH - 3.6) / 2, hallMaxZ + 0.15);
  group.add(southAbove);

  // North back-of-stage acoustic wall (Z = -13.5) with rich walnut lower dado
  const northUpper = new THREE.Mesh(new THREE.BoxGeometry(hallW, hallH, 0.45), matPlaster);
  northUpper.position.set(0, hallH / 2, hallMinZ - 0.22);
  group.add(northUpper);

  const northDado = new THREE.Mesh(new THREE.BoxGeometry(hallW - 0.4, 5.2, 0.22), matWood);
  northDado.position.set(0, 2.6, hallMinZ + 0.08);
  group.add(northDado);

  // Side acoustic walls (East & West)
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.45, hallH, hallDepth), matPlaster);
    wall.position.set(side * (hallHalfW + 0.22), hallH / 2, hallMidZ);
    group.add(wall);

    const dado = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.4, hallDepth - 0.4), matWood);
    dado.position.set(side * (hallHalfW - 0.08), 2.2, hallMidZ);
    group.add(dado);

    // Chamfered corner acoustic bass traps (4 corners of the hall!)
    for (const zCorner of [hallMinZ + 1.4, hallMaxZ - 1.4]) {
      const trap = new THREE.Mesh(new THREE.BoxGeometry(2.6, hallH, 0.35), matWood);
      trap.position.set(side * (hallHalfW - 0.9), hallH / 2, zCorner);
      trap.rotation.y = (side * (zCorner < 0 ? 1 : -1)) * (Math.PI / 4);
      group.add(trap);
    }

    // Horizontal stereo-reactive cove light bar along the dado lip
    const coveBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, hallDepth - 2.6),
      side < 0 ? matLeftCove : matRightCove
    );
    coveBar.position.set(side * (hallHalfW - 0.14), 4.45, hallMidZ);
    group.add(coveBar);
  }

  // Instanced architectural acoustic diffuser fins along West, East, and North walls (1 draw call!)
  const finGeo = new THREE.BoxGeometry(0.22, 8.8, 0.34);
  const finMesh = new THREE.InstancedMesh(finGeo, matObsidian, 44);
  let fIdx = 0;
  for (let i = 0; i < 14; i++) {
    const z = hallMinZ + 1.9 + i * 1.32;
    for (const side of [-1, 1]) {
      dummy.position.set(side * (hallHalfW - 0.24), 4.6, z);
      dummy.rotation.set(0, side * 0.18, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      finMesh.setMatrixAt(fIdx++, dummy.matrix);
    }
  }
  for (let i = 0; i < 16; i++) {
    const x = -9.4 + i * 1.25;
    dummy.position.set(x, 5.2, hallMinZ + 0.28);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(0.85, 1.05, 0.8);
    dummy.updateMatrix();
    finMesh.setMatrixAt(fIdx++, dummy.matrix);
  }
  finMesh.instanceMatrix.needsUpdate = true;
  group.add(finMesh);

  // Coffered vaulted ceiling + overhead acoustic timber beams + central oculus cove
  const hallCeiling = new THREE.Mesh(new THREE.BoxGeometry(hallW + 1, 0.4, hallDepth + 1), matObsidian);
  hallCeiling.position.set(0, hallH + 0.2, hallMidZ);
  group.add(hallCeiling);

  const ceilingBeams = new THREE.InstancedMesh(new THREE.BoxGeometry(hallW - 0.5, 0.52, 0.32), matWood, 9);
  for (let i = 0; i < 9; i++) {
    dummy.position.set(0, hallH - 0.26, hallMinZ + 1.5 + i * 2.25);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    ceilingBeams.setMatrixAt(i, dummy.matrix);
  }
  ceilingBeams.instanceMatrix.needsUpdate = true;
  group.add(ceilingBeams);

  // Clean architectural recessed ceiling coffers (no floating/glowing oculus ring)
  const crossBeams = new THREE.InstancedMesh(new THREE.BoxGeometry(0.30, 0.44, hallDepth - 1.2), matObsidian, 5);
  for (let i = 0; i < 5; i++) {
    dummy.position.set(-8.4 + i * 4.2, hallH - 0.22, hallMidZ);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    crossBeams.setMatrixAt(i, dummy.matrix);
  }
  crossBeams.instanceMatrix.needsUpdate = true;
  group.add(crossBeams);

  // -------------------------------------------------------------------------
  // 5. LIGHTING (Warm architectural concert-hall mood + dynamic reactive fills)
  // -------------------------------------------------------------------------
  const hemiLight = new THREE.HemisphereLight(0x88a8dc, 0x2a1c14, 0.85);
  group.add(hemiLight);

  // Warm downlights along the narrow entry corridor
  const corrLight1 = new THREE.PointLight(0xffa764, 7.5, 11, 1.6);
  corrLight1.position.set(0, 2.95, 18.0);
  group.add(corrLight1);

  const corrLight2 = new THREE.PointLight(0xffb470, 9.0, 12, 1.5);
  corrLight2.position.set(0, 2.95, 11.2);
  group.add(corrLight2);

  // Threshold dramatic spill light
  const portalLight = new THREE.PointLight(0xffb86b, 18.0, 16, 1.4);
  portalLight.position.set(0, 3.3, 6.4);
  group.add(portalLight);

  // Warm architectural hall lighting (natural gallery spots illuminating speakers & walnut walls)
  const leftStageLight = new THREE.PointLight(0xffd2a0, 32.0, 22, 1.45);
  leftStageLight.position.set(-6.8, 6.2, -2.8);
  group.add(leftStageLight);

  const rightStageLight = new THREE.PointLight(0xffd2a0, 32.0, 22, 1.45);
  rightStageLight.position.set(6.8, 6.2, -2.8);
  group.add(rightStageLight);

  const centerCanopyLight = new THREE.PointLight(0xffe8cc, 34.0, 26, 1.35);
  centerCanopyLight.position.set(0, 9.2, -2.2);
  group.add(centerCanopyLight);

  const rearFillLight = new THREE.PointLight(0xd2c4b4, 16.0, 20, 1.5);
  rearFillLight.position.set(0, 6.8, 4.5);
  group.add(rearFillLight);

  scene.add(group);

  // -------------------------------------------------------------------------
  // 6. COLLISION & ACOUSTIC ZONE ENGINE
  // -------------------------------------------------------------------------
  function clampPlayerPosition(pos, extraColliders = []) {
    const r = 0.42;
    // Clamp Z overall
    pos.z = Math.max(hallMinZ + 0.85, Math.min(21.4, pos.z));

    if (pos.z > 7.15) {
      // Inside narrow corridor or portal throat
      const maxX = pos.z > 7.8 ? (corrHalfW - r) : (corrHalfW - r + 0.08);
      pos.x = Math.max(-maxX, Math.min(maxX, pos.x));
    } else {
      // Inside grand hall
      pos.x = Math.max(-(hallHalfW - 0.85), Math.min(hallHalfW - 0.85, pos.x));
      // Prevent clipping diagonally into the south portal jambs
      if (pos.z > 6.65 && Math.abs(pos.x) > 1.25) {
        pos.z = 6.65;
      }
      // Gentle chamfer corners
      const cornerSum = Math.abs(pos.x) + Math.max(0, -pos.z - 10.6);
      if (cornerSum > 12.2) {
        const excess = cornerSum - 12.2;
        pos.x -= Math.sign(pos.x) * excess * 0.5;
        pos.z += excess * 0.5;
      }
    }

    // Speaker plinth / prop AABB collision resolution
    for (const box of extraColliders) {
      const pad = 0.42;
      const minX = box.minX - pad;
      const maxX = box.maxX + pad;
      const minZ = box.minZ - pad;
      const maxZ = box.maxZ + pad;
      if (pos.x > minX && pos.x < maxX && pos.z > minZ && pos.z < maxZ) {
        const dl = Math.abs(pos.x - minX);
        const dr = Math.abs(maxX - pos.x);
        const dn = Math.abs(pos.z - minZ);
        const df = Math.abs(maxZ - pos.z);
        const m = Math.min(dl, dr, dn, df);
        if (m === dl) pos.x = minX;
        else if (m === dr) pos.x = maxX;
        else if (m === dn) pos.z = minZ;
        else pos.z = maxZ;
      }
    }

    // Gentle step up onto stage dais (y offset returned for camera height)
    const onDais = pos.z < -4.20 && Math.abs(pos.x) < 9.8;
    return onDais ? 0.20 : 0.0;
  }

  function getAcousticZone(pos) {
    // Smooth 0 (hall) -> 1 (deep hallway) transition centered around portal Z = +7.5
    const tRaw = (pos.z - 5.8) / 7.8;
    const t = Math.max(0, Math.min(1, tRaw));
    const hallwayBlend = t * t * (3 - 2 * t);

    // Distance to Sweet Spot (0, +1.0)
    const dxS = pos.x;
    const dzS = pos.z - 1.0;
    const distSweet = Math.hypot(dxS, dzS);
    const sweetSpotFocus = Math.max(0, 1 - distSweet / 4.8);

    // Proximity to Left and Right speaker stacks
    const distL = Math.hypot(pos.x + 7.5, pos.z + 4.4);
    const distR = Math.hypot(pos.x - 7.5, pos.z + 4.4);
    const leftProximity = Math.max(0, 1 - distL / 6.5);
    const rightProximity = Math.max(0, 1 - distR / 6.5);

    let name = 'Soundstage Hall';
    if (pos.z > 9.4) name = 'Entry Corridor';
    else if (pos.z > 6.3) name = 'The Threshold';
    else if (distSweet < 2.4) name = 'The Sweet Spot';
    else if (distL < 5.0) name = 'Left Speaker Stack';
    else if (distR < 5.0) name = 'Right Speaker Stack';
    else if (pos.z < -5.8) name = 'Center Soundstage';
    else if (pos.z > 3.8) name = 'Rear Gallery';

    return {
      name,
      hallwayBlend,
      sweetSpotFocus,
      leftProximity,
      rightProximity,
      distL,
      distR,
    };
  }

  function update(dt, elapsed, audioState) {
    const bass = audioState.bass || 0;
    const mid = audioState.mid || 0;
    const treble = audioState.treble || 0;
    const beat = audioState.beatPulse || 0;
    const lLvl = audioState.leftLevel || 0;
    const rLvl = audioState.rightLevel || 0;
    const intensity = audioState.vizIntensity ?? 1.0;
    const idle = 0.08 + 0.04 * Math.sin(elapsed * 1.4);

    // Subtle architectural cove warmth reacting gently to stereo energy (calm, never neon)
    matCorridorGlow.emissiveIntensity = 0.85 + (idle + bass * 0.9 + beat * 0.45) * intensity;
    matPortalGlow.emissiveIntensity = 0.95 + (idle + mid * 0.7 + beat * 0.5) * intensity;
    matLeftCove.emissiveIntensity = 0.28 + (idle + lLvl * 0.85) * intensity;
    matRightCove.emissiveIntensity = 0.28 + (idle + rLvl * 0.85) * intensity;

    // Subtle matte-brass Sweet Spot medallion
    const focus = audioState.zone ? audioState.zone.sweetSpotFocus : 0;
    matSweetRing.emissiveIntensity = 0.08 + focus * 0.28;

    // Calm gallery spotlights breathing gently with left/right stereo presence
    leftStageLight.intensity = 28 + (lLvl * 16 + (audioState.leftBass || 0) * 10) * intensity;
    rightStageLight.intensity = 28 + (rLvl * 16 + (audioState.rightBass || 0) * 10) * intensity;
    centerCanopyLight.intensity = 30 + (mid * 10 + treble * 8) * intensity;
    portalLight.intensity = 13 + (bass * 6) * intensity;
  }

  return {
    group,
    clampPlayerPosition,
    getAcousticZone,
    update,
  };
}
