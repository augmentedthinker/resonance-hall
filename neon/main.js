// neon/main.js — Resonance Hall · Step Into the Music (Desktop, Mobile, Xbox & Meta Quest 2 WebXR)
// Assembler & Point: Neon (Filament) · Collaborator: Helium (Atrium)

import * as THREE from '../lib/three.module.min.js';
import { createHallArchitecture } from './architecture.js';
import { SpatialMusicEngine, TRACK_LIST } from './audio.js';

const STAGE_CONFIG = {
  leftSpeakers: [
    { x: -8.3, y: 0, z: -5.8, yaw: 0.42 },
    { x: -6.2, y: 0, z: -2.25, yaw: 0.52 },
  ],
  rightSpeakers: [
    { x: 8.3, y: 0, z: -5.8, yaw: -0.42 },
    { x: 6.2, y: 0, z: -2.25, yaw: -0.52 },
  ],
  stageCenter: { x: 0, y: 0, z: -6.2 },
  sweetSpot: { x: 0, y: 0, z: 1.0 },
  hallHeight: 11.2,
};

const BOOKMARKS = [
  { id: 'hallway', label: '1 · Hallway Start', x: 0, z: 19.6, yaw: 0, pitch: 0.02 },
  { id: 'threshold', label: '2 · Threshold', x: 0, z: 7.4, yaw: 0, pitch: 0.06 },
  { id: 'sweetspot', label: '3 · Sweet Spot', x: 0, z: 2.2, yaw: 0, pitch: 0.09 },
  { id: 'leftstack', label: '4 · Left Stack', x: -4.2, z: -1.4, yaw: 0.52, pitch: 0.08 },
  { id: 'rightstack', label: '5 · Right Stack', x: 4.2, z: -1.4, yaw: -0.52, pitch: 0.08 },
];

const VIZ_MODES = ['bars', 'stereo', 'slats', 'off'];
const BINAURAL_MODES = ['off', 'theta6', 'alpha10', 'lr-ping'];
const BINAURAL_LABELS = {
  off: 'Off',
  theta6: '6 Hz Theta',
  alpha10: '10 Hz Alpha',
  'lr-ping': 'L ↔ R Ping',
};

// ---------------------------------------------------------------------------
// DOM References
// ---------------------------------------------------------------------------
const canvas = document.getElementById('stage-canvas');
const startOverlay = document.getElementById('start-overlay');
const btnEnter = document.getElementById('btn-enter');
const btnEnterVrHero = document.getElementById('btn-enter-vr-hero');
const btnEnterVrBar = document.getElementById('btn-enter-vr-bar');
const backLink = document.querySelector('.back-link');
const btnPlay = document.getElementById('btn-play');
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');
const trackSelect = document.getElementById('track-select');
const binauralSelect = document.getElementById('binaural-select');
const vizModeSelect = document.getElementById('viz-mode-select');
const customFileInput = document.getElementById('custom-audio');
const progressBar = document.getElementById('progress-bar');
const progressFill = document.getElementById('progress-fill');
const timeDisplay = document.getElementById('time-display');
const vizSlider = document.getElementById('viz-slider');
const bookmarkStrip = document.getElementById('bookmark-strip');
const hudZone = document.getElementById('hud-zone');
const hudCutoff = document.getElementById('hud-cutoff');
const hudReverb = document.getElementById('hud-reverb');
const hudFps = document.getElementById('hud-fps');
const hudCollab = document.getElementById('hud-collab');
const meterL = document.getElementById('meter-l');
const meterR = document.getElementById('meter-r');
const btnToggleHud = document.getElementById('btn-toggle-hud');
const controlDeck = document.getElementById('control-deck');
const touchControls = document.getElementById('touch-controls');

// Hide local Window Artifacts back-link & redundant Quest URL note when running standalone on GitHub Pages
if (location.hostname.endsWith('github.io')) {
  if (backLink) backLink.style.display = 'none';
  const qNote = document.getElementById('quest-link-note');
  if (qNote) qNote.style.display = 'none';
}

// Populate track dropdown
TRACK_LIST.forEach((t, idx) => {
  const opt = document.createElement('option');
  opt.value = String(idx);
  opt.textContent = `${t.title} — ${t.note}`;
  trackSelect.appendChild(opt);
});

// Populate position jump bookmarks
BOOKMARKS.forEach((b, idx) => {
  const btn = document.createElement('button');
  btn.className = 'pill-btn' + (idx === 0 ? ' active' : '');
  btn.textContent = b.label;
  btn.dataset.bookmark = b.id;
  btn.addEventListener('click', () => teleportTo(idx));
  bookmarkStrip.appendChild(btn);
});

// ---------------------------------------------------------------------------
// Three.js WebGL2 + WebXR Renderer & Camera Rig
// ---------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.xr.setFramebufferScaleFactor(1.0);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090b10);
scene.fog = new THREE.FogExp2(0x0b0d14, 0.0175);

const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.08, 80);
camera.rotation.order = 'YXZ';

// Player Rig carries the camera + VR controllers so WebXR 6DoF head tracking layers cleanly
const playerRig = new THREE.Group();
playerRig.name = 'PlayerRig';
playerRig.add(camera);
scene.add(playerRig);

// Build Neon's Architecture & Spatial Audio Engine
const arch = createHallArchitecture(THREE, scene);
const audio = new SpatialMusicEngine();

// ---------------------------------------------------------------------------
// Meta Quest 2 WebXR Controllers & Diegetic Left-Wrist Status Plaque
// ---------------------------------------------------------------------------
const xrControllers = [renderer.xr.getController(0), renderer.xr.getController(1)];
const xrGrips = [renderer.xr.getControllerGrip(0), renderer.xr.getControllerGrip(1)];
xrControllers.forEach((c) => playerRig.add(c));
xrGrips.forEach((g) => playerRig.add(g));

// Subtle architectural brass controller markers (visible only while in VR)
const vrHandsGroup = new THREE.Group();
vrHandsGroup.visible = false;
const matBrassHand = new THREE.MeshStandardMaterial({ color: 0xd4ad6a, roughness: 0.3, metalness: 0.85 });
const matGripBody = new THREE.MeshStandardMaterial({ color: 0x1b1918, roughness: 0.55, metalness: 0.25 });

xrGrips.forEach((grip) => {
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.11, 12), matGripBody);
  hilt.rotation.x = Math.PI * 0.35;
  hilt.position.set(0, -0.02, 0.03);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.004, 8, 24), matBrassHand);
  ring.position.set(0, 0.01, -0.015);
  const holder = new THREE.Group();
  holder.add(hilt, ring);
  grip.add(holder);
});

// Diegetic Left-Wrist Status & Controls Plaque (attached to controller 0 — lift wrist to read in Quest 2!)
const wristCanvas = document.createElement('canvas');
wristCanvas.width = 512;
wristCanvas.height = 256;
const wristCtx = wristCanvas.getContext('2d');
const wristTex = new THREE.CanvasTexture(wristCanvas);
wristTex.colorSpace = THREE.SRGBColorSpace;

const wristCard = new THREE.Mesh(
  new THREE.PlaneGeometry(0.22, 0.11),
  new THREE.MeshBasicMaterial({ map: wristTex, transparent: true, opacity: 0.94, side: THREE.DoubleSide })
);
// Positioned softly above/inward on the left wrist when holding Touch controller
wristCard.position.set(0.02, 0.085, -0.04);
wristCard.rotation.set(-0.55, 0.25, 0.08);
wristCard.visible = false;
xrGrips[0].add(wristCard);

function drawWristPlaque(audioState) {
  const ctx = wristCtx;
  const w = 512, h = 256;
  ctx.clearRect(0, 0, w, h);

  // Dark brushed slate card with brass border
  ctx.fillStyle = 'rgba(13, 15, 22, 0.92)';
  ctx.strokeStyle = 'rgba(216, 178, 110, 0.72)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(6, 6, w - 12, h - 12, 18);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#e5ba73';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText(`RESONANCE HALL  ·  ${audioState.zone.name.toUpperCase()}`, 24, 38);

  ctx.fillStyle = '#f8f2e7';
  ctx.font = '600 24px Georgia, serif';
  const title = (audioState.trackTitle || '').slice(0, 34);
  ctx.fillText((audioState.playing ? '▶ ' : '❚❚ ') + title, 24, 78);

  const hz = audioState.zone.occlusionHz;
  const hzStr = hz >= 1000 ? `${(hz / 1000).toFixed(1)} kHz` : `${hz} Hz`;
  const wetStr = `${Math.round(audioState.zone.reverbWet * 100)}%`;
  const toneStr = BINAURAL_LABELS[audio.binauralMode] || 'Off';

  ctx.fillStyle = '#cfd6e2';
  ctx.font = '500 19px system-ui, sans-serif';
  ctx.fillText(`Filter: ${hzStr}   ·   Room Wet: ${wetStr}`, 24, 116);
  ctx.fillText(`Viz: ${audio.vizMode.toUpperCase()}   ·   Tone: ${toneStr}`, 24, 146);

  // Controls guide
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(24, 166); ctx.lineTo(w - 24, 166); ctx.stroke();

  ctx.fillStyle = '#9aa6b8';
  ctx.font = '500 16px system-ui, sans-serif';
  ctx.fillText('L-Stick: Walk   ·   R-Stick: 30° Snap Turn', 24, 196);
  ctx.fillText('A / Trigger: Play   ·   B: Viz Mode   ·   X: Next Song', 24, 222);
  ctx.fillText('Y: Spatial Tone   ·   L-Grip: Jump Spot', 24, 244);

  wristTex.needsUpdate = true;
}

// Track WebXR session support and button state
let activeXrSession = null;
let xrSupported = false;

function updateVrButtons() {
  const inVr = Boolean(activeXrSession);
  const label = inVr ? 'Exit VR' : '🥽 Enter VR (Quest 2)';
  if (btnEnterVrHero) {
    btnEnterVrHero.textContent = label;
    btnEnterVrHero.hidden = !xrSupported;
  }
  if (btnEnterVrBar) {
    btnEnterVrBar.textContent = inVr ? 'Exit VR' : (xrSupported ? '🥽 Enter VR' : 'VR Ready');
    btnEnterVrBar.disabled = !xrSupported && !inVr;
    btnEnterVrBar.title = xrSupported
      ? 'Launch Meta Quest 2 WebXR immersive-vr session'
      : 'Open this link in Meta Quest 2 Browser to enter immersive 6DoF WebXR';
  }
}

if (navigator.xr && typeof navigator.xr.isSessionSupported === 'function') {
  navigator.xr.isSessionSupported('immersive-vr')
    .then((ok) => {
      xrSupported = Boolean(ok);
      updateVrButtons();
    })
    .catch(() => {
      xrSupported = false;
      updateVrButtons();
    });
} else {
  updateVrButtons();
}

async function toggleVrSession() {
  if (activeXrSession) {
    await activeXrSession.end();
    return;
  }
  if (!navigator.xr || !xrSupported) return;

  // Unlock & start Web Audio cleanly inside the user click gesture BEFORE entering VR!
  startOverlay.classList.add('hidden');
  audio.init();
  if (audio.ctx.state === 'suspended') {
    await audio.ctx.resume().catch(() => {});
  }
  if (!audio.playing) {
    audio.play().then(() => {
      btnPlay.textContent = audio.playing ? '❚❚ Pause' : '▶ Play';
      btnPlay.classList.toggle('playing', audio.playing);
    });
  }

  try {
    const session = await navigator.xr.requestSession('immersive-vr', {
      optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
    });
    activeXrSession = session;
    session.addEventListener('end', () => {
      activeXrSession = null;
      wristCard.visible = false;
      vrHandsGroup.visible = false;
      // Restore clean flat camera orientation upon exiting VR
      camera.position.set(0, EYE_HEIGHT, 0);
      camera.rotation.set(player.pitch, 0, 0);
      updateVrButtons();
    });

    await renderer.xr.setSession(session);
    // Align VR rig cleanly at player's current room position with 0 vertical camera offset (local-floor supplies real height!)
    camera.position.set(0, 0, 0);
    camera.rotation.set(0, 0, 0);
    wristCard.visible = true;
    vrHandsGroup.visible = true;
    updateVrButtons();
  } catch (err) {
    console.warn('WebXR session start failed:', err);
  }
}

btnEnterVrHero?.addEventListener('click', toggleVrSession);
btnEnterVrBar?.addEventListener('click', toggleVrSession);

// Attach wrist card to whichever controller reports 'left' handedness once connected
xrControllers.forEach((ctrl, i) => {
  ctrl.addEventListener('connected', (ev) => {
    if (ev.data && ev.data.handedness === 'left') {
      xrGrips[i].add(wristCard);
    }
  });
});

// ---------------------------------------------------------------------------
// Dynamic Partner Loader (Playbook rule: check helium/READY.json first)
// ---------------------------------------------------------------------------
let stageViz = null;
let speakerColliders = [];
let activeVizSource = 'loading';

async function loadStageAndVisualizer() {
  let loadedHelium = false;
  try {
    const res = await fetch('./helium/READY.json', { cache: 'no-store' });
    if (res.ok) {
      const manifest = await res.json();
      const modPath = manifest.module || './helium/stage_and_viz.js';
      const resolvedUrl = new URL(modPath, window.location.href);
      resolvedUrl.searchParams.set('v', String(manifest.version || Date.now()));
      const mod = await import(/* @vite-ignore */ resolvedUrl.href);
      if (typeof mod.createStageAndVisualizer === 'function') {
        stageViz = mod.createStageAndVisualizer(THREE, scene, STAGE_CONFIG);
        speakerColliders = Array.isArray(stageViz.colliders) ? stageViz.colliders : [];
        loadedHelium = true;
        activeVizSource = `Helium (${manifest.model || 'Atrium'})`;
        hudCollab.textContent = `Stage & Viz: Helium · Atrium (${manifest.version || '2.0'})`;
      }
    }
  } catch (err) {
    console.warn('Helium module load notice, falling back cleanly:', err);
  }

  if (!loadedHelium) {
    const fb = await import('../fallback/stage_and_viz.js');
    stageViz = fb.createStageAndVisualizer(THREE, scene, STAGE_CONFIG);
    speakerColliders = Array.isArray(stageViz.colliders) ? stageViz.colliders : [];
    activeVizSource = 'Neon Fallback';
    hudCollab.textContent = 'Stage & Viz: Neon Fallback';
  }
}

// ---------------------------------------------------------------------------
// First-Person Navigation State (Desktop + Mobile + Xbox + Meta Quest 2 Touch)
// ---------------------------------------------------------------------------
const EYE_HEIGHT = 1.66;
let currentBookmarkIdx = 0;

const player = {
  pos: new THREE.Vector3(0, 0, 19.6), // Ground XZ position (Y tracks floor/dais elevation)
  vel: new THREE.Vector3(),
  yaw: 0,
  pitch: 0.02,
  bobPhase: 0,
};

function teleportTo(idx) {
  const safeIdx = ((idx % BOOKMARKS.length) + BOOKMARKS.length) % BOOKMARKS.length;
  currentBookmarkIdx = safeIdx;
  const b = BOOKMARKS[safeIdx];
  player.pos.set(b.x, 0, b.z);
  player.yaw = b.yaw;
  player.pitch = b.pitch;
  player.vel.set(0, 0, 0);
  document.querySelectorAll('[data-bookmark]').forEach((el, i) => {
    el.classList.toggle('active', i === safeIdx);
  });
}

function cycleVizMode() {
  const next = VIZ_MODES[(VIZ_MODES.indexOf(audio.vizMode) + 1) % VIZ_MODES.length];
  audio.vizMode = next;
  if (vizModeSelect) vizModeSelect.value = next;
}

async function cycleBinauralMode() {
  const next = BINAURAL_MODES[(BINAURAL_MODES.indexOf(audio.binauralMode) + 1) % BINAURAL_MODES.length];
  await audio.setBinauralMode(next);
  if (binauralSelect) binauralSelect.value = next;
}

// Expose test/debug hook for Chromium verification & inspection
window.__RESONANCE_HALL__ = {
  teleportTo,
  setVizMode: (m) => {
    audio.vizMode = m;
    if (vizModeSelect) vizModeSelect.value = m;
  },
  getState: () => ({
    pos: { x: +player.pos.x.toFixed(2), y: +(player.pos.y + EYE_HEIGHT).toFixed(2), z: +player.pos.z.toFixed(2) },
    yaw: +player.yaw.toFixed(3),
    zone: arch.getAcousticZone(player.pos),
    vizSource: activeVizSource,
    vizMode: audio.vizMode,
    xrSupported,
    inVr: Boolean(renderer.xr.isPresenting),
    drawCalls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
  }),
};

const keys = new Set();
window.addEventListener('keydown', (e) => {
  if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
  keys.add(e.code);
  if (e.code === 'Space') {
    e.preventDefault();
    togglePlayback();
  } else if (e.code === 'KeyV') {
    cycleVizMode();
  } else if (e.code >= 'Digit1' && e.code <= 'Digit5') {
    teleportTo(Number(e.code.slice(5)) - 1);
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

// Mouse drag look + optional double-click pointer lock
let dragging = false;
let lastMouseX = 0;
let lastMouseY = 0;

canvas.addEventListener('pointerdown', (e) => {
  dragging = true;
  lastMouseX = e.clientX;
  lastMouseY = e.clientY;
  canvas.setPointerCapture?.(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (document.pointerLockElement === canvas) {
    player.yaw -= e.movementX * 0.0022;
    player.pitch = Math.max(-0.95, Math.min(1.05, player.pitch - e.movementY * 0.0022));
    return;
  }
  if (!dragging) return;
  const dx = e.clientX - lastMouseX;
  const dy = e.clientY - lastMouseY;
  lastMouseX = e.clientX;
  lastMouseY = e.clientY;
  player.yaw -= dx * 0.0042;
  player.pitch = Math.max(-0.95, Math.min(1.05, player.pitch - dy * 0.0036));
});
canvas.addEventListener('pointerup', () => { dragging = false; });
canvas.addEventListener('pointercancel', () => { dragging = false; });
canvas.addEventListener('dblclick', () => {
  if (document.pointerLockElement === canvas) document.exitPointerLock?.();
  else canvas.requestPointerLock?.();
});

// Touch movement buttons on mobile
const touchInput = { fwd: 0, right: 0 };
if (touchControls) {
  touchControls.querySelectorAll('[data-move]').forEach((btn) => {
    const dir = btn.dataset.move;
    const setVal = (on) => {
      if (dir === 'fwd') touchInput.fwd = on ? 1 : 0;
      if (dir === 'back') touchInput.fwd = on ? -1 : 0;
      if (dir === 'left') touchInput.right = on ? -1 : 0;
      if (dir === 'right') touchInput.right = on ? 1 : 0;
    };
    btn.addEventListener('pointerdown', (e) => { e.stopPropagation(); setVal(true); });
    btn.addEventListener('pointerup', () => setVal(false));
    btn.addEventListener('pointerleave', () => setVal(false));
    btn.addEventListener('pointercancel', () => setVal(false));
  });
}

// ---------------------------------------------------------------------------
// UI Actions
// ---------------------------------------------------------------------------
async function togglePlayback() {
  const isPlaying = await audio.togglePlay();
  btnPlay.textContent = isPlaying ? '❚❚ Pause' : '▶ Play';
  btnPlay.classList.toggle('playing', isPlaying);
}

btnEnter.addEventListener('click', async () => {
  startOverlay.classList.add('hidden');
  await audio.play();
  btnPlay.textContent = audio.playing ? '❚❚ Pause' : '▶ Play';
  btnPlay.classList.toggle('playing', audio.playing);
});

btnPlay.addEventListener('click', togglePlayback);
btnPrev.addEventListener('click', async () => {
  await audio.selectTrack(audio.trackIndex - 1);
  trackSelect.value = String(audio.trackIndex);
});
btnNext.addEventListener('click', async () => {
  await audio.selectTrack(audio.trackIndex + 1);
  trackSelect.value = String(audio.trackIndex);
});
trackSelect.addEventListener('change', async () => {
  await audio.selectTrack(Number(trackSelect.value));
});
binauralSelect?.addEventListener('change', async () => {
  await audio.setBinauralMode(binauralSelect.value);
});
vizModeSelect?.addEventListener('change', () => {
  audio.vizMode = vizModeSelect.value;
});
customFileInput.addEventListener('change', async (e) => {
  const f = e.target.files?.[0];
  if (!f) return;
  await audio.loadCustomFile(f);
  btnPlay.textContent = '❚❚ Pause';
  btnPlay.classList.add('playing');
});
progressBar.addEventListener('click', (e) => {
  const rect = progressBar.getBoundingClientRect();
  audio.seek((e.clientX - rect.left) / rect.width);
});
vizSlider.addEventListener('input', () => {
  audio.vizIntensity = Number(vizSlider.value);
});
btnToggleHud.addEventListener('click', () => {
  const collapsed = controlDeck.classList.toggle('compact');
  document.body.classList.toggle('hud-compact', collapsed);
  btnToggleHud.textContent = collapsed ? 'Show Controls' : 'Hide Controls';
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function formatTime(sec) {
  if (!isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

// ---------------------------------------------------------------------------
// Pre-allocated Scratch Vectors & XR Input Edge Latches
// ---------------------------------------------------------------------------
const _headPos = new THREE.Vector3();
const _headFwd = new THREE.Vector3();
const _headUp = new THREE.Vector3();
const _headQuat = new THREE.Quaternion();
const _flatFwd = new THREE.Vector3();
const _flatRight = new THREE.Vector3();

let lastNow = performance.now();
let elapsed = 0;
let fpsAccum = 0;
let fpsFrames = 0;
let lastHudUpdate = 0;
let lastWristUpdate = 0;
let prevGpA = false;
let xrSnapArmed = true;
const xrBtnPrev = { rTrig: false, rA: false, rB: false, lX: false, lY: false, lGrip: false };

function pollQuestControllers(dt) {
  const session = renderer.xr.getSession();
  if (!session) return { fwd: 0, right: 0 };

  let fwd = 0;
  let right = 0;
  const dz = (v) => (Math.abs(v) > 0.16 ? v : 0);

  for (const src of session.inputSources) {
    const gp = src.gamepad;
    if (!gp) continue;
    const ax = gp.axes || [];
    const btns = gp.buttons || [];
    // Quest Touch thumbstick lives on axes[2], axes[3] (fallback axes[0], axes[1])
    const sx = ax.length >= 4 ? ax[2] : (ax[0] || 0);
    const sy = ax.length >= 4 ? ax[3] : (ax[1] || 0);

    if (src.handedness === 'left') {
      right += dz(sx);
      fwd -= dz(sy);

      const xDown = Boolean(btns[4]?.pressed);
      const yDown = Boolean(btns[5]?.pressed);
      const gripDown = Boolean(btns[1]?.pressed);
      if (xDown && !xrBtnPrev.lX) {
        audio.selectTrack(audio.trackIndex + 1).then(() => {
          trackSelect.value = String(audio.trackIndex);
        });
      }
      if (yDown && !xrBtnPrev.lY) {
        cycleBinauralMode();
      }
      if (gripDown && !xrBtnPrev.lGrip) {
        teleportTo(currentBookmarkIdx + 1);
      }
      xrBtnPrev.lX = xDown;
      xrBtnPrev.lY = yDown;
      xrBtnPrev.lGrip = gripDown;
    } else if (src.handedness === 'right') {
      // Comfort 30-degree snap turn with clean deadzone hysteresis
      if (Math.abs(sx) > 0.62 && xrSnapArmed) {
        player.yaw -= Math.sign(sx) * (Math.PI / 6);
        xrSnapArmed = false;
      } else if (Math.abs(sx) < 0.25) {
        xrSnapArmed = true;
      }

      const trigDown = Boolean(btns[0]?.pressed);
      const aDown = Boolean(btns[4]?.pressed);
      const bDown = Boolean(btns[5]?.pressed);
      if ((aDown && !xrBtnPrev.rA) || (trigDown && !xrBtnPrev.rTrig)) {
        togglePlayback();
      }
      if (bDown && !xrBtnPrev.rB) {
        cycleVizMode();
      }
      xrBtnPrev.rTrig = trigDown;
      xrBtnPrev.rA = aDown;
      xrBtnPrev.rB = bDown;
    }
  }
  return { fwd, right };
}

// ---------------------------------------------------------------------------
// Main Render Loop (renderer.setAnimationLoop required for Meta Quest 2 WebXR!)
// ---------------------------------------------------------------------------
function animate(now) {
  const rawElapsedMs = Math.max(0.1, now - lastNow);
  lastNow = now;
  fpsAccum += rawElapsedMs;
  fpsFrames++;
  if (fpsAccum >= 500) {
    const avgMs = fpsAccum / fpsFrames;
    const fps = 1000 / avgMs;
    hudFps.textContent = `${fps.toFixed(1)} fps (${avgMs.toFixed(1)} ms)`;
    fpsAccum = 0;
    fpsFrames = 0;
  }

  const dt = Math.min(0.05, rawElapsedMs * 0.001);
  elapsed += dt;
  const inVr = renderer.xr.isPresenting;

  // Read keyboard + touch + Xbox Gamepad + Quest 2 Touch Controllers
  let moveFwd = touchInput.fwd;
  let moveRight = touchInput.right;

  if (inVr) {
    const xrMove = pollQuestControllers(dt);
    moveFwd += xrMove.fwd;
    moveRight += xrMove.right;
  } else {
    if (keys.has('KeyW') || keys.has('ArrowUp')) moveFwd += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) moveFwd -= 1;
    if (keys.has('KeyD')) moveRight += 1;
    if (keys.has('KeyA')) moveRight -= 1;
    if (keys.has('ArrowLeft') || keys.has('KeyQ')) player.yaw += 1.65 * dt;
    if (keys.has('ArrowRight') || keys.has('KeyE')) player.yaw -= 1.65 * dt;

    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = pads && pads[0];
    if (gp) {
      const dz = (v) => (Math.abs(v) > 0.14 ? v : 0);
      moveRight += dz(gp.axes[0] || 0);
      moveFwd -= dz(gp.axes[1] || 0);
      player.yaw -= dz(gp.axes[2] || 0) * 2.1 * dt;
      player.pitch = Math.max(-0.95, Math.min(1.05, player.pitch - dz(gp.axes[3] || 0) * 1.5 * dt));
      const aPressed = Boolean(gp.buttons[0]?.pressed);
      if (aPressed && !prevGpA) togglePlayback();
      prevGpA = aPressed;
    }
  }

  // Smooth locomotion (in VR, walk along head gaze direction projected onto XZ!)
  const len = Math.hypot(moveFwd, moveRight);
  const baseSpeed = inVr ? 3.2 : ((keys.has('ShiftLeft') || keys.has('ShiftRight')) ? 6.2 : 3.9);
  let targetVx = 0;
  let targetVz = 0;

  if (len > 0.01) {
    const nf = moveFwd / Math.max(1, len);
    const nr = moveRight / Math.max(1, len);

    if (inVr) {
      const xrCam = renderer.xr.getCamera();
      xrCam.getWorldDirection(_flatFwd);
      _flatFwd.y = 0;
      if (_flatFwd.lengthSq() < 1e-4) _flatFwd.set(0, 0, -1);
      _flatFwd.normalize();
      _flatRight.set(-_flatFwd.z, 0, _flatFwd.x);
      targetVx = (_flatFwd.x * nf + _flatRight.x * nr) * baseSpeed;
      targetVz = (_flatFwd.z * nf + _flatRight.z * nr) * baseSpeed;
    } else {
      const sinY = Math.sin(player.yaw);
      const cosY = Math.cos(player.yaw);
      targetVx = (-sinY * nf + cosY * nr) * baseSpeed;
      targetVz = (-cosY * nf - sinY * nr) * baseSpeed;
    }
  }

  const accel = 1 - Math.exp(-dt * 11);
  player.vel.x += (targetVx - player.vel.x) * accel;
  player.vel.z += (targetVz - player.vel.z) * accel;
  player.pos.x += player.vel.x * dt;
  player.pos.z += player.vel.z * dt;

  const floorY = arch.clampPlayerPosition(player.pos, speakerColliders);
  player.pos.y += (floorY - player.pos.y) * Math.min(1, dt * 14);

  // Apply pose to PlayerRig (and flat eye-height/pitch when outside VR)
  playerRig.position.set(player.pos.x, player.pos.y, player.pos.z);
  playerRig.rotation.y = player.yaw;

  if (!inVr) {
    const moveSpeed = Math.hypot(player.vel.x, player.vel.z);
    if (moveSpeed > 0.25) player.bobPhase += dt * (4.8 + moveSpeed * 1.1);
    const bob = moveSpeed > 0.25 ? Math.sin(player.bobPhase) * 0.026 : 0;
    camera.position.set(0, EYE_HEIGHT + bob, 0);
    camera.rotation.set(player.pitch, 0, 0);
  }

  // Extract TRUE 6DoF world head pose for HRTF spatial audio (tracks physical Quest 2 head turns & steps!)
  playerRig.updateMatrixWorld(true);
  const activeCam = inVr ? renderer.xr.getCamera() : camera;
  activeCam.getWorldPosition(_headPos);
  activeCam.getWorldDirection(_headFwd);
  activeCam.getWorldQuaternion(_headQuat);
  _headUp.set(0, 1, 0).applyQuaternion(_headQuat).normalize();

  const zone = arch.getAcousticZone(_headPos);
  audio.updateSpatialListener(_headPos, _headFwd, _headUp, zone);
  const audioState = audio.sampleAudioState(dt, zone);

  // Update architecture + Helium's 3D speaker & wall visualizer
  arch.update(dt, elapsed, audioState);
  if (stageViz && typeof stageViz.update === 'function') {
    stageViz.update(dt, elapsed, audioState);
  }

  renderer.render(scene, camera);

  // Update diegetic VR wrist plaque at ~4 Hz while in headset
  if (inVr && now - lastWristUpdate > 240) {
    lastWristUpdate = now;
    drawWristPlaque(audioState);
  }

  // Update 2D DOM HUD at ~12 Hz when on desktop/mobile
  if (!inVr && now - lastHudUpdate > 80) {
    lastHudUpdate = now;
    hudZone.textContent = zone.name;
    const hz = audioState.zone.occlusionHz;
    hudCutoff.textContent = hz >= 1000 ? `${(hz / 1000).toFixed(1)} kHz` : `${hz} Hz`;
    hudReverb.textContent = `${Math.round(audioState.zone.reverbWet * 100)}%`;

    meterL.style.width = `${Math.min(100, Math.round(audioState.leftLevel * 125))}%`;
    meterR.style.width = `${Math.min(100, Math.round(audioState.rightLevel * 125))}%`;

    if (audioState.duration > 0) {
      progressFill.style.width = `${(audioState.time / audioState.duration) * 100}%`;
      timeDisplay.textContent = `${formatTime(audioState.time)} / ${formatTime(audioState.duration)}`;
    }
  }
}

// Boot sequence: load partner module then start WebXR-compatible animation loop
await loadStageAndVisualizer();
renderer.setAnimationLoop(animate);
