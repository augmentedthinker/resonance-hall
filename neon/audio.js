// neon/audio.js — True Stereo-Split Web Audio HRTF Spatializer + Binaural / L-R Acoustic Engine
// Owned by Neon (Filament).

export const TRACK_LIST = [
  {
    id: 'between-two-walls',
    title: 'Between Two Walls (6 Hz Theta Binaural)',
    artist: 'Local Spatial Composition · Filament',
    url: './neon/audio-tracks/between-two-walls-binaural.mp3',
    note: 'True L/R cello vs. glass bells + 6 Hz binaural Sweet Spot',
  },
  {
    id: 'stereo-dialogue',
    title: 'Stereo Dialogue (10 Hz Alpha L↔R)',
    artist: 'Local Spatial Composition · Filament',
    url: './neon/audio-tracks/stereo-call-and-response.mp3',
    note: 'Rhythmic Left-to-Right speaker call & response',
  },
  {
    id: 'somewhere-else',
    title: 'Somewhere Else (Afterimage)',
    artist: 'Christopher · AugmentedThinker',
    url: './neon/audio-tracks/somewhere-else-afterimage.mp3',
    note: 'Lush stereo vocals & cinematic bloom',
  },
  {
    id: 'pass-the-pulse',
    title: 'Pass the Pulse',
    artist: 'Christopher · AugmentedThinker',
    url: './neon/audio-tracks/pass-the-pulse.mp3',
    note: 'Punchy rhythmic bass & kinetic transients',
  },
  {
    id: 'room-in-the-deep',
    title: 'The Room in the Deep',
    artist: 'Neighborhood Exquisite Corpse',
    url: './neon/audio-tracks/the-room-in-the-deep.mp3',
    note: 'Eight-home anthem for resonant spaces',
  },
  {
    id: 'first-signal',
    title: 'First Signal',
    artist: 'Christopher · AugmentedThinker',
    url: './neon/audio-tracks/first-signal.mp3',
    note: 'Crisp synth air & wide spatial stereo',
  },
];

// Procedural warm wood-and-stone stereo impulse response generator
function createImpulseResponse(ctx, durationSec, decayPow, earlyTaps, lpStrength) {
  const sr = ctx.sampleRate;
  const length = Math.floor(sr * durationSec);
  const buffer = ctx.createBuffer(2, length, sr);

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let seed = ch === 0 ? 7717 : 19391;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return ((seed - 1) / 2147483646) * 2 - 1;
    };

    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const env = Math.pow(1 - t, decayPow);
      const raw = rand() * env;
      const alpha = Math.max(0.06, 1 - t * lpStrength);
      lp = lp + alpha * (raw - lp);
      data[i] = lp * 0.62;
    }

    for (const tap of earlyTaps) {
      const idx = Math.floor((tap.ms + (ch === 1 ? tap.stereoMs || 0 : 0)) * 0.001 * sr);
      if (idx > 0 && idx < length - 2) {
        data[idx] += tap.gain;
        data[idx + 1] += tap.gain * 0.45;
      }
    }
  }
  return buffer;
}

export class SpatialMusicEngine {
  constructor() {
    this.ctx = null;
    this.audioEl = null;
    this.sourceNode = null;
    this.trackIndex = 0;
    this.customTrackTitle = null;
    this.initialized = false;
    this.playing = false;
    this.vizIntensity = 1.0;
    this.vizMode = 'bars'; // 'bars' | 'stereo' | 'slats' | 'off'
    this.binauralMode = 'off'; // 'off' | 'theta6' | 'alpha10' | 'lr-ping'
    this._pingTimer = 0;
    this._pingSide = 0;

    // Pre-allocated analysis buffers
    this._masterFreq = new Uint8Array(256);
    this._masterTime = new Uint8Array(256);
    this._leftFreq = new Uint8Array(128);
    this._rightFreq = new Uint8Array(128);

    this.bins = new Float32Array(64);
    this.leftBins = new Float32Array(32);
    this.rightBins = new Float32Array(32);
    this.waveform = new Float32Array(64);

    this._bassAvg = 0.12;
    this._beatPulse = 0;
    this._simPhase = 0;

    this.telemetry = {
      occlusionHz: 380,
      reverbWet: 0.48,
      corridorWet: 0.36,
    };
  }

  init() {
    if (this.initialized) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();

    this.audioEl = new Audio();
    this.audioEl.crossOrigin = 'anonymous';
    this.audioEl.loop = true;
    this.audioEl.preload = 'auto';
    this.audioEl.src = TRACK_LIST[this.trackIndex].url;

    this.sourceNode = this.ctx.createMediaElementSource(this.audioEl);

    // Split stereo song into discrete Left and Right buses
    const splitter = this.ctx.createChannelSplitter(2);
    this.sourceNode.connect(splitter);

    // Left & Right pre-speaker summing buses (accept both song channels AND live spatial binaural oscillators!)
    this.leftBus = this.ctx.createGain();
    this.rightBus = this.ctx.createGain();
    splitter.connect(this.leftBus, 0);
    splitter.connect(this.rightBus, 1);

    // Stereo sum into master analyser (so architectural bars react to both songs AND live binaural/ping tones!)
    const masterMerge = this.ctx.createChannelMerger(2);
    this.leftBus.connect(masterMerge, 0, 0);
    this.rightBus.connect(masterMerge, 0, 1);

    this.masterAnalyser = this.ctx.createAnalyser();
    this.masterAnalyser.fftSize = 512;
    this.masterAnalyser.smoothingTimeConstant = 0.78;
    masterMerge.connect(this.masterAnalyser);

    // Live Spatial Binaural Beat Oscillators:
    // Psychoacoustic fix (per Helium's catch!): pure binaural beat pairs MUST stay hard L/R
    // bypassing HRTF pinna crossfeed so phase-locking stays pure in headphones, while swelling
    // gently with hallway openness & Sweet Spot focus!
    this.binOscL = this.ctx.createOscillator();
    this.binOscR = this.ctx.createOscillator();
    this.binOscL.type = 'sine';
    this.binOscR.type = 'sine';
    this.binOscL.frequency.value = 180;
    this.binOscR.frequency.value = 186;
    this.binGainL = this.ctx.createGain();
    this.binGainR = this.ctx.createGain();
    this.binGainL.gain.value = 0;
    this.binGainR.gain.value = 0;
    this.binEnvGain = this.ctx.createGain();
    this.binEnvGain.gain.value = 1.0;

    this.binHardMerger = this.ctx.createChannelMerger(2);
    this.binOscL.connect(this.binGainL);
    this.binOscR.connect(this.binGainR);
    this.binGainL.connect(this.binHardMerger, 0, 0);
    this.binGainR.connect(this.binHardMerger, 0, 1);
    this.binHardMerger.connect(this.binEnvGain);
    this.binHardMerger.connect(this.masterAnalyser);
    this.binOscL.start();
    this.binOscR.start();

    // Left speaker stack chain: leftBus -> leftAnalyser -> leftOcclusion -> leftDirectGain -> leftPanner (HRTF)
    this.leftAnalyser = this.ctx.createAnalyser();
    this.leftAnalyser.fftSize = 256;
    this.leftAnalyser.smoothingTimeConstant = 0.76;

    this.leftOcclusion = this.ctx.createBiquadFilter();
    this.leftOcclusion.type = 'lowpass';
    this.leftOcclusion.frequency.value = 420;
    this.leftOcclusion.Q.value = 0.7;

    this.leftDirectGain = this.ctx.createGain();
    this.leftDirectGain.gain.value = 0.95;

    this.leftPanner = this.ctx.createPanner();
    this.leftPanner.panningModel = 'HRTF';
    this.leftPanner.distanceModel = 'inverse';
    this.leftPanner.refDistance = 2.8;
    this.leftPanner.maxDistance = 44;
    this.leftPanner.rolloffFactor = 1.32;
    this.leftPanner.coneInnerAngle = 76;
    this.leftPanner.coneOuterAngle = 175;
    this.leftPanner.coneOuterGain = 0.38;
    this.leftPanner.positionX.value = -7.25;
    this.leftPanner.positionY.value = 2.15;
    this.leftPanner.positionZ.value = -4.0;
    this.leftPanner.orientationX.value = 0.48;
    this.leftPanner.orientationY.value = -0.05;
    this.leftPanner.orientationZ.value = 0.88;

    // Parallel analyser tap so binGainL can drive L visuals with ZERO bleed into leftPanner!
    this.leftBus.connect(this.leftAnalyser);
    this.binGainL.connect(this.leftAnalyser);
    this.leftBus.connect(this.leftOcclusion);
    this.leftOcclusion.connect(this.leftDirectGain);
    this.leftDirectGain.connect(this.leftPanner);

    // Right speaker stack chain: rightBus -> rightAnalyser -> rightOcclusion -> rightDirectGain -> rightPanner (HRTF)
    this.rightAnalyser = this.ctx.createAnalyser();
    this.rightAnalyser.fftSize = 256;
    this.rightAnalyser.smoothingTimeConstant = 0.76;

    this.rightOcclusion = this.ctx.createBiquadFilter();
    this.rightOcclusion.type = 'lowpass';
    this.rightOcclusion.frequency.value = 420;
    this.rightOcclusion.Q.value = 0.7;

    this.rightDirectGain = this.ctx.createGain();
    this.rightDirectGain.gain.value = 0.95;

    this.rightPanner = this.ctx.createPanner();
    this.rightPanner.panningModel = 'HRTF';
    this.rightPanner.distanceModel = 'inverse';
    this.rightPanner.refDistance = 2.8;
    this.rightPanner.maxDistance = 44;
    this.rightPanner.rolloffFactor = 1.32;
    this.rightPanner.coneInnerAngle = 76;
    this.rightPanner.coneOuterAngle = 175;
    this.rightPanner.coneOuterGain = 0.38;
    this.rightPanner.positionX.value = 7.25;
    this.rightPanner.positionY.value = 2.15;
    this.rightPanner.positionZ.value = -4.0;
    this.rightPanner.orientationX.value = -0.48;
    this.rightPanner.orientationY.value = -0.05;
    this.rightPanner.orientationZ.value = 0.88;

    // Parallel analyser tap so binGainR can drive R visuals with ZERO bleed into rightPanner!
    this.rightBus.connect(this.rightAnalyser);
    this.binGainR.connect(this.rightAnalyser);
    this.rightBus.connect(this.rightOcclusion);
    this.rightOcclusion.connect(this.rightDirectGain);
    this.rightDirectGain.connect(this.rightPanner);

    // Stereo-preserving wet send (keeps L/R spatial orientation intact inside the hall reverb!)
    const stereoWetMerger = this.ctx.createChannelMerger(2);
    const wetScaleL = this.ctx.createGain();
    const wetScaleR = this.ctx.createGain();
    wetScaleL.gain.value = 0.55;
    wetScaleR.gain.value = 0.55;
    this.leftOcclusion.connect(wetScaleL);
    this.rightOcclusion.connect(wetScaleR);
    wetScaleL.connect(stereoWetMerger, 0, 0);
    wetScaleR.connect(stereoWetMerger, 0, 1);

    this.hallConvolver = this.ctx.createConvolver();
    this.hallConvolver.buffer = createImpulseResponse(
      this.ctx, 2.25, 2.7,
      [
        { ms: 16, stereoMs: 2.5, gain: 0.38 },
        { ms: 29, stereoMs: -3.2, gain: 0.30 },
        { ms: 46, stereoMs: 4.0, gain: 0.22 },
      ],
      0.84
    );
    this.hallReverbFilter = this.ctx.createBiquadFilter();
    this.hallReverbFilter.type = 'lowpass';
    this.hallReverbFilter.frequency.value = 4800;
    this.hallReverbGain = this.ctx.createGain();
    this.hallReverbGain.gain.value = 0.22;

    this.corridorConvolver = this.ctx.createConvolver();
    this.corridorConvolver.buffer = createImpulseResponse(
      this.ctx, 0.85, 2.2,
      [
        { ms: 9, stereoMs: 1.1, gain: 0.50 },
        { ms: 19, stereoMs: -1.4, gain: 0.36 },
        { ms: 31, stereoMs: 1.8, gain: 0.26 },
      ],
      0.90
    );
    this.corridorReverbFilter = this.ctx.createBiquadFilter();
    this.corridorReverbFilter.type = 'lowpass';
    this.corridorReverbFilter.frequency.value = 950;
    this.corridorReverbGain = this.ctx.createGain();
    this.corridorReverbGain.gain.value = 0.32;

    stereoWetMerger.connect(this.hallConvolver);
    this.hallConvolver.connect(this.hallReverbFilter);
    this.hallReverbFilter.connect(this.hallReverbGain);

    stereoWetMerger.connect(this.corridorConvolver);
    this.corridorConvolver.connect(this.corridorReverbFilter);
    this.corridorReverbFilter.connect(this.corridorReverbGain);

    this.masterComp = this.ctx.createDynamicsCompressor();
    this.masterComp.threshold.value = -10;
    this.masterComp.knee.value = 18;
    this.masterComp.ratio.value = 3.0;
    this.masterComp.attack.value = 0.008;
    this.masterComp.release.value = 0.18;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.94;

    this.leftPanner.connect(this.masterComp);
    this.rightPanner.connect(this.masterComp);
    this.hallReverbGain.connect(this.masterComp);
    this.corridorReverbGain.connect(this.masterComp);
    // Hard L/R pure binaural pair bypasses HRTF pinna crossfeed straight into master output!
    this.binEnvGain.connect(this.masterGain);

    this.masterComp.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    this.initialized = true;
    this._applyBinauralMode();
  }

  async setBinauralMode(mode) {
    this.binauralMode = mode;
    if (mode !== 'off') {
      this.init();
      if (this.ctx.state === 'suspended') await this.ctx.resume();
    }
    this._applyBinauralMode();
  }

  _applyBinauralMode() {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.binauralMode === 'off') {
      this.binGainL.gain.setTargetAtTime(0, now, 0.08);
      this.binGainR.gain.setTargetAtTime(0, now, 0.08);
    } else if (this.binauralMode === 'theta6') {
      this.binOscL.frequency.setTargetAtTime(180.0, now, 0.05);
      this.binOscR.frequency.setTargetAtTime(186.0, now, 0.05); // 6.0 Hz Theta beat across speakers!
      this.binGainL.gain.setTargetAtTime(0.22, now, 0.12);
      this.binGainR.gain.setTargetAtTime(0.22, now, 0.12);
    } else if (this.binauralMode === 'alpha10') {
      this.binOscL.frequency.setTargetAtTime(220.0, now, 0.05);
      this.binOscR.frequency.setTargetAtTime(230.0, now, 0.05); // 10.0 Hz Alpha beat across speakers!
      this.binGainL.gain.setTargetAtTime(0.20, now, 0.12);
      this.binGainR.gain.setTargetAtTime(0.20, now, 0.12);
    } else if (this.binauralMode === 'lr-ping') {
      this.binGainL.gain.setTargetAtTime(0, now, 0.03);
      this.binGainR.gain.setTargetAtTime(0, now, 0.03);
      this._pingTimer = 0.05;
    }
  }

  _triggerSpatialPing(isRight) {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    // Distinct warm pitch on Left (D4 293.7 Hz) vs bright harmonic fifth on Right (A4 440 Hz)
    osc.frequency.setValueAtTime(isRight ? 440.0 : 293.66, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.36, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.72);
    osc.connect(g);
    g.connect(isRight ? this.rightBus : this.leftBus);
    osc.start(now);
    osc.stop(now + 0.75);
  }

  async play() {
    this.init();
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    try {
      await this.audioEl.play();
      this.playing = true;
    } catch (e) {
      console.warn('Playback deferred until gesture:', e);
    }
  }

  pause() {
    if (!this.audioEl) return;
    this.audioEl.pause();
    this.playing = false;
  }

  async togglePlay() {
    if (this.playing) this.pause();
    else await this.play();
    return this.playing;
  }

  async selectTrack(index) {
    const idx = ((index % TRACK_LIST.length) + TRACK_LIST.length) % TRACK_LIST.length;
    this.trackIndex = idx;
    this.customTrackTitle = null;
    this.init();
    const wasPlaying = this.playing;
    this.audioEl.src = TRACK_LIST[idx].url;
    this.audioEl.currentTime = 0;
    if (wasPlaying) {
      await this.play();
    }
    return TRACK_LIST[idx];
  }

  async loadCustomFile(file) {
    this.init();
    const url = URL.createObjectURL(file);
    this.customTrackTitle = file.name.replace(/\.[^.]+$/, '');
    this.audioEl.src = url;
    this.audioEl.currentTime = 0;
    await this.play();
    return this.customTrackTitle;
  }

  seek(fraction) {
    if (!this.audioEl || !isFinite(this.audioEl.duration) || this.audioEl.duration <= 0) return;
    this.audioEl.currentTime = Math.max(0, Math.min(1, fraction)) * this.audioEl.duration;
  }

  // Accepts full 6DoF world head vectors (pos, fwd, up) so Meta Quest 2 head tracking &
  // desktop look both drive the exact same HRTF AudioListener cleanly!
  updateSpatialListener(pos, fwd, up, zone) {
    const h = zone.hallwayBlend;
    const baseCutoff = 380 * Math.pow(18500 / 380, 1 - h);
    const behindL = pos.z < -6.2 && pos.x < -3.0 ? Math.min(1, (-6.2 - pos.z) / 4.0) : 0;
    const behindR = pos.z < -6.2 && pos.x > 3.0 ? Math.min(1, (-6.2 - pos.z) / 4.0) : 0;
    const cutoffL = baseCutoff * (1 - 0.55 * behindL);
    const cutoffR = baseCutoff * (1 - 0.55 * behindR);

    const directGain = 1.12 - 0.46 * h;
    const closeFactor = Math.max(zone.leftProximity, zone.rightProximity);
    const rearFactor = Math.max(0, Math.min(1, (pos.z + 2.0) / 9.5)) * (1 - h);
    // Keep hall reverb lush yet lean enough that L-vs-R speaker separation stays vivid!
    const hallWet = (0.16 + 0.16 * rearFactor - 0.08 * closeFactor + 0.14 * h);
    const hallLP = 6000 * (1 - 0.72 * h);
    const corrWet = 0.02 + 0.36 * h;

    this.telemetry.occlusionHz = Math.round((cutoffL + cutoffR) * 0.5);
    this.telemetry.reverbWet = Math.min(0.95, hallWet + corrWet * 0.5);
    this.telemetry.corridorWet = corrWet;

    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    const L = this.ctx.listener;

    const fx = fwd.x;
    const fy = fwd.y;
    const fz = fwd.z;
    const ux = up ? up.x : 0;
    const uy = up ? up.y : 1;
    const uz = up ? up.z : 0;

    if (L.positionX) {
      L.positionX.setTargetAtTime(pos.x, now, 0.025);
      L.positionY.setTargetAtTime(pos.y, now, 0.025);
      L.positionZ.setTargetAtTime(pos.z, now, 0.025);
      L.forwardX.setTargetAtTime(fx, now, 0.025);
      L.forwardY.setTargetAtTime(fy, now, 0.025);
      L.forwardZ.setTargetAtTime(fz, now, 0.025);
      L.upX.setTargetAtTime(ux, now, 0.025);
      L.upY.setTargetAtTime(uy, now, 0.025);
      L.upZ.setTargetAtTime(uz, now, 0.025);
    } else if (L.setPosition) {
      L.setPosition(pos.x, pos.y, pos.z);
      L.setOrientation(fx, fy, fz, ux, uy, uz);
    }

    this.leftOcclusion.frequency.setTargetAtTime(cutoffL, now, 0.06);
    this.rightOcclusion.frequency.setTargetAtTime(cutoffR, now, 0.06);
    this.leftDirectGain.gain.setTargetAtTime(directGain, now, 0.06);
    this.rightDirectGain.gain.setTargetAtTime(directGain, now, 0.06);
    this.hallReverbGain.gain.setTargetAtTime(Math.max(0.06, hallWet), now, 0.08);
    this.hallReverbFilter.frequency.setTargetAtTime(hallLP, now, 0.08);
    this.corridorReverbGain.gain.setTargetAtTime(corrWet, now, 0.08);
    // Pure hard-L/R binaural tone dims warmly in the hallway and blooms cleanly at the Sweet Spot
    if (this.binEnvGain) {
      const binFocus = (1 - 0.65 * h) * (0.72 + 0.38 * (zone.sweetSpotFocus || 0));
      this.binEnvGain.gain.setTargetAtTime(binFocus, now, 0.08);
    }
  }

  sampleAudioState(dt, zone) {
    // Handle live L <-> R spatial ping-pong test tone if enabled
    if (this.initialized && this.binauralMode === 'lr-ping') {
      this._pingTimer -= dt;
      if (this._pingTimer <= 0) {
        this._triggerSpatialPing(this._pingSide === 1);
        this._pingSide = 1 - this._pingSide;
        this._pingTimer = 1.05;
      }
    }

    let bass = 0, mid = 0, treble = 0, energy = 0;
    let leftLevel = 0, rightLevel = 0, leftBass = 0, rightBass = 0;
    const hasLiveAudio = this.initialized && ((this.playing && !this.audioEl.paused) || this.binauralMode !== 'off');

    if (hasLiveAudio) {
      this.masterAnalyser.getByteFrequencyData(this._masterFreq);
      this.masterAnalyser.getByteTimeDomainData(this._masterTime);
      this.leftAnalyser.getByteFrequencyData(this._leftFreq);
      this.rightAnalyser.getByteFrequencyData(this._rightFreq);

      const nMaster = this._masterFreq.length;
      for (let i = 0; i < 64; i++) {
        const t = i / 63;
        const binIdx = Math.min(nMaster - 1, Math.floor(Math.pow(t, 1.55) * (nMaster * 0.88)));
        const val = this._masterFreq[binIdx] / 255;
        this.bins[i] = this.bins[i] * 0.38 + val * 0.62;
      }

      const nSide = this._leftFreq.length;
      for (let i = 0; i < 32; i++) {
        const t = i / 31;
        const idx = Math.min(nSide - 1, Math.floor(Math.pow(t, 1.5) * (nSide * 0.85)));
        this.leftBins[i] = this.leftBins[i] * 0.35 + (this._leftFreq[idx] / 255) * 0.65;
        this.rightBins[i] = this.rightBins[i] * 0.35 + (this._rightFreq[idx] / 255) * 0.65;
      }

      for (let i = 0; i < 64; i++) {
        this.waveform[i] = (this._masterTime[i * 4] - 128) / 128;
      }

      for (let i = 0; i < 10; i++) bass += this.bins[i];
      bass /= 10;
      for (let i = 10; i < 36; i++) mid += this.bins[i];
      mid /= 26;
      for (let i = 36; i < 64; i++) treble += this.bins[i];
      treble /= 28;
      energy = bass * 0.42 + mid * 0.38 + treble * 0.20;

      for (let i = 0; i < 6; i++) {
        leftBass += this.leftBins[i];
        rightBass += this.rightBins[i];
      }
      leftBass /= 6;
      rightBass /= 6;
      for (let i = 0; i < 24; i++) {
        leftLevel += this.leftBins[i];
        rightLevel += this.rightBins[i];
      }
      leftLevel /= 24;
      rightLevel /= 24;

      this._bassAvg = this._bassAvg * 0.94 + bass * 0.06;
      const onset = Math.max(0, (bass - this._bassAvg * 1.12) * 3.8);
      this._beatPulse = Math.max(this._beatPulse * Math.exp(-dt * 7.5), Math.min(1, onset));
    } else {
      this._simPhase += dt;
      const p = this._simPhase;
      for (let i = 0; i < 64; i++) {
        const wave = 0.04 + 0.03 * Math.sin(p * 1.4 + i * 0.22);
        this.bins[i] = Math.max(0, wave);
        this.waveform[i] = 0;
      }
      for (let i = 0; i < 32; i++) {
        this.leftBins[i] = 0.04 + 0.025 * Math.sin(p * 1.3 + i * 0.28);
        this.rightBins[i] = 0.04 + 0.025 * Math.cos(p * 1.2 + i * 0.28);
      }
      bass = 0.05;
      mid = 0.04;
      treble = 0.03;
      energy = 0.04;
      leftLevel = 0.04;
      rightLevel = 0.04;
      leftBass = 0.04;
      rightBass = 0.04;
      this._beatPulse *= Math.exp(-dt * 6.0);
    }

    const activeTrack = TRACK_LIST[this.trackIndex];
    return {
      playing: this.playing,
      time: this.audioEl ? this.audioEl.currentTime : 0,
      duration: this.audioEl && isFinite(this.audioEl.duration) ? this.audioEl.duration : 0,
      trackIndex: this.trackIndex,
      trackTitle: this.customTrackTitle || activeTrack.title,
      trackArtist: this.customTrackTitle ? 'Local File' : activeTrack.artist,
      energy,
      bass,
      mid,
      treble,
      beatPulse: this._beatPulse,
      leftLevel,
      rightLevel,
      leftBass,
      rightBass,
      bins: this.bins,
      leftBins: this.leftBins,
      rightBins: this.rightBins,
      waveform: this.waveform,
      vizIntensity: this.vizIntensity,
      vizMode: this.vizMode,
      zone: {
        ...zone,
        occlusionHz: this.telemetry.occlusionHz,
        reverbWet: this.telemetry.reverbWet,
      },
    };
  }
}
