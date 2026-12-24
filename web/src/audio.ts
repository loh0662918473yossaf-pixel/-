import { BLOCK_DEFS, BlockId, BlockSoundType } from './blocks';

/**
 * Full Web Audio synthesizer: tactile surface-dependent foley, weather/day/night ambience,
 * and a gentle procedural pentatonic music loop with independent SFX & Music buses.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private longNoiseBuffer: AudioBuffer | null = null;

  // Ambient continuous nodes
  private dayForestGain: GainNode | null = null;
  private windNightGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private waterGain: GainNode | null = null;
  private ambientStarted = false;

  // Procedural music & cricket timers
  private musicTimer: number | null = null;
  private cricketTimer: number | null = null;
  private musicStep = 0;

  private soundVolume = 0.75;
  private musicVolume = 0.35;
  public muted = false;

  private isNight = false;
  private isRaining = false;

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.sfxGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.sfxGain.connect(this.ctx.destination);
    this.musicGain.connect(this.ctx.destination);
    this.applyVolumes();

    const rate = this.ctx.sampleRate;

    // Short burst noise buffer (0.3s)
    const len = Math.floor(rate * 0.3);
    const buf = this.ctx.createBuffer(1, len, rate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;

    // Looping pink-ish ambient buffer (2.5s)
    const lLen = Math.floor(rate * 2.5);
    const lBuf = this.ctx.createBuffer(1, lLen, rate);
    const ld = lBuf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < lLen; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.95 * b2 + w * 0.048;
      ld[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.05) * 1.4));
    }
    this.longNoiseBuffer = lBuf;

    this.startAmbience();
    this.startMusicLoop();
  }

  public setVolumes(soundVol: number, musicVol: number): void {
    this.soundVolume = Math.max(0, Math.min(1, soundVol));
    this.musicVolume = Math.max(0, Math.min(1, musicVol));
    this.applyVolumes();
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.sfxGain || !this.musicGain) return;
    const t = this.ctx.currentTime;
    const s = this.muted ? 0 : this.soundVolume;
    const m = this.muted ? 0 : this.musicVolume;
    this.sfxGain.gain.setTargetAtTime(s, t, 0.05);
    this.musicGain.gain.setTargetAtTime(m, t, 0.08);
  }

  private startAmbience(): void {
    if (this.ambientStarted || !this.ctx || !this.sfxGain || !this.longNoiseBuffer) return;
    this.ambientStarted = true;

    // Day forest breeze (gentle bandpass whisper)
    const fSrc = this.ctx.createBufferSource();
    fSrc.buffer = this.longNoiseBuffer;
    fSrc.loop = true;
    const fFilter = this.ctx.createBiquadFilter();
    fFilter.type = 'bandpass';
    fFilter.frequency.value = 720;
    fFilter.Q.value = 0.8;
    this.dayForestGain = this.ctx.createGain();
    this.dayForestGain.gain.value = 0.04;
    fSrc.connect(fFilter);
    fFilter.connect(this.dayForestGain);
    this.dayForestGain.connect(this.sfxGain);
    fSrc.start();

    // Night wind (deeper whistling lowpass)
    const wSrc = this.ctx.createBufferSource();
    wSrc.buffer = this.longNoiseBuffer;
    wSrc.loop = true;
    const wFilter = this.ctx.createBiquadFilter();
    wFilter.type = 'bandpass';
    wFilter.frequency.value = 340;
    wFilter.Q.value = 1.4;
    this.windNightGain = this.ctx.createGain();
    this.windNightGain.gain.value = 0.0;
    wSrc.connect(wFilter);
    wFilter.connect(this.windNightGain);
    this.windNightGain.connect(this.sfxGain);
    wSrc.start();

    // Rain patter hiss
    const rSrc = this.ctx.createBufferSource();
    rSrc.buffer = this.longNoiseBuffer;
    rSrc.loop = true;
    const rFilter = this.ctx.createBiquadFilter();
    rFilter.type = 'bandpass';
    rFilter.frequency.value = 1950;
    rFilter.Q.value = 0.45;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0.0;
    rSrc.connect(rFilter);
    rFilter.connect(this.rainGain);
    this.rainGain.connect(this.sfxGain);
    rSrc.start();

    // Soft underwater / stream lap ambience
    const aqSrc = this.ctx.createBufferSource();
    aqSrc.buffer = this.longNoiseBuffer;
    aqSrc.loop = true;
    const aqFilter = this.ctx.createBiquadFilter();
    aqFilter.type = 'lowpass';
    aqFilter.frequency.value = 420;
    aqFilter.Q.value = 1.6;
    this.waterGain = this.ctx.createGain();
    this.waterGain.gain.value = 0.0;
    aqSrc.connect(aqFilter);
    aqFilter.connect(this.waterGain);
    this.waterGain.connect(this.sfxGain);
    aqSrc.start();

    // Occasional distant birdsong by day / soft cricket chirp at night
    this.cricketTimer = window.setInterval(() => {
      if (!this.ctx || !this.sfxGain || this.muted || this.soundVolume < 0.05) return;
      if (document.hidden || this.ctx.state !== 'running') return;
      if (this.isRaining) return;

      const now = this.ctx.currentTime;
      if (this.isNight) {
        if (Math.random() > 0.55) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const f = 3200 + Math.random() * 450;
        osc.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.012, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
        g.gain.linearRampToValueAtTime(0.01, now + 0.11);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.2);
      } else {
        if (Math.random() > 0.35) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const f = 1850 + Math.random() * 650;
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 1.28, now + 0.08);
        osc.frequency.exponentialRampToValueAtTime(f * 0.92, now + 0.16);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.016, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.2);
      }
    }, 2800);
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    // Calm major-pentatonic voxel-sandbox piano/celesta notes (Hz)
    const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
    const pattern = [0, 2, 4, 3, 5, 4, 2, 1, 0, 3, 6, 4, 2, 5, 3, 0];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.muted || this.musicVolume < 0.02) return;
      if (document.hidden || this.ctx.state !== 'running') return;

      const idx = pattern[this.musicStep % pattern.length];
      this.musicStep++;
      const freq = scale[idx] * (this.isNight ? 0.75 : 1.0);
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const harm = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      harm.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      harm.frequency.setValueAtTime(freq * 2, now);

      const hg = this.ctx.createGain();
      hg.gain.value = 0.08;

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.085, now + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 2.4);

      osc.connect(g);
      harm.connect(hg);
      hg.connect(g);
      g.connect(this.musicGain);

      osc.start(now);
      harm.start(now);
      osc.stop(now + 2.5);
      harm.stop(now + 2.5);

      // Subtle warm bass pad every 4 notes
      if (this.musicStep % 4 === 1) {
        const bass = this.ctx.createOscillator();
        const bg = this.ctx.createGain();
        bass.type = 'sine';
        bass.frequency.setValueAtTime(freq * 0.5, now);
        bg.gain.setValueAtTime(0.0001, now);
        bg.gain.linearRampToValueAtTime(0.06, now + 0.4);
        bg.gain.exponentialRampToValueAtTime(0.0008, now + 4.4);
        bass.connect(bg);
        bg.connect(this.musicGain);
        bass.start(now);
        bass.stop(now + 4.6);
      }
    }, 2400);
  }

  public updateEnvironment(nightFactor: number, raining: boolean, inGame: boolean, inWater = false): void {
    this.isNight = nightFactor > 0.55;
    this.isRaining = raining;
    if (!this.ctx || !this.dayForestGain || !this.windNightGain || !this.rainGain) return;
    const t = this.ctx.currentTime;
    if (!inGame) {
      this.dayForestGain.gain.setTargetAtTime(0.015, t, 0.4);
      this.windNightGain.gain.setTargetAtTime(0.0, t, 0.4);
      this.rainGain.gain.setTargetAtTime(0.0, t, 0.4);
      this.waterGain?.gain.setTargetAtTime(0.0, t, 0.4);
      return;
    }
    this.dayForestGain.gain.setTargetAtTime(Math.max(0.01, (1 - nightFactor) * 0.048), t, 0.5);
    this.windNightGain.gain.setTargetAtTime(0.01 + nightFactor * 0.055, t, 0.5);
    this.rainGain.gain.setTargetAtTime(raining ? 0.085 : 0.0, t, 0.35);
    this.waterGain?.gain.setTargetAtTime(inWater ? 0.095 : 0.0, t, 0.3);
  }

  public dispose(): void {
    if (this.musicTimer !== null) clearInterval(this.musicTimer);
    if (this.cricketTimer !== null) clearInterval(this.cricketTimer);
    this.musicTimer = null;
    this.cricketTimer = null;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }

  private soundParams(soundType: BlockSoundType | undefined): {
    freq: number;
    filterType: BiquadFilterType;
    peak: number;
    thud: number;
  } {
    switch (soundType) {
      case 'stone':
        return { freq: 1450, filterType: 'bandpass', peak: 0.18, thud: 135 };
      case 'wood':
        return { freq: 680, filterType: 'bandpass', peak: 0.17, thud: 112 };
      case 'sand':
        return { freq: 2250, filterType: 'highpass', peak: 0.1, thud: 80 };
      case 'snow':
        return { freq: 1750, filterType: 'bandpass', peak: 0.09, thud: 72 };
      case 'wool':
        return { freq: 420, filterType: 'lowpass', peak: 0.09, thud: 64 };
      case 'glass':
        return { freq: 3600, filterType: 'highpass', peak: 0.17, thud: 360 };
      case 'water':
        return { freq: 860, filterType: 'lowpass', peak: 0.14, thud: 190 };
      case 'dirt':
        return { freq: 720, filterType: 'lowpass', peak: 0.13, thud: 95 };
      default:
        return { freq: 820, filterType: 'lowpass', peak: 0.12, thud: 98 };
    }
  }

  public playBreak(blockId: BlockId): void {
    if (this.muted || !this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const params = this.soundParams(BLOCK_DEFS[blockId]?.soundType);
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = params.filterType;
    filter.frequency.setValueAtTime(params.freq * (0.9 + Math.random() * 0.24), now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(params.peak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.15);

    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = params.filterType === 'highpass' ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(params.thud, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, params.thud * 0.42), now + 0.085);
    og.gain.setValueAtTime(0.11, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(og);
    og.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playPlace(blockId: BlockId): void {
    if (this.muted || !this.ctx || !this.sfxGain) return;
    const st = BLOCK_DEFS[blockId]?.soundType;
    const params = this.soundParams(st);
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = st === 'glass' ? 'sine' : 'triangle';
    const base =
      st === 'stone' ? 225 : st === 'wood' ? 175 : st === 'glass' ? 620 : st === 'water' ? 280 : st === 'wool' ? 115 : 150;
    osc.frequency.setValueAtTime(base * (0.94 + Math.random() * 0.14), now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.55, now + 0.075);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.085);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = params.filterType;
      filter.frequency.setValueAtTime(params.freq * (0.92 + Math.random() * 0.16), now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(params.peak * 0.42, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      src.connect(filter);
      filter.connect(ng);
      ng.connect(this.sfxGain);
      src.start(now);
      src.stop(now + 0.06);
    }
  }

  public playStep(blockId: BlockId): void {
    if (this.muted || !this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const st = BLOCK_DEFS[blockId]?.soundType;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = st === 'stone' || st === 'wood' ? 'bandpass' : 'lowpass';
    const f =
      st === 'stone'
        ? 1180
        : st === 'wood'
        ? 640
        : st === 'sand'
        ? 1850
        : st === 'snow'
        ? 1500
        : st === 'wool'
        ? 360
        : st === 'water'
        ? 780
        : 620;
    filter.frequency.setValueAtTime(f * (0.88 + Math.random() * 0.24), now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(st === 'wool' ? 0.032 : st === 'stone' ? 0.062 : 0.048, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.075);
  }

  public playJump(): void {
    if (this.muted || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.09);
    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playLand(fallSpeed: number): void {
    if (this.muted || !this.ctx || !this.sfxGain) return;
    const intensity = Math.min(1, Math.max(0.2, (fallSpeed - 3.5) / 14));
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    gain.gain.setValueAtTime(0.14 * intensity, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playSplash(): void {
    if (this.muted || !this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.24);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.28);
  }

  public playPickup(): void {
    if (this.muted || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(990, now + 0.065);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  public playSwordSwing(): void {
    if (this.muted || !this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.13);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.15);
  }

  public playHit(): void {
    if (this.muted || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.09);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playHurt(): void {
    if (this.muted || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(185, now);
    osc.frequency.exponentialRampToValueAtTime(72, now + 0.18);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playEat(): void {
    if (this.muted || !this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const start = now + i * 0.09;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1150 + i * 240;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.1, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.065);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      src.start(start);
      src.stop(start + 0.07);
    }
  }

  public playSelect(): void {
    if (this.muted || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(430, now + 0.035);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  public playClick(): void {
    if (this.muted || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(490, now + 0.04);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playCraft(): void {
    if (this.muted || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25].forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  public playInventoryOpen(): void {
    if (this.muted || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.085);
    g.gain.setValueAtTime(0.075, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playInventoryClose(): void {
    if (this.muted || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.08);
    g.gain.setValueAtTime(0.068, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.095);
  }
}
