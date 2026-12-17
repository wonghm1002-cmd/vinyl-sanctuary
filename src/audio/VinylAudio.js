export class VinylAudio {
  constructor() {
    this.ctx = null;
    this.analyser = null;
    this.freqData = null;
    this.masterGain = null;

    this.crackleEnabled = false;
    this.rainEnabled = false;
    this.crackleGain = null;
    this.rumbleGain = null;
    this.rainGain = null;

    this.audioEl = null;
    this.mediaSource = null;
    this.mp3InputGain = null;
    this.trackName = '';
    this.isPlayingMp3 = false;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.9;

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 128;
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

    this.masterGain.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);

    this._buildAuthenticVinylSurfaceLoop();
    this._buildNightRainLoop();
    this._buildAnalogMp3MasteringChain();

    if (this.ctx.state !== 'running') {
      this.ctx.resume().catch(() => {});
    }
  }

  _buildAuthenticVinylSurfaceLoop() {
    const rate = this.ctx.sampleRate;
    // Exact 3-revolution loop at 33.33 RPM (~5.4s) so subtle groove cycles feel physically real!
    const durationSec = 5.4;
    const len = Math.floor(rate * durationSec);
    const buf = this.ctx.createBuffer(2, len, rate);

    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);

      // 1. Ultra-quiet warm vinyl groove floor (near-silent, ZERO radio hiss)
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const w = (Math.random() * 2 - 1) * 0.0045;
        lp = lp * 0.85 + w * 0.15;
        d[i] = lp;
      }

      // 2. Sparse microscopic electrostatic ticks & organic dust pops (exponentially decayed impulses)
      const tickCount = 38;
      for (let t = 0; t < tickCount; t++) {
        const pos = Math.floor(Math.random() * (len - 200));
        // Power-law amplitude: most ticks are delicate specks, only ~3-4 are crisp distinct pops
        const amp = Math.pow(Math.random(), 3.6) * 0.68 + 0.03;
        const polarity = Math.random() < 0.5 ? 1 : -1;
        const decaySamples = Math.floor(10 + Math.random() * 42);
        for (let k = 0; k < decaySamples && pos + k < len; k++) {
          const env = Math.exp(-k / (decaySamples * 0.25));
          // Slight damped cartridge ring
          const ring = Math.cos(k * 0.65);
          d[pos + k] += polarity * amp * env * ring;
        }
      }

      // 3. Subtle once-per-revolution (1.8s) tiny groove micro-speck for authentic rotation realism
      const revSamples = Math.floor(rate * 1.8);
      const speckOffset = Math.floor(rate * (0.45 + ch * 0.02));
      for (let rev = 0; rev < 3; rev++) {
        const p = rev * revSamples + speckOffset;
        for (let k = 0; k < 18 && p + k < len; k++) {
          d[p + k] += 0.11 * Math.exp(-k / 4.0) * Math.cos(k * 0.8);
        }
      }
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    // Phono cartridge stylus resonance filter (keeps pops crisp & natural, cuts harsh mid-static)
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1150;

    const shelf = this.ctx.createBiquadFilter();
    shelf.type = 'peaking';
    shelf.frequency.value = 3800;
    shelf.Q.value = 1.2;
    shelf.gain.value = 4.5;

    this.crackleGain = this.ctx.createGain();
    this.crackleGain.gain.value = 0;

    src.connect(hp);
    hp.connect(shelf);
    shelf.connect(this.crackleGain);
    this.crackleGain.connect(this.masterGain);
    src.start();

    // Very subtle low-frequency turntable motor/bearing warm rumble (~55Hz)
    const rumbleOsc = this.ctx.createOscillator();
    rumbleOsc.type = 'sine';
    rumbleOsc.frequency.value = 54;
    this.rumbleGain = this.ctx.createGain();
    this.rumbleGain.gain.value = 0;
    rumbleOsc.connect(this.rumbleGain);
    this.rumbleGain.connect(this.masterGain);
    rumbleOsc.start();
  }

  _buildNightRainLoop() {
    const rate = this.ctx.sampleRate;
    const len = rate * 3;
    const buf = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        d[i] = (b0 + b1 + b2 + white * 0.012) * 0.58;
      }
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1050;

    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;

    src.connect(lp);
    lp.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    src.start();
  }

  _buildAnalogMp3MasteringChain() {
    // Warm tube phono preamp chain for local MP3/FLAC playback:
    // Input -> Warm Bass Shelf -> Tube Soft Saturation -> Analog High Rolloff -> Subtle Wow/Flutter Delay -> Master
    this.mp3InputGain = this.ctx.createGain();
    this.mp3InputGain.gain.value = 1.0;

    const warmLow = this.ctx.createBiquadFilter();
    warmLow.type = 'lowshelf';
    warmLow.frequency.value = 165;
    warmLow.gain.value = 2.8;

    const tubeShaper = this.ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = (i * 2) / 1024 - 1;
      curve[i] = Math.tanh(x * 1.45) / Math.tanh(1.45);
    }
    tubeShaper.curve = curve;
    tubeShaper.oversample = '2x';

    const analogRoll = this.ctx.createBiquadFilter();
    analogRoll.type = 'lowpass';
    analogRoll.frequency.value = 12800;
    analogRoll.Q.value = 0.55;

    // Subtle 33.33 RPM analog Wow & Flutter pitch shimmer
    const wowDelay = this.ctx.createDelay(0.05);
    wowDelay.delayTime.value = 0.012;
    const wowLfo = this.ctx.createOscillator();
    const wowDepth = this.ctx.createGain();
    wowLfo.frequency.value = 0.55;
    wowDepth.gain.value = 0.00065;
    wowLfo.connect(wowDepth);
    wowDepth.connect(wowDelay.delayTime);
    wowLfo.start();

    this.mp3InputGain.connect(warmLow);
    warmLow.connect(tubeShaper);
    tubeShaper.connect(analogRoll);
    analogRoll.connect(wowDelay);
    wowDelay.connect(this.masterGain);
  }

  playNeedleDrop() {
    if (!this.ctx || (!this.crackleEnabled && !this.isPlayingMp3)) return;
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    const now = this.ctx.currentTime;

    // 1. Soft rubber-damped cartridge contact thump ('咚')
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(105, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.085);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);

    // 2. Brief run-in groove diamond stylus catch ('嚓')
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * 0.16);
    const buf = this.ctx.createBuffer(1, len, rate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      d[i] = (Math.random() * 2 - 1) * env * 0.24;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2600;
    bp.Q.value = 1.4;
    src.connect(bp);
    bp.connect(this.masterGain);
    src.start(now + 0.02);
  }

  toggleCrackle() {
    this.init();
    this.crackleEnabled = !this.crackleEnabled;
    const now = this.ctx.currentTime;
    if (this.crackleGain) {
      this.crackleGain.gain.setTargetAtTime(this.crackleEnabled ? 0.58 : 0, now, 0.2);
    }
    if (this.rumbleGain) {
      this.rumbleGain.gain.setTargetAtTime(this.crackleEnabled ? 0.024 : 0, now, 0.25);
    }
    if (this.crackleEnabled) this.playNeedleDrop();
    return this.crackleEnabled;
  }

  toggleRain() {
    this.init();
    this.rainEnabled = !this.rainEnabled;
    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(this.rainEnabled ? 0.34 : 0, this.ctx.currentTime, 0.35);
    }
    return this.rainEnabled;
  }

  loadAudioFile(file, onStateChange) {
    this.init();
    const url = URL.createObjectURL(file);
    this.trackName = file.name.replace(/\.[^/.]+$/, '');

    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.loop = true;
      this.audioEl.crossOrigin = 'anonymous';
      this.mediaSource = this.ctx.createMediaElementSource(this.audioEl);
      this.mediaSource.connect(this.mp3InputGain);
    }

    this.audioEl.src = url;
    this.audioEl.play().then(() => {
      this.isPlayingMp3 = true;
      this.playNeedleDrop();
      onStateChange?.(true, this.trackName);
    }).catch(() => {});
  }

  setPlaying(playing) {
    if (playing) this.playNeedleDrop();
    if (!this.audioEl) return;
    if (playing) {
      this.init();
      this.audioEl.play().catch(() => {});
      this.isPlayingMp3 = true;
    } else {
      this.audioEl.pause();
      this.isPlayingMp3 = false;
    }
  }

  playLampClick() {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.028);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  playCoffeeClink() {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // 柔和陶瓷輕碰＋水滴共鳴
    [1680, 2520].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.015);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.94, now + 0.22);
      g.gain.setValueAtTime(idx === 0 ? 0.09 : 0.045, now + idx * 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.24);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + idx * 0.015);
      osc.stop(now + 0.26);
    });
  }

  getAudioEnergy() {
    if (!this.analyser || !this.freqData) return 0;
    this.analyser.getByteFrequencyData(this.freqData);
    let sum = 0;
    for (let i = 1; i <= 14; i++) sum += this.freqData[i];
    return Math.min(1, (sum / (14 * 255)) * 1.45);
  }
}
