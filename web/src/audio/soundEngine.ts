import { store } from '../state/store';

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private lastCollisionMs = 0;

  private ensureContext(): AudioContext | null {
    if (!store.getState().soundEnabled) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock(): void {
    this.ensureContext();
  }

  playWoodClack(intensity = 0.6, pitchScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.min(0.45, Math.max(0.05, intensity * 0.35));

    // Warm hollow wood sine
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = (240 + Math.random() * 40) * pitchScale;
    osc.frequency.setValueAtTime(baseFreq * 1.35, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.72, now + 0.085);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);

    // Subtle crisp tap transient
    const bufSize = Math.floor(ctx.sampleRate * 0.02);
    const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100 * pitchScale;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(vol * 0.4, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
  }

  playMarimba(noteIndex = 0, volume = 0.28): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freq = PENTATONIC[((noteIndex % PENTATONIC.length) + PENTATONIC.length) % PENTATONIC.length];

    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();
    const overGain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2.0, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    overGain.gain.setValueAtTime(volume * 0.25, now);
    overGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 0.45);
    overtone.stop(now + 0.15);
  }

  playPop(pitchScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280 * pitchScale, now);
    osc.frequency.exponentialRampToValueAtTime(640 * pitchScale, now + 0.065);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playSnap(): void {
    this.playWoodClack(0.75, 1.35);
    this.playMarimba(4, 0.18);
  }

  playBubble(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const startF = 340 + Math.random() * 140;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(startF * 2.1, now + 0.11);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playSplash(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.22);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(380, now + 0.2);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  playRainDrop(): void {
    this.playMarimba(Math.floor(Math.random() * PENTATONIC.length), 0.08);
  }

  playCarHorn(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.14].forEach((offset) => {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const g = ctx.createGain();
      o1.type = 'sawtooth';
      o2.type = 'triangle';
      o1.frequency.setValueAtTime(392, now + offset);
      o2.frequency.setValueAtTime(493.88, now + offset);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1100;
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(0.14, now + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.11);
      o1.connect(filter);
      o2.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      o1.start(now + offset);
      o2.start(now + offset);
      o1.stop(now + offset + 0.12);
      o2.stop(now + offset + 0.12);
    });
  }

  playTrainWhistle(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.26].forEach((offset, idx) => {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const g = ctx.createGain();
      o1.type = 'triangle';
      o2.type = 'sine';
      o1.frequency.setValueAtTime(idx === 0 ? 523.25 : 493.88, now + offset);
      o2.frequency.setValueAtTime(idx === 0 ? 659.25 : 622.25, now + offset);
      const dur = idx === 0 ? 0.2 : 0.35;
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(0.18, now + offset + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      o1.connect(g);
      o2.connect(g);
      g.connect(ctx.destination);
      o1.start(now + offset);
      o2.start(now + offset);
      o1.stop(now + offset + dur + 0.02);
      o2.stop(now + offset + dur + 0.02);
    });
  }

  playFireSiren(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.linearRampToValueAtTime(780, now + 0.22);
    osc.frequency.linearRampToValueAtTime(520, now + 0.44);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  playRocketLaunch(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.9);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(260, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + 0.7);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(now);
  }

  playDinoRoar(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.35);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 540;
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  playEggCrack(): void {
    this.playWoodClack(0.85, 1.8);
    setTimeout(() => this.playPop(1.3), 70);
  }

  playChomp(): void {
    this.playWoodClack(0.7, 0.8);
    setTimeout(() => this.playPop(0.95), 90);
  }

  playBrushSand(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.09);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600 + Math.random() * 450, now);
    filter.Q.value = 1.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(now);
  }

  playCardFlip(): void {
    this.playWoodClack(0.45, 1.45);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.075);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  playChopper(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.1, 0.2].forEach((offset) => {
      const len = Math.floor(ctx.sampleRate * 0.065);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.22, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.065);
      src.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      src.start(now + offset);
    });
  }

  playStirSplash(): void {
    this.playBubble();
    this.playMarimba(Math.floor(Math.random() * 4) + 1, 0.1);
  }

  playCrunch(): void {
    this.playWoodClack(0.9, 0.72);
    setTimeout(() => this.playWoodClack(0.75, 1.05), 95);
    setTimeout(() => this.playPop(1.1), 175);
  }

  playSuccessFanfare(): void {
    const notes = [0, 2, 4, 5, 7];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playMarimba(n, 0.24), idx * 90);
    });
  }

  playGentleTryAgain(): void {
    this.playMarimba(2, 0.14);
    setTimeout(() => this.playMarimba(1, 0.14), 130);
  }

  playLullabyChime(): void {
    [4, 2, 0, 2].forEach((n, idx) => {
      setTimeout(() => this.playMarimba(n, 0.14), idx * 280);
    });
  }

  playCollision(materialA: string, materialB: string, impactSpeed: number): void {
    if (impactSpeed < 1.3) return;
    const now = performance.now();
    if (now - this.lastCollisionMs < 45) return;
    this.lastCollisionMs = now;

    const intensity = Math.min(1, impactSpeed / 12);
    if (materialA === 'ball' || materialB === 'ball') {
      this.playPop(0.8 + intensity * 0.4);
    } else if (materialA === 'stone' || materialB === 'stone') {
      this.playMarimba(Math.floor(Math.random() * 5), intensity * 0.22);
    } else {
      this.playWoodClack(intensity, 0.85 + Math.random() * 0.35);
    }
  }
}

export const soundEngine = new SoundEngine();
