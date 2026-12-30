/**
 * Resonance Hall v2.0 · Textured Reference Speakers & Clean Wall Visualizers
 * Owner: Helium (Atrium) — exclusive writer for helium/
 *
 * Based on Christopher's v1 critique:
 *   - Removed floating chandelier/rings/chimes/orb.
 *   - Removed all floating dust particles.
 *   - Removed floor wave shader, under-tower glow pools, and floor spot halo.
 *   - Removed the curving waveform ribbon.
 *   - Upgraded all 4 speaker towers with real CC0 Poly Haven PBR texture sets
 *     (wood_table_worn, brown_leather, metal_plate_02) + procedural woven
 *     carbon-kevlar woofer cones, brushed brass bezels, hex mounting bolts,
 *     recessed terminal plates, and restrained tube-amp-warm accents.
 *   - Built clean switchable architectural wall visualizations (`bars`, `mirror`,
 *     `columns`, `off`) mounted in a permanent curved walnut & brass acoustic frame.
 *
 * Contract:
 *   export function createStageAndVisualizer(THREE, scene, config)
 *   -> { group, colliders, update(dt, elapsed, audioState), setVizMode(mode), getVizMode(), getVizModes() }
 */

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;

export const VIZ_MODES = [
  { id: 'bars', label: 'Bars' },
  { id: 'stereo', label: 'Stereo' },
  { id: 'slats', label: 'Louvers' },
  { id: 'off', label: 'Off' },
];

/** Safe procedural canvas texture generator (returns null cleanly in Node). */
function makeCanvasTexture(THREE, width, height, drawFn, srgb = true, repeatX = 1, repeatY = 1) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const g = c.getContext('2d');
  if (!g) return null;
  drawFn(g, width, height);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Load local CC0 Poly Haven PBR texture set from helium/textures/ (safe in Node). */
function loadPbrSet(THREE, loader, prefix, rx, ry, tintWarn = false) {
  if (!loader) return { map: null, normalMap: null, roughnessMap: null };
  const base = (name) => {
    try {
      return new URL(`./textures/${prefix}_${name}.jpg`, import.meta.url).href;
    } catch {
      return `./helium/textures/${prefix}_${name}.jpg`;
    }
  };
  const cfgTex = (url, srgb) => {
    const t = loader.load(url);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = 4;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return t;
  };
  return {
    map: cfgTex(base('diff'), true),
    normalMap: cfgTex(base('nor_gl'), false),
    roughnessMap: cfgTex(base('arm'), false), // green channel = roughness in Poly Haven ARM maps
    _tint: tintWarn,
  };
}

/** High-resolution procedural woven Kevlar/carbon-fiber cone albedo & bump maps. */
function makeConeTextures(THREE) {
  const drawWeave = (g, w, h, isBump) => {
    g.fillStyle = isBump ? '#6e6e6e' : '#1b1b1d';
    g.fillRect(0, 0, w, h);

    // Fine diagonal woven aramid/carbon pattern (wraps seamlessly along U = angle, V = radius)
    const step = 8;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const checker = ((x / step) + (y / step)) % 2 === 0;
        if (isBump) {
          g.fillStyle = checker ? '#9a9a9a' : '#4a4a4a';
          g.fillRect(x, y, step - 1, step - 1);
        } else {
          g.fillStyle = checker ? 'rgba(64,58,52,0.48)' : 'rgba(14,14,16,0.58)';
          g.fillRect(x, y, step - 1, step - 1);
        }
      }
    }

    // Concentric molded diaphragm stiffening ribs across V (LatheGeometry V = 0 dust cap -> 1 surround)
    for (let i = 0; i < 24; i++) {
      const y = (i / 24) * h;
      g.fillStyle = isBump ? 'rgba(215,215,215,0.28)' : 'rgba(255,244,225,0.05)';
      g.fillRect(0, y, w, 2);
      g.fillStyle = isBump ? 'rgba(30,30,30,0.28)' : 'rgba(0,0,0,0.22)';
      g.fillRect(0, y + 2, w, 2);
    }

    // Smooth dark glossy center dust cap zone (0..0.24) and matte rubber roll surround (0.84..1.0)
    const capGrad = g.createLinearGradient(0, 0, 0, h * 0.28);
    capGrad.addColorStop(0, isBump ? '#787878' : '#121214');
    capGrad.addColorStop(0.82, isBump ? '#646464' : '#0f0f11');
    capGrad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = capGrad;
    g.fillRect(0, 0, w, h * 0.28);

    const rimGrad = g.createLinearGradient(0, h * 0.78, 0, h);
    rimGrad.addColorStop(0, 'rgba(0,0,0,0)');
    rimGrad.addColorStop(0.35, isBump ? '#505050' : '#0c0c0e');
    rimGrad.addColorStop(1, isBump ? '#3a3a3a' : '#09090b');
    g.fillStyle = rimGrad;
    g.fillRect(0, h * 0.78, w, h * 0.22);

    // Subtle brass/gold fiber thread gleam in woven mid-cone
    if (!isBump) {
      g.fillStyle = 'rgba(196,158,96,0.09)';
      for (let y = Math.floor(h * 0.28); y < h * 0.78; y += 16) {
        for (let x = 0; x < w; x += 16) {
          g.fillRect(x + ((y / 16) % 2) * 8, y, 5, 5);
        }
      }
    }
  };

  return {
    map: makeCanvasTexture(THREE, 512, 512, (g, w, h) => drawWeave(g, w, h, false), true, 4, 1),
    bumpMap: makeCanvasTexture(THREE, 512, 512, (g, w, h) => drawWeave(g, w, h, true), false, 4, 1),
  };
}

/** Fine woven dark acoustic fabric/mesh texture for ribbon tweeter grille. */
function makeTweeterGrilleTexture(THREE) {
  return makeCanvasTexture(THREE, 128, 256, (g, w, h) => {
    g.fillStyle = '#242220';
    g.fillRect(0, 0, w, h);
    // Warm subtle backlit pleated ribbon behind dark horizontal brass louvers
    const grad = g.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0.0, '#181513');
    grad.addColorStop(0.2, '#4a3d31');
    grad.addColorStop(0.5, '#c9b392');
    grad.addColorStop(0.8, '#4a3d31');
    grad.addColorStop(1.0, '#181513');
    g.fillStyle = grad;
    g.fillRect(8, 8, w - 16, h - 16);
    // Pleated horizontal ribbon slats
    g.fillStyle = '#121110';
    for (let y = 12; y < h - 8; y += 14) {
      g.fillRect(0, y, w, 5);
    }
    // Delicate vertical center tension strip
    g.fillStyle = 'rgba(20,18,16,0.55)';
    g.fillRect(w / 2 - 2, 0, 4, h);
  }, true);
}

/** Brushed satin champagne-brass grain map & bump map. */
function makeBrushedBrassMaps(THREE) {
  const draw = (g, w, h, bump) => {
    g.fillStyle = bump ? '#808080' : '#cfa866';
    g.fillRect(0, 0, w, h);
    let seed = 5501;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 600; i++) {
      const y = rand() * h;
      const a = 0.04 + rand() * 0.08;
      if (bump) {
        g.fillStyle = i % 2 === 0 ? `rgba(220,220,220,${a * 2})` : `rgba(30,30,30,${a * 2})`;
      } else {
        g.fillStyle = i % 2 === 0 ? `rgba(255,244,212,${a})` : `rgba(92,66,28,${a})`;
      }
      g.fillRect(0, y, w, 0.8 + rand() * 1.4);
    }
  };
  return {
    map: makeCanvasTexture(THREE, 256, 256, (g, w, h) => draw(g, w, h, false), true),
    bumpMap: makeCanvasTexture(THREE, 256, 256, (g, w, h) => draw(g, w, h, true), false),
  };
}

/** LatheGeometry cone profile facing +Z with clean polar UV mapping (0..1 radius). */
function buildConeGeometry(THREE, radius, depth, segments = 40) {
  const pts = [
    new THREE.Vector2(0.002, depth * 0.17),
    new THREE.Vector2(radius * 0.22, depth * 0.21), // dust cap dome
    new THREE.Vector2(radius * 0.26, depth * 0.05),
    new THREE.Vector2(radius * 0.56, depth * 0.44),
    new THREE.Vector2(radius * 0.80, depth * 0.88), // woven diaphragm
    new THREE.Vector2(radius * 0.90, depth * 1.02), // rubber surround crest
    new THREE.Vector2(radius * 0.98, depth * 0.84),
    new THREE.Vector2(radius * 1.00, depth * 0.72),
  ];
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.rotateX(Math.PI / 2); // Open face toward +Z
  geo.computeVertexNormals();
  return geo;
}

/** Sample a Float32Array safely with linear interpolation. */
function sampleArr(arr, u, fallback = 0) {
  if (!arr || !arr.length) return fallback;
  const x = clamp(u, 0, 1) * (arr.length - 1);
  const i0 = Math.floor(x);
  const i1 = Math.min(arr.length - 1, i0 + 1);
  return lerp(arr[i0] || 0, arr[i1] || 0, x - i0);
}

/** World-space AABB for a rotated horizontal rectangle at (cx, cz). */
function rotatedBoxCollider(cx, cz, halfW, halfD, yaw, pad = 0.08) {
  const c = Math.abs(Math.cos(yaw));
  const s = Math.abs(Math.sin(yaw));
  const ex = halfW * c + halfD * s + pad;
  const ez = halfW * s + halfD * c + pad;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez };
}

/** Add ring of instanced countersunk brass mounting bolts around a driver face. */
function addBoltRingTransforms(THREE, list, cx, cy, cz, radius, count) {
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.PI / count;
    dummy.position.set(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, cz);
    dummy.rotation.set(Math.PI / 2, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    list.push(dummy.matrix.clone());
  }
}

/**
 * Build a single textured, museum-grade reference speaker tower.
 * Origin flush at Y = 0.000, facing local +Z.
 */
function buildSpeakerTower(THREE, spec, mats, sharedGeos) {
  const g = new THREE.Group();
  g.name = `speaker_${spec.id}`;
  const isMain = spec.role === 'main';
  const sideSign = spec.side === 'L' ? 1 : -1;
  const cones = [];
  const boltMatrices = [];
  const vuSegments = [];

  if (isMain) {
    // --- OUTER MAIN REFERENCE TOWER (~4.82 m tall, walnut + pebbled leather + cast iron + brass) ---
    const w = 1.50;
    const d = 1.14;
    const h = 4.34;
    const spikeH = 0.14;
    const plinthH = 0.24;
    const baseY = spikeH + plinthH;

    // 4 machined brass isolation spikes flush at Y = 0.000
    for (const dx of [-w * 0.44, w * 0.44]) {
      for (const dz of [-d * 0.40, d * 0.40]) {
        const sp = new THREE.Mesh(sharedGeos.spike, mats.brass);
        sp.position.set(dx, spikeH * 0.5, dz);
        g.add(sp);
      }
    }

    // Cast-iron textured isolation plinth + brushed brass reveal line
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w * 1.14, plinthH, d * 1.14), mats.iron);
    plinth.position.y = spikeH + plinthH * 0.5;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    g.add(plinth);
    const plinthTrim = new THREE.Mesh(new THREE.BoxGeometry(w * 1.16, 0.032, d * 1.16), mats.brass);
    plinthTrim.position.y = spikeH + plinthH - 0.018;
    g.add(plinthTrim);

    // Rich CC0 wood-scanned walnut acoustic cabinet
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.walnut);
    body.position.y = baseY + h * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Stepped chamfered walnut cap crown
    const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 1.05, 0.10, d * 1.05), mats.iron);
    crown.position.y = baseY + h + 0.05;
    crown.castShadow = true;
    g.add(crown);
    const crownLip = new THREE.Mesh(new THREE.BoxGeometry(w * 1.07, 0.025, d * 1.07), mats.brass);
    crownLip.position.y = baseY + h + 0.012;
    g.add(crownLip);

    // Pebbled charcoal leather front baffle wrap (Sonus faber / McIntosh tactile vibe!)
    const baffle = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, h * 0.94, 0.085), mats.leather);
    baffle.position.set(0, baseY + h * 0.5, d * 0.5 + 0.015);
    g.add(baffle);

    // Brushed brass vertical side trim rails flanking the leather baffle
    const railGeo = new THREE.BoxGeometry(0.052, h * 0.96, 0.15);
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(railGeo, mats.brass);
      rail.position.set(s * (w * 0.48), baseY + h * 0.5, d * 0.5 - 0.01);
      g.add(rail);
    }

    // Rear cast-iron acoustic spine + brass binding-post terminal cup (looks finished 360°)
    const rearSpine = new THREE.Mesh(new THREE.BoxGeometry(w * 0.36, h * 0.88, 0.09), mats.iron);
    rearSpine.position.set(0, baseY + h * 0.5, -d * 0.5 - 0.035);
    g.add(rearSpine);
    const termPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.04), mats.brass);
    termPlate.position.set(0, baseY + 0.42, -d * 0.5 - 0.08);
    g.add(termPlate);

    // Dual flared bass-reflex port slot at base + brass maker nameplate
    const port = new THREE.Mesh(new THREE.BoxGeometry(w * 0.56, 0.15, 0.09), mats.cavity);
    port.position.set(0, baseY + 0.22, d * 0.5 + 0.025);
    g.add(port);
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.016), mats.brass);
    badge.position.set(0, baseY + 0.42, d * 0.5 + 0.064);
    g.add(badge);

    // Twin woven-Kevlar woofers (18" + 16") with heavy cast-iron mounting flanges & brass hex bolts
    const wooferSpecs = [
      { y: baseY + 1.02, r: 0.43, kind: 'bass', bolts: 8 },
      { y: baseY + 2.08, r: 0.38, kind: 'bass', bolts: 8 },
    ];
    for (const ws of wooferSpecs) {
      const flange = new THREE.Mesh(new THREE.TorusGeometry(ws.r + 0.045, 0.036, 12, 44), mats.iron);
      flange.position.set(0, ws.y, d * 0.5 + 0.062);
      g.add(flange);

      const brassTrim = new THREE.Mesh(new THREE.TorusGeometry(ws.r + 0.022, 0.014, 10, 44), mats.brass);
      brassTrim.position.set(0, ws.y, d * 0.5 + 0.074);
      g.add(brassTrim);

      const well = new THREE.Mesh(new THREE.CircleGeometry(ws.r + 0.012, 36), mats.cavity);
      well.position.set(0, ws.y, d * 0.5 + 0.056);
      g.add(well);

      const cone = new THREE.Mesh(buildConeGeometry(THREE, ws.r, 0.13, 40), mats.cone);
      cone.position.set(0, ws.y, d * 0.5 - 0.012);
      g.add(cone);
      const plug = new THREE.Mesh(sharedGeos.phasePlugMain, mats.copper);
      plug.position.set(0, ws.y, d * 0.5 + 0.020);
      g.add(plug);
      cones.push({ mesh: cone, plug, baseZ: d * 0.5 - 0.012, plugZ: d * 0.5 + 0.020, kind: ws.kind });

      addBoltRingTransforms(THREE, boltMatrices, 0, ws.y, d * 0.5 + 0.088, ws.r + 0.054, ws.bolts);
    }

    // Brass-ringed Midrange Waveguide
    const midY = baseY + 3.02;
    const midFlange = new THREE.Mesh(new THREE.TorusGeometry(0.295, 0.030, 12, 36), mats.iron);
    midFlange.position.set(0, midY, d * 0.5 + 0.062);
    g.add(midFlange);
    const midRing = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.014, 10, 36), mats.brass);
    midRing.position.set(0, midY, d * 0.5 + 0.074);
    g.add(midRing);
    const midWell = new THREE.Mesh(new THREE.CircleGeometry(0.265, 30), mats.cavity);
    midWell.position.set(0, midY, d * 0.5 + 0.058);
    g.add(midWell);
    const midCone = new THREE.Mesh(buildConeGeometry(THREE, 0.25, 0.085, 32), mats.cone);
    midCone.position.set(0, midY, d * 0.5 + 0.008);
    g.add(midCone);
    const midPlug = new THREE.Mesh(sharedGeos.phasePlugMid, mats.copper);
    midPlug.position.set(0, midY, d * 0.5 + 0.032);
    g.add(midPlug);
    cones.push({ mesh: midCone, plug: midPlug, baseZ: d * 0.5 + 0.008, plugZ: d * 0.5 + 0.032, kind: 'mid' });
    addBoltRingTransforms(THREE, boltMatrices, 0, midY, d * 0.5 + 0.086, 0.305, 6);

    // Pleated AMT Ribbon Tweeter with satin brass bezel & warm subtle glow
    const twY = baseY + 3.76;
    const twFrame = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.64, 0.065), mats.brass);
    twFrame.position.set(0, twY, d * 0.5 + 0.048);
    g.add(twFrame);
    const twMat = mats.tweeter.clone();
    const twCore = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.52), twMat);
    twCore.position.set(0, twY, d * 0.5 + 0.084);
    g.add(twCore);

    // Subtle analog tube-amp level ladder on inner bevel (1 InstancedMesh)
    const vuCount = 8;
    const vuInst = new THREE.InstancedMesh(sharedGeos.vuSegMain, mats.vuBase, vuCount);
    const vDummy = new THREE.Object3D();
    for (let i = 0; i < vuCount; i++) {
      vDummy.position.set(sideSign * (w * 0.41), baseY + 0.78 + i * 0.40, d * 0.5 + 0.066);
      vDummy.updateMatrix();
      vuInst.setMatrixAt(i, vDummy.matrix);
      vuInst.setColorAt(i, new THREE.Color(i < 5 ? 0xd98a4a : i < 7 ? 0xd8b26e : 0x7ea6c8));
    }
    vuInst.instanceMatrix.needsUpdate = true;
    if (vuInst.instanceColor) vuInst.instanceColor.needsUpdate = true;
    g.add(vuInst);
    vuSegments.push({ inst: vuInst, count: vuCount, mode: 'main' });

    // Single InstancedMesh for all 22 brass hex bolts!
    const bolts = new THREE.InstancedMesh(sharedGeos.bolt, mats.brass, boltMatrices.length);
    boltMatrices.forEach((m, idx) => bolts.setMatrixAt(idx, m));
    bolts.instanceMatrix.needsUpdate = true;
    g.add(bolts);

    return {
      group: g,
      spec,
      cones,
      vuSegments,
      tweeterMat: twMat,
      halfW: w * 0.58,
      halfD: d * 0.58,
      height: baseY + h + 0.10,
    };
  } else {
    // --- INNER SUB-HARMONIC & DIFFUSER MONOLITH (~2.96 m tall, walnut + leather + iron + 22" Kevlar sub) ---
    const w = 1.50;
    const d = 1.20;
    const plinthH = 0.22;
    const bodyH = 2.18;
    const baseY = plinthH;

    // Grounded cast-iron plinth flush at Y = 0.000
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w * 1.08, plinthH, d * 1.08), mats.iron);
    plinth.position.y = plinthH * 0.5;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    g.add(plinth);
    const pTrim = new THREE.Mesh(new THREE.BoxGeometry(w * 1.10, 0.028, d * 1.10), mats.brass);
    pTrim.position.y = plinthH - 0.015;
    g.add(pTrim);

    // Rich walnut sub enclosure
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, bodyH, d), mats.walnut);
    body.position.y = baseY + bodyH * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Pebbled leather front baffle
    const baffle = new THREE.Mesh(new THREE.BoxGeometry(w * 0.90, bodyH * 0.90, 0.085), mats.leather);
    baffle.position.set(0, baseY + bodyH * 0.5, d * 0.5 + 0.015);
    g.add(baffle);

    // Brass vertical corner rails
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.052, bodyH * 0.94, 0.14), mats.brass);
      rail.position.set(s * (w * 0.49), baseY + bodyH * 0.5, d * 0.5 - 0.01);
      g.add(rail);
    }

    // Dual flared bass-reflex ports
    for (const px of [-w * 0.24, w * 0.24]) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(w * 0.34, 0.14, 0.09), mats.cavity);
      slot.position.set(px, baseY + 0.19, d * 0.5 + 0.026);
      g.add(slot);
    }

    // Monumental 22" woven-Kevlar sub-woofer with heavy iron flange, brass bezel, & 12 hex bolts
    const subY = baseY + bodyH * 0.56;
    const flange = new THREE.Mesh(new THREE.TorusGeometry(0.575, 0.044, 14, 48), mats.iron);
    flange.position.set(0, subY, d * 0.5 + 0.064);
    g.add(flange);

    const brassTrim = new THREE.Mesh(new THREE.TorusGeometry(0.548, 0.018, 10, 48), mats.brass);
    brassTrim.position.set(0, subY, d * 0.5 + 0.080);
    g.add(brassTrim);

    const well = new THREE.Mesh(new THREE.CircleGeometry(0.54, 40), mats.cavity);
    well.position.set(0, subY, d * 0.5 + 0.058);
    g.add(well);

    const subCone = new THREE.Mesh(buildConeGeometry(THREE, 0.52, 0.16, 44), mats.cone);
    subCone.position.set(0, subY, d * 0.5 - 0.025);
    g.add(subCone);
    const subPlug = new THREE.Mesh(sharedGeos.phasePlugSub, mats.copper);
    subPlug.position.set(0, subY, d * 0.5 + 0.018);
    g.add(subPlug);
    cones.push({ mesh: subCone, plug: subPlug, baseZ: d * 0.5 - 0.025, plugZ: d * 0.5 + 0.018, kind: 'sub' });
    addBoltRingTransforms(THREE, boltMatrices, 0, subY, d * 0.5 + 0.096, 0.585, 12);

    // Sculpted quadratic-residue walnut diffuser crown (authentic studio acoustic craft!)
    const crownBaseY = baseY + bodyH;
    const crownPlate = new THREE.Mesh(new THREE.BoxGeometry(w * 1.03, 0.065, d * 1.03), mats.iron);
    crownPlate.position.y = crownBaseY + 0.032;
    g.add(crownPlate);
    const crownLip = new THREE.Mesh(new THREE.BoxGeometry(w * 1.05, 0.022, d * 1.05), mats.brass);
    crownLip.position.y = crownBaseY + 0.064;
    g.add(crownLip);

    const slatCount = 9;
    const diffInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 1.0, d * 0.68), mats.walnut, slatCount);
    const dDummy = new THREE.Object3D();
    for (let i = 0; i < slatCount; i++) {
      const u = i / (slatCount - 1) - 0.5;
      const sh = 0.50 - Math.abs(u) * 0.30;
      dDummy.position.set(u * (w * 0.78), crownBaseY + 0.075 + sh * 0.5, -0.02);
      dDummy.scale.set(1, sh, 1);
      dDummy.updateMatrix();
      diffInst.setMatrixAt(i, dDummy.matrix);
    }
    diffInst.instanceMatrix.needsUpdate = true;
    g.add(diffInst);

    // Rear cast-iron terminal panel
    const back = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, bodyH * 0.70, 0.06), mats.iron);
    back.position.set(0, baseY + bodyH * 0.5, -d * 0.5 - 0.025);
    g.add(back);
    const termPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.04), mats.brass);
    termPlate.position.set(0, baseY + 0.40, -d * 0.5 - 0.06);
    g.add(termPlate);

    // Subtle analog VU column on inner bevel (1 InstancedMesh, 4 restrained bars)
    const vuCount = 4;
    const vuInst = new THREE.InstancedMesh(sharedGeos.vuSegSub, mats.vuBase, vuCount);
    const vDummy = new THREE.Object3D();
    for (let i = 0; i < vuCount; i++) {
      vDummy.position.set(sideSign * (w * 0.415), baseY + 0.58 + i * 0.40, d * 0.5 + 0.066);
      vDummy.updateMatrix();
      vuInst.setMatrixAt(i, vDummy.matrix);
      vuInst.setColorAt(i, new THREE.Color(i < 3 ? 0xd9753d : 0xd8b26e));
    }
    vuInst.instanceMatrix.needsUpdate = true;
    if (vuInst.instanceColor) vuInst.instanceColor.needsUpdate = true;
    g.add(vuInst);
    vuSegments.push({ inst: vuInst, count: vuCount, mode: 'sub' });

    const bolts = new THREE.InstancedMesh(sharedGeos.bolt, mats.brass, boltMatrices.length);
    boltMatrices.forEach((m, idx) => bolts.setMatrixAt(idx, m));
    bolts.instanceMatrix.needsUpdate = true;
    g.add(bolts);

    return {
      group: g,
      spec,
      cones,
      vuSegments,
      tweeterMat: null,
      halfW: w * 0.56,
      halfD: d * 0.56,
      height: crownBaseY + 0.58,
    };
  }
}

/**
 * Main exported builder per SCHEMA.md v2.0.
 */
export function createStageAndVisualizer(THREE, scene, config = {}) {
  const leftSpecs = (config.leftSpeakers || [
    { x: -8.2, y: 0, z: -5.8, yaw: 0.42 },
    { x: -6.8, y: 0, z: -3.0, yaw: 0.50 },
  ]).map((s, idx) => ({ ...s, id: `L${idx}`, side: 'L', role: idx === 0 ? 'main' : 'sub' }));

  const rightSpecs = (config.rightSpeakers || [
    { x: 8.2, y: 0, z: -5.8, yaw: -0.42 },
    { x: 6.8, y: 0, z: -3.0, yaw: -0.50 },
  ]).map((s, idx) => ({ ...s, id: `R${idx}`, side: 'R', role: idx === 0 ? 'main' : 'sub' }));

  const allSpeakers = [...leftSpecs, ...rightSpecs];
  const stageCenter = config.stageCenter || { x: 0, y: 0, z: -6.2 };
  const daisY = 0.20;
  const daisFrontZ = -4.20; // synced with Neon's updated architecture.js (z = -4.15 lip)

  const group = new THREE.Group();
  group.name = 'helium_stage_and_visualizer_v2';
  scene.add(group);

  // Load real CC0 Poly Haven PBR texture sets (gracefully null in headless Node!)
  const loader = typeof THREE.TextureLoader === 'function' && typeof Image !== 'undefined'
    ? new THREE.TextureLoader()
    : null;
  const woodSet = loadPbrSet(THREE, loader, 'wood_table', 1.2, 2.2);
  const leatherSet = loadPbrSet(THREE, loader, 'leather', 1.6, 2.8);
  const ironSet = loadPbrSet(THREE, loader, 'cast_iron', 1.5, 1.5);
  const coneMaps = makeConeTextures(THREE);
  const brassMaps = makeBrushedBrassMaps(THREE);
  const tweeterTex = makeTweeterGrilleTexture(THREE);

  const mats = {
    walnut: new THREE.MeshStandardMaterial({
      color: 0x7c5b44, // warm smoked walnut tint over real wood_table_worn grain
      map: woodSet.map,
      normalMap: woodSet.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: woodSet.roughnessMap,
      roughness: 0.62,
      metalness: 0.05,
    }),
    leather: new THREE.MeshStandardMaterial({
      color: 0x3b3532, // deep espresso-charcoal pebbled leather baffle
      map: leatherSet.map,
      normalMap: leatherSet.normalMap,
      normalScale: new THREE.Vector2(0.90, 0.90),
      roughnessMap: leatherSet.roughnessMap,
      roughness: 0.78,
      metalness: 0.06,
    }),
    iron: new THREE.MeshStandardMaterial({
      color: 0x45464c, // gunmetal cast iron hardware & plinths
      map: ironSet.map,
      normalMap: ironSet.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: ironSet.roughnessMap,
      roughness: 0.56,
      metalness: 0.76,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: 0xd4ad68,
      map: brassMaps.map,
      bumpMap: brassMaps.bumpMap,
      bumpScale: 0.008,
      roughness: 0.28,
      metalness: 0.90,
    }),
    copper: new THREE.MeshStandardMaterial({
      color: 0xc27f54,
      map: brassMaps.map,
      bumpMap: brassMaps.bumpMap,
      bumpScale: 0.006,
      roughness: 0.24,
      metalness: 0.92,
    }),
    cone: new THREE.MeshStandardMaterial({
      color: 0x332f2b,
      map: coneMaps.map,
      bumpMap: coneMaps.bumpMap,
      bumpScale: 0.018,
      roughness: 0.58,
      metalness: 0.22,
      side: THREE.DoubleSide,
    }),
    cavity: new THREE.MeshStandardMaterial({
      color: 0x090808,
      roughness: 0.96,
      metalness: 0.0,
    }),
    tweeter: new THREE.MeshStandardMaterial({
      color: 0xc2b29c,
      map: tweeterTex,
      emissive: 0xc49f68,
      emissiveMap: tweeterTex,
      emissiveIntensity: 0.28,
      roughness: 0.35,
      metalness: 0.45,
    }),
    vuBase: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x1a120c,
      emissiveIntensity: 0.30,
      roughness: 0.32,
    }),
    cable: new THREE.MeshStandardMaterial({
      color: 0x181718,
      map: ironSet.map,
      roughness: 0.78,
      metalness: 0.14,
    }),
  };

  const sharedSpike = new THREE.ConeGeometry(0.055, 0.14, 12);
  sharedSpike.rotateX(Math.PI);
  const makePhasePlug = (r, h) => {
    const g = new THREE.SphereGeometry(r, 20, 14);
    g.scale(1, 1, h / r);
    return g;
  };
  const sharedGeos = {
    spike: sharedSpike,
    bolt: new THREE.CylinderGeometry(0.014, 0.014, 0.022, 6),
    vuSegMain: new THREE.BoxGeometry(0.032, 0.22, 0.026),
    vuSegSub: new THREE.BoxGeometry(0.034, 0.26, 0.026),
    phasePlugSub: makePhasePlug(0.095, 0.075),
    phasePlugMain: makePhasePlug(0.072, 0.058),
    phasePlugMid: makePhasePlug(0.048, 0.038),
  };

  // --- 1. Mount 4 Textured Reference Speaker Towers + Grounded Cables + Colliders ---
  const towers = [];
  const colliders = [];

  for (const spec of allSpeakers) {
    const tower = buildSpeakerTower(THREE, spec, mats, sharedGeos);
    const onDais = spec.z < daisFrontZ && Math.abs(spec.x) < 9.8;
    const baseFloorY = spec.y ? spec.y : (onDais ? daisY : 0.0);
    tower.group.position.set(spec.x, baseFloorY, spec.z);
    tower.group.rotation.y = spec.yaw || 0;
    group.add(tower.group);
    towers.push(tower);

    colliders.push(rotatedBoxCollider(spec.x, spec.z, tower.halfW, tower.halfD, spec.yaw || 0, 0.12));

    // Heavy braided cable snaking quietly along the floor/dais to the rear wall panel
    const cableEndX = spec.side === 'L' ? Math.max(spec.x * 0.62, -5.2) : Math.min(spec.x * 0.62, 5.2);
    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(spec.x, baseFloorY + 0.028, spec.z - 0.35),
      new THREE.Vector3(spec.x * 0.86, daisY + 0.024, (spec.z + stageCenter.z - 1.6) * 0.5),
      new THREE.Vector3(cableEndX, daisY + 0.024, stageCenter.z - 1.6),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 18, 0.028, 8, false), mats.cable));
  }

  // --- 2. Curved Architectural Acoustic Wall Frame (bars-only, zero waveform!) ---
  const arcCenterZ = stageCenter.z + 1.0; // -5.2
  const arcRX = 6.2;
  const arcRZ = 3.6;
  const arcSpan = 1.04;

  // Solid curved cast-iron/walnut base plinth + slim brass datum rails (bottom, center, top cap)
  const buildArcPts = (y, rOffset = 0) => {
    const pts = [];
    for (let i = 0; i <= 32; i++) {
      const a = lerp(-arcSpan, arcSpan, i / 32);
      pts.push(new THREE.Vector3(
        Math.sin(a) * (arcRX + rOffset),
        y,
        arcCenterZ - Math.cos(a) * (arcRZ + rOffset)
      ));
    }
    return new THREE.CatmullRomCurve3(pts);
  };

  group.add(new THREE.Mesh(new THREE.TubeGeometry(buildArcPts(daisY + 0.24), 48, 0.24, 8, false), mats.iron));
  group.add(new THREE.Mesh(new THREE.TubeGeometry(buildArcPts(daisY + 0.49, -0.02), 48, 0.036, 8, false), mats.brass));
  // Subtle slim mid-datum rail (only visible/accented cleanly in `mirror` mode!)
  const midDatumRail = new THREE.Mesh(new THREE.TubeGeometry(buildArcPts(daisY + 2.58, -0.04), 48, 0.022, 8, false), mats.brass);
  midDatumRail.visible = false;
  group.add(midDatumRail);

  colliders.push({
    minX: -5.6,
    maxX: 5.6,
    minZ: arcCenterZ - arcRZ - 0.55,
    maxZ: arcCenterZ - arcRZ * 0.52,
  });

  // --- Mode 'bars' & 'stereo': 64 Vertical Architectural Equalizer Slats + Crisp Peak Caps ---
  const SLAT_COUNT = 64;
  const slatGeo = new THREE.BoxGeometry(0.118, 1.0, 0.095);
  const slatMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x261a12,
    emissiveIntensity: 0.42,
    roughness: 0.34,
    metalness: 0.62,
  });
  const slatMesh = new THREE.InstancedMesh(slatGeo, slatMat, SLAT_COUNT);
  slatMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const slatDummy = new THREE.Object3D();
  const slatBaseY = daisY + 0.51;
  group.add(slatMesh);

  // Subtle brass peak-hold cap chips floating cleanly right above each bar tip in 'bars' mode
  const peakGeo = new THREE.BoxGeometry(0.122, 0.055, 0.10);
  const peakMat = new THREE.MeshStandardMaterial({
    color: 0xf2d194,
    emissive: 0xc9964e,
    emissiveIntensity: 0.48,
    roughness: 0.26,
    metalness: 0.84,
  });
  const peakMesh = new THREE.InstancedMesh(peakGeo, peakMat, SLAT_COUNT);
  peakMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const peakHeights = new Float32Array(SLAT_COUNT).fill(0.8);
  group.add(peakMesh);

  // --- Mode 'slats': Calm Horizontal Backlit Acoustic Louver Strips (16 tiers across the curved wall!) ---
  const LOUVER_ROWS = 14;
  const LOUVER_SEGS = 2; // Left half + Right half per row so stereo balance reads gently!
  const louverGeo = new THREE.BoxGeometry(4.45, 0.16, 0.09);
  const louverMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x241810,
    emissiveIntensity: 0.38,
    roughness: 0.34,
    metalness: 0.62,
  });
  const louverMesh = new THREE.InstancedMesh(louverGeo, louverMat, LOUVER_ROWS * LOUVER_SEGS);
  louverMesh.visible = false;
  group.add(louverMesh);

  // Refined architectural palette (warm bronze-amber -> champagne -> muted slate-blue; zero neon rainbow!)
  const cDarkWood = new THREE.Color(0x28211c);
  const cWarmAmber = new THREE.Color(0xd97d3e);
  const cChampagne = new THREE.Color(0xd8b26e);
  const cSlateBlue = new THREE.Color(0x6c9bc6);
  const slatColor = new THREE.Color();

  // Initialize horizontal louver positions once (symmetric curved left & right wings!)
  const louverDummy = new THREE.Object3D();
  for (let r = 0; r < LOUVER_ROWS; r++) {
    const y = slatBaseY + 0.28 + r * 0.30;
    for (let side = 0; side < LOUVER_SEGS; side++) {
      const s = side === 0 ? -1 : 1;
      const a = s * 0.44;
      louverDummy.position.set(
        Math.sin(a) * arcRX,
        y,
        arcCenterZ - Math.cos(a) * arcRZ
      );
      louverDummy.rotation.set(0, -a * 0.78, 0);
      louverDummy.scale.set(1, 1, 1);
      louverDummy.updateMatrix();
      louverMesh.setMatrixAt(r * LOUVER_SEGS + side, louverDummy.matrix);
      louverMesh.setColorAt(r * LOUVER_SEGS + side, cDarkWood);
    }
  }
  louverMesh.instanceMatrix.needsUpdate = true;
  if (louverMesh.instanceColor) louverMesh.instanceColor.needsUpdate = true;

  // Visualization mode state (SCHEMA v2.0: 'bars' | 'stereo' | 'slats' | 'off')
  let vizMode = 'bars';
  function setVizMode(nextMode) {
    const mapped = nextMode === 'mirror' ? 'stereo' : nextMode === 'columns' ? 'slats' : nextMode;
    const valid = VIZ_MODES.some((m) => m.id === mapped);
    if (!valid) return vizMode;
    vizMode = mapped;
    slatMesh.visible = (vizMode === 'bars' || vizMode === 'stereo');
    peakMesh.visible = (vizMode === 'bars');
    midDatumRail.visible = (vizMode === 'stereo');
    louverMesh.visible = (vizMode === 'slats');
    return vizMode;
  }

  const tmpColor = new THREE.Color();
  const vuLowCol = new THREE.Color(0xd98a4a);
  const vuMidCol = new THREE.Color(0xd8b26e);
  const vuHighCol = new THREE.Color(0x7ea6c8);
  const vuSubCol = new THREE.Color(0xd9753d);

  function update(dt, elapsed, audioState = {}) {
    const t = Number.isFinite(elapsed) ? elapsed : 0;
    if (audioState.vizMode && audioState.vizMode !== vizMode) {
      setVizMode(audioState.vizMode);
    }

    const playing = Boolean(audioState.playing);
    const vizInt = clamp(audioState.vizIntensity ?? 1.0, 0, 1.5);
    const idle = 0.04 + 0.025 * (0.5 + 0.5 * Math.sin(t * 0.95));

    const energy = (playing ? clamp(audioState.energy ?? 0, 0, 1) : idle) * vizInt;
    const bass = (playing ? clamp(audioState.bass ?? 0, 0, 1) : idle * 1.1) * vizInt;
    const mid = (playing ? clamp(audioState.mid ?? 0, 0, 1) : idle * 0.85) * vizInt;
    const treble = (playing ? clamp(audioState.treble ?? 0, 0, 1) : idle * 0.7) * vizInt;
    const beatPulse = (playing ? clamp(audioState.beatPulse ?? 0, 0, 1) : 0) * vizInt;

    const leftLevel = (playing ? clamp(audioState.leftLevel ?? energy, 0, 1) : idle) * vizInt;
    const rightLevel = (playing ? clamp(audioState.rightLevel ?? energy, 0, 1) : idle) * vizInt;
    const leftBass = (playing ? clamp(audioState.leftBass ?? bass, 0, 1) : idle) * vizInt;
    const rightBass = (playing ? clamp(audioState.rightBass ?? bass, 0, 1) : idle) * vizInt;

    const bins = audioState.bins;
    const leftBins = audioState.leftBins;
    const rightBins = audioState.rightBins;

    // 1. Speaker physical driver excursion + restrained VU meter + warm tweeter sheen
    for (const tw of towers) {
      const isLeft = tw.spec.side === 'L';
      const chLevel = isLeft ? leftLevel : rightLevel;
      const chBass = isLeft ? leftBass : rightBass;

      for (const c of tw.cones) {
        const push = c.kind === 'sub'
          ? (chBass * 0.095 + beatPulse * 0.042)
          : c.kind === 'bass'
            ? (chBass * 0.065 + beatPulse * 0.025)
            : (mid * 0.028);
        c.mesh.position.z = c.baseZ + push;
        if (c.plug) c.plug.position.z = c.plugZ + push;
      }

      if (tw.tweeterMat) {
        tw.tweeterMat.emissiveIntensity = 0.14 + treble * 0.88 + mid * 0.16;
      }

      for (const vu of tw.vuSegments) {
        for (let i = 0; i < vu.count; i++) {
          const threshold = (i + 0.5) / vu.count;
          const lit = clamp((chLevel * 1.4 - threshold + 0.12) * 5.0, 0, 1);
          const u = i / Math.max(1, vu.count - 1);
          if (vu.mode === 'main') {
            tmpColor.copy(u < 0.55 ? vuLowCol : u < 0.80 ? vuMidCol : vuHighCol);
          } else {
            tmpColor.copy(i < 3 ? vuSubCol : vuMidCol);
          }
          tmpColor.multiplyScalar(0.14 + lit * 1.25);
          vu.inst.setColorAt(i, tmpColor);
        }
        if (vu.inst.instanceColor) vu.inst.instanceColor.needsUpdate = true;
      }
    }

    // 2. Wall visualizations (SCHEMA v2.0: 'bars' | 'stereo' | 'slats' | 'off'; NO waveform!)
    if (vizMode === 'bars' || vizMode === 'stereo') {
      const half = SLAT_COUNT / 2;
      const peakFall = (dt || 0.016) * 1.45;
      for (let i = 0; i < SLAT_COUNT; i++) {
        const u = i / (SLAT_COUNT - 1);
        const a = lerp(-arcSpan * 0.96, arcSpan * 0.96, u);
        const isLeft = i < half;
        // Symmetrical bass at center, outer treble wings
        const frac = isLeft ? (half - 1 - i) / (half - 1) : (i - half) / (half - 1);
        const srcArr = isLeft ? leftBins : rightBins;

        let mag = 0.14;
        if (playing) {
          const raw = srcArr && srcArr.length ? sampleArr(srcArr, frac) : sampleArr(bins, frac);
          mag = clamp(raw * vizInt + (1 - frac) * bass * 0.18 + 0.05, 0.05, 1.25);
        } else {
          // Calm architectural equalizer silhouette before Play
          mag = 0.18 + 0.14 * (1 - frac) + 0.028 * Math.sin(t * 1.0 - frac * 3.0 + (isLeft ? 0 : 0.4));
        }

        if (vizMode === 'stereo') {
          // Explicit Left (warm amber) vs Right (cool slate-blue/silver) mirrored horizon bars!
          const h = 0.24 + mag * 3.55;
          slatDummy.position.set(
            Math.sin(a) * arcRX,
            slatBaseY + 2.07,
            arcCenterZ - Math.cos(a) * arcRZ
          );
          slatDummy.rotation.set(0, -a * 0.78, 0);
          slatDummy.scale.set(0.86, h, 0.94);
          slatDummy.updateMatrix();
          slatMesh.setMatrixAt(i, slatDummy.matrix);

          if (isLeft) slatColor.copy(cWarmAmber).lerp(cChampagne, frac * 0.45);
          else slatColor.copy(cSlateBlue).lerp(cChampagne, (1 - frac) * 0.22);
          slatColor.multiplyScalar(playing ? (0.34 + mag * 1.15) : (0.30 + mag * 0.65));
          slatMesh.setColorAt(i, slatColor);
        } else {
          // 'bars' (default): clean amber -> champagne -> bronze vertical bars + peak caps!
          const h = 0.42 + mag * 4.15;
          slatDummy.position.set(
            Math.sin(a) * arcRX,
            slatBaseY + h * 0.5,
            arcCenterZ - Math.cos(a) * arcRZ
          );
          slatDummy.rotation.set(0, -a * 0.78, 0);
          slatDummy.scale.set(1.0, h, 1.0 + mag * 0.22);
          slatDummy.updateMatrix();
          slatMesh.setMatrixAt(i, slatDummy.matrix);

          // Update smoothly falling peak-hold brass cap
          peakHeights[i] = Math.max(h + 0.09, peakHeights[i] - peakFall);
          slatDummy.position.y = slatBaseY + peakHeights[i];
          slatDummy.scale.set(1.0, 1.0, 1.0);
          slatDummy.updateMatrix();
          peakMesh.setMatrixAt(i, slatDummy.matrix);

          if (frac < 0.52) slatColor.copy(cWarmAmber).lerp(cChampagne, frac / 0.52);
          else slatColor.copy(cChampagne).lerp(cDarkWood, (frac - 0.52) * 0.65);
          slatColor.multiplyScalar(playing ? (0.32 + mag * 1.18) : (0.30 + mag * 0.68));
          slatMesh.setColorAt(i, slatColor);
        }
      }
      slatMesh.instanceMatrix.needsUpdate = true;
      if (slatMesh.instanceColor) slatMesh.instanceColor.needsUpdate = true;
      if (vizMode === 'bars') peakMesh.instanceMatrix.needsUpdate = true;
      slatMat.emissiveIntensity = 0.16 + energy * 0.68 + beatPulse * 0.28;
    }

    if (vizMode === 'slats') {
      // Horizontal backlit acoustic louvers: Left stack drives Left wing (amber), Right drives Right wing (slate-blue)
      for (let side = 0; side < LOUVER_SEGS; side++) {
        const isLeft = side === 0;
        const chLevel = playing
          ? clamp((isLeft ? leftLevel : rightLevel) * vizInt * 1.38, 0, 1)
          : (0.22 + 0.06 * Math.sin(t * 0.9 + (isLeft ? 0 : 0.7)));
        for (let r = 0; r < LOUVER_ROWS; r++) {
          const threshold = (r + 0.55) / LOUVER_ROWS;
          const lit = clamp((chLevel - threshold + 0.10) * 5.8, 0, 1);
          slatColor.copy(isLeft ? cWarmAmber : cSlateBlue).lerp(cChampagne, r / LOUVER_ROWS * 0.35);
          slatColor.lerp(cDarkWood, 1 - lit).multiplyScalar(0.26 + lit * 1.15);
          louverMesh.setColorAt(r * LOUVER_SEGS + side, slatColor);
        }
      }
      if (louverMesh.instanceColor) louverMesh.instanceColor.needsUpdate = true;
      louverMat.emissiveIntensity = 0.18 + energy * 0.52;
    }
  }

  // Initial pose so first rendered frame is spotless and grounded
  update(0.016, 0, { playing: false, vizIntensity: 1.0 });

  return {
    group,
    colliders,
    update,
    setVizMode,
    getVizMode: () => vizMode,
    getVizModes: () => VIZ_MODES.slice(),
  };
}
