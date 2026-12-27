import { store } from '../state/store';

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];

let sharedCtx: AudioContext | null = null;
let visibilityBound = false;
const visibilityListeners = new Set<(hidden: boolean) => void>();

export function onAudioVisibilityChange(fn: (hidden: boolean) => void): () => void {
  visibilityListeners.add(fn);
  return () => visibilityListeners.delete(fn);
}

export function getSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  if (!visibilityBound && typeof document !== 'undefined') {
    visibilityBound = true;
    document.addEventListener('visibilitychange', () => {
      const hidden = Boolean(document.hidden);
      visibilityListeners.forEach((fn) => fn(hidden));
      if (hidden) {
        suspendSharedAudio();
      } else {
        const st = store.getState();
        if (st.musicEnabled || st.soundEnabled) {
          resumeSharedAudio();
        }
      }
    });
  }
  return sharedCtx;
}

export function suspendSharedAudio(): void {
  if (sharedCtx && sharedCtx.state === 'running') {
    void sharedCtx.suspend().catch(() => {});
  }
}

export function resumeSharedAudio(): void {
  const ctx = getSharedAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
}

class SoundEngine {
  private busCtx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private noiseBufCtx: AudioContext | null = null;
  private lastPlayed = new Map<string, number>();

  private getSharedNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuf && this.noiseBufCtx === ctx) {
      return this.noiseBuf;
    }
    const len = Math.max(1, Math.floor(ctx.sampleRate * 1.0));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuf = buf;
    this.noiseBufCtx = ctx;
    return buf;
  }

  private playNoiseBurst(
    ctx: AudioContext,
    out: AudioNode,
    startAt: number,
    duration: number,
    configure: (src: AudioBufferSourceNode) => AudioNode
  ): void {
    const src = ctx.createBufferSource();
    src.buffer = this.getSharedNoiseBuffer(ctx);
    const tail = configure(src);
    tail.connect(out);
    const offset = Math.random() * Math.max(0, 0.96 - duration);
    src.start(startAt, offset, duration + 0.02);
  }

  private nowMs(): number {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
  }

  /**
   * Per-SFX cooldown gate to stop rapid touch spam, physics jitter, or audio stutter loops.
   */
  allowSfx(key: string, cooldownMs: number, nowOverride?: number): boolean {
    const now = nowOverride ?? this.nowMs();
    const prev = this.lastPlayed.get(key) ?? -Infinity;
    if (now - prev < cooldownMs) return false;
    this.lastPlayed.set(key, now);
    return true;
  }

  resetCooldowns(): void {
    this.lastPlayed.clear();
  }

  private ensureSfxBus(): { ctx: AudioContext; out: AudioNode } | null {
    if (!store.getState().soundEnabled) return null;
    const ctx = getSharedAudioContext();
    if (!ctx) return null;

    if (this.busCtx !== ctx || !this.compressor || !this.masterGain) {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 6;
      comp.attack.value = 0.004;
      comp.release.value = 0.14;

      const gain = ctx.createGain();
      gain.gain.value = 0.9;

      comp.connect(gain);
      gain.connect(ctx.destination);

      this.busCtx = ctx;
      this.compressor = comp;
      this.masterGain = gain;
    }

    // CRITICAL: Never queue oscillators into a suspended context, otherwise they all burst at once on resume!
    if (ctx.state !== 'running') {
      void ctx.resume().catch(() => {});
      return null;
    }

    return { ctx, out: this.compressor };
  }

  unlock(): void {
    resumeSharedAudio();
  }

  private scheduleWoodClack(
    ctx: AudioContext,
    out: AudioNode,
    startAt: number,
    intensity = 0.6,
    pitchScale = 1
  ): void {
    const vol = Math.min(0.45, Math.max(0.05, intensity * 0.35));

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = (240 + Math.random() * 40) * pitchScale;
    osc.frequency.setValueAtTime(baseFreq * 1.35, startAt);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.72, startAt + 0.085);

    gain.gain.setValueAtTime(vol, startAt);
    gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.095);

    osc.connect(gain);
    gain.connect(out);
    osc.start(startAt);
    osc.stop(startAt + 0.1);

    this.playNoiseBurst(ctx, out, startAt, 0.025, (noise) => {
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1100 * pitchScale;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(vol * 0.4, startAt);
      nGain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.025);
      noise.connect(filter);
      filter.connect(nGain);
      return nGain;
    });
  }

  private scheduleMarimba(
    ctx: AudioContext,
    out: AudioNode,
    startAt: number,
    noteIndex = 0,
    volume = 0.28,
    pitchScale = 1
  ): void {
    const freq =
      PENTATONIC[((noteIndex % PENTATONIC.length) + PENTATONIC.length) % PENTATONIC.length] *
      pitchScale;

    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();
    const overGain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startAt);
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2.0, startAt);

    gain.gain.setValueAtTime(0.001, startAt);
    gain.gain.linearRampToValueAtTime(volume, startAt + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.42);

    overGain.gain.setValueAtTime(volume * 0.25, startAt);
    overGain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.12);

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    gain.connect(out);

    osc.start(startAt);
    overtone.start(startAt);
    osc.stop(startAt + 0.45);
    overtone.stop(startAt + 0.15);
  }

  private schedulePop(ctx: AudioContext, out: AudioNode, startAt: number, pitchScale = 1): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280 * pitchScale, startAt);
    osc.frequency.exponentialRampToValueAtTime(640 * pitchScale, startAt + 0.065);
    gain.gain.setValueAtTime(0.24, startAt);
    gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.08);
    osc.connect(gain);
    gain.connect(out);
    osc.start(startAt);
    osc.stop(startAt + 0.09);
  }

  private scheduleBubble(ctx: AudioContext, out: AudioNode, startAt: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const startF = 340 + Math.random() * 140;
    osc.frequency.setValueAtTime(startF, startAt);
    osc.frequency.exponentialRampToValueAtTime(startF * 2.1, startAt + 0.11);
    gain.gain.setValueAtTime(0.16, startAt);
    gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.12);
    osc.connect(gain);
    gain.connect(out);
    osc.start(startAt);
    osc.stop(startAt + 0.13);
  }

  playWoodClack(intensity = 0.6, pitchScale = 1): void {
    if (!this.allowSfx('woodClack', 55)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    this.scheduleWoodClack(bus.ctx, bus.out, bus.ctx.currentTime, intensity, pitchScale);
  }

  playMarimba(noteIndex = 0, volume = 0.28): void {
    if (!this.allowSfx(`marimba_${noteIndex}`, 60)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    this.scheduleMarimba(bus.ctx, bus.out, bus.ctx.currentTime, noteIndex, volume);
  }

  playPop(pitchScale = 1): void {
    if (!this.allowSfx('pop', 70)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    this.schedulePop(bus.ctx, bus.out, bus.ctx.currentTime, pitchScale);
  }

  playSnap(): void {
    if (!this.allowSfx('snap', 110)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const now = bus.ctx.currentTime;
    this.scheduleWoodClack(bus.ctx, bus.out, now, 0.75, 1.35);
    this.scheduleMarimba(bus.ctx, bus.out, now + 0.015, 4, 0.18);
  }

  playBubble(): void {
    if (!this.allowSfx('bubble', 80)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    this.scheduleBubble(bus.ctx, bus.out, bus.ctx.currentTime);
  }

  playSplash(): void {
    if (!this.allowSfx('splash', 160)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;
    this.playNoiseBurst(ctx, out, now, 0.22, (src) => {
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900, now);
      filter.frequency.exponentialRampToValueAtTime(380, now + 0.2);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      src.connect(filter);
      filter.connect(gain);
      return gain;
    });
  }

  playRainDrop(): void {
    if (!this.allowSfx('rainDrop', 140)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    this.scheduleMarimba(bus.ctx, bus.out, bus.ctx.currentTime, Math.floor(Math.random() * PENTATONIC.length), 0.08);
  }

  playCarHorn(): void {
    if (!this.allowSfx('carHorn', 280)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const { ctx, out } = bus;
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
      g.connect(out);
      o1.start(now + offset);
      o2.start(now + offset);
      o1.stop(now + offset + 0.12);
      o2.stop(now + offset + 0.12);
    });
  }

  playTrainWhistle(): void {
    if (!this.allowSfx('trainWhistle', 380)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const { ctx, out } = bus;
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
      g.connect(out);
      o1.start(now + offset);
      o2.start(now + offset);
      o1.stop(now + offset + dur + 0.02);
      o2.stop(now + offset + dur + 0.02);
    });
  }

  playFireSiren(): void {
    if (!this.allowSfx('fireSiren', 450)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const { ctx, out } = bus;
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
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  playRocketLaunch(): void {
    if (!this.allowSfx('rocketLaunch', 600)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;
    this.playNoiseBurst(ctx, out, now, 0.9, (src) => {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(260, now);
      filter.frequency.exponentialRampToValueAtTime(1400, now + 0.7);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.28, now + 0.35);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      src.connect(filter);
      filter.connect(g);
      return g;
    });
  }

  playDinoRoar(): void {
    if (!this.allowSfx('dinoRoar', 320)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const { ctx, out } = bus;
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
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  playEggCrack(): void {
    if (!this.allowSfx('eggCrack', 140)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const now = bus.ctx.currentTime;
    this.scheduleWoodClack(bus.ctx, bus.out, now, 0.85, 1.8);
    this.schedulePop(bus.ctx, bus.out, now + 0.07, 1.3);
  }

  playChomp(): void {
    if (!this.allowSfx('chomp', 220)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const now = bus.ctx.currentTime;
    this.scheduleWoodClack(bus.ctx, bus.out, now, 0.7, 0.8);
    this.schedulePop(bus.ctx, bus.out, now + 0.09, 0.95);
  }

  playBrushSand(): void {
    if (!this.allowSfx('brushSand', 110)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;
    this.playNoiseBurst(ctx, out, now, 0.09, (src) => {
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600 + Math.random() * 450, now);
      filter.Q.value = 1.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      src.connect(filter);
      filter.connect(g);
      return g;
    });
  }

  playCardFlip(): void {
    if (!this.allowSfx('cardFlip', 90)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;
    this.scheduleWoodClack(ctx, out, now, 0.45, 1.45);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.075);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  playChopper(): void {
    if (!this.allowSfx('chopper', 350)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;
    [0, 0.1, 0.2].forEach((offset) => {
      const t = now + offset;
      this.playNoiseBurst(ctx, out, t, 0.065, (src) => {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 420;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.22, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
        src.connect(filter);
        filter.connect(g);
        return g;
      });
    });
  }

  playStirSplash(): void {
    if (!this.allowSfx('stirSplash', 180)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const now = bus.ctx.currentTime;
    this.scheduleBubble(bus.ctx, bus.out, now);
    this.scheduleMarimba(bus.ctx, bus.out, now + 0.02, Math.floor(Math.random() * 4) + 1, 0.1);
  }

  playCrunch(): void {
    if (!this.allowSfx('crunch', 220)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const now = bus.ctx.currentTime;
    this.scheduleWoodClack(bus.ctx, bus.out, now, 0.9, 0.72);
    this.scheduleWoodClack(bus.ctx, bus.out, now + 0.095, 0.75, 1.05);
    this.schedulePop(bus.ctx, bus.out, now + 0.175, 1.1);
  }

  playBoing(): void {
    if (!this.allowSfx('boing', 180)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.22);
    osc.frequency.exponentialRampToValueAtTime(380, now + 0.34);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  playSneeze(): void {
    if (!this.allowSfx('sneeze', 420)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;
    [0, 0.13].forEach((offset, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(320 + i * 35, now + offset);
      o.frequency.exponentialRampToValueAtTime(460 + i * 60, now + offset + 0.09);
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(0.14, now + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.1);
      o.connect(g);
      g.connect(out);
      o.start(now + offset);
      o.stop(now + offset + 0.11);
    });
    const t0 = now + 0.28;
    this.playNoiseBurst(ctx, out, t0, 0.22, (src) => {
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, t0);
      filter.frequency.exponentialRampToValueAtTime(520, t0 + 0.2);
      filter.Q.value = 1.4;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.28, t0);
      nGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      src.connect(filter);
      filter.connect(nGain);
      return nGain;
    });
    const tail = ctx.createOscillator();
    const tg = ctx.createGain();
    tail.type = 'triangle';
    tail.frequency.setValueAtTime(760, t0 + 0.03);
    tail.frequency.exponentialRampToValueAtTime(360, t0 + 0.19);
    tg.gain.setValueAtTime(0.11, t0 + 0.03);
    tg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.2);
    tail.connect(tg);
    tg.connect(out);
    tail.start(t0 + 0.03);
    tail.stop(t0 + 0.21);
  }

  playSqueakDuck(): void {
    if (!this.allowSfx('squeakDuck', 180)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;
    [0, 0.14].forEach((offset, idx) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      const pitch = idx === 0 ? 1 : 1.08;
      o.frequency.setValueAtTime(880 * pitch, now + offset);
      o.frequency.exponentialRampToValueAtTime(1320 * pitch, now + offset + 0.04);
      o.frequency.exponentialRampToValueAtTime(780 * pitch, now + offset + 0.1);
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(0.2, now + offset + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.11);
      o.connect(g);
      g.connect(out);
      o.start(now + offset);
      o.stop(now + offset + 0.12);
    });
  }

  playGiggle(): void {
    if (!this.allowSfx('giggle', 320)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;
    const notes = [660, 820, 740, 960];
    notes.forEach((freq, i) => {
      const t = now + i * 0.085;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, t);
      o.frequency.exponentialRampToValueAtTime(freq * 1.18, t + 0.045);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      o.connect(g);
      g.connect(out);
      o.start(t);
      o.stop(t + 0.08);
    });
  }

  playPartyHorn(): void {
    if (!this.allowSfx('partyHorn', 450)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o1.type = 'sawtooth';
    o2.type = 'triangle';
    o1.frequency.setValueAtTime(440, now);
    o1.frequency.exponentialRampToValueAtTime(587.33, now + 0.16);
    o2.frequency.setValueAtTime(554.37, now);
    o2.frequency.exponentialRampToValueAtTime(739.99, now + 0.16);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.25);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    o1.connect(filter);
    o2.connect(filter);
    filter.connect(g);
    g.connect(out);
    o1.start(now);
    o2.start(now);
    o1.stop(now + 0.45);
    o2.stop(now + 0.45);
    this.scheduleMarimba(ctx, out, now + 0.09, 4, 0.16);
    this.scheduleMarimba(ctx, out, now + 0.18, 7, 0.18);
  }

  playWashFoam(): void {
    if (!this.allowSfx('washFoam', 400)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;
    this.playNoiseBurst(ctx, out, now, 0.28, (src) => {
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1200, now);
      filter.frequency.exponentialRampToValueAtTime(2200, now + 0.26);
      filter.Q.value = 1.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.16, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      src.connect(filter);
      filter.connect(g);
      return g;
    });
    this.scheduleBubble(ctx, out, now + 0.06);
    this.scheduleBubble(ctx, out, now + 0.16);
  }

  playIceCreamJingle(): void {
    if (!this.allowSfx('iceCreamJingle', 550)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;
    const seq = [1046.5, 1318.51, 1567.98, 1318.51, 1046.5];
    seq.forEach((freq, i) => {
      const t = now + i * 0.1;
      const o = ctx.createOscillator();
      const over = ctx.createOscillator();
      const g = ctx.createGain();
      const og = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, t);
      over.type = 'triangle';
      over.frequency.setValueAtTime(freq * 2, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      og.gain.setValueAtTime(0.04, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      o.connect(g);
      over.connect(og);
      og.connect(g);
      g.connect(out);
      o.start(t);
      over.start(t);
      o.stop(t + 0.28);
      over.stop(t + 0.14);
    });
  }

  playBurp(): void {
    if (!this.allowSfx('burp', 380)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(150, now);
    o.frequency.exponentialRampToValueAtTime(95, now + 0.14);
    o.frequency.exponentialRampToValueAtTime(120, now + 0.26);
    f.type = 'lowpass';
    f.frequency.setValueAtTime(380, now);
    f.frequency.exponentialRampToValueAtTime(220, now + 0.26);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    o.connect(f);
    f.connect(g);
    g.connect(out);
    o.start(now);
    o.stop(now + 0.3);
  }

  playPterodactylCry(): void {
    if (!this.allowSfx('pterodactyl', 380)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1180, now);
    o.frequency.exponentialRampToValueAtTime(760, now + 0.12);
    o.frequency.exponentialRampToValueAtTime(980, now + 0.24);
    o.frequency.exponentialRampToValueAtTime(640, now + 0.34);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.15, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    o.connect(g);
    g.connect(out);
    o.start(now);
    o.stop(now + 0.38);
  }

  playSuccessFanfare(): void {
    if (!this.allowSfx('successFanfare', 550)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const now = bus.ctx.currentTime;
    const notes = [0, 2, 4, 5, 7];
    notes.forEach((n, idx) => {
      this.scheduleMarimba(bus.ctx, bus.out, now + idx * 0.09, n, 0.22);
    });
  }

  playGentleTryAgain(): void {
    if (!this.allowSfx('gentleTryAgain', 380)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const now = bus.ctx.currentTime;
    this.scheduleMarimba(bus.ctx, bus.out, now, 2, 0.14);
    this.scheduleMarimba(bus.ctx, bus.out, now + 0.13, 1, 0.14);
  }

  playLullabyChime(): void {
    if (!this.allowSfx('lullabyChime', 500)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const now = bus.ctx.currentTime;
    [4, 2, 0, 2].forEach((n, idx) => {
      this.scheduleMarimba(bus.ctx, bus.out, now + idx * 0.28, n, 0.14);
    });
  }

  playCollision(materialA: string, materialB: string, impactSpeed: number): void {
    if (impactSpeed < 1.8) return;
    if (!this.allowSfx('collision', 110)) return;

    const bus = this.ensureSfxBus();
    if (!bus) return;
    const intensity = Math.min(1, impactSpeed / 12);
    const now = bus.ctx.currentTime;
    if (materialA === 'ball' || materialB === 'ball') {
      this.schedulePop(bus.ctx, bus.out, now, 0.8 + intensity * 0.4);
    } else if (materialA === 'stone' || materialB === 'stone') {
      this.scheduleMarimba(bus.ctx, bus.out, now, Math.floor(Math.random() * 5), intensity * 0.22);
    } else {
      this.scheduleWoodClack(bus.ctx, bus.out, now, intensity, 0.85 + Math.random() * 0.35);
    }
  }

  // ===== Pok Pok / Montessori ASMR tactile sound effects =====

  playToggleClick(on: boolean): void {
    if (!this.allowSfx('toggleClick', 55)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;
    this.scheduleWoodClack(ctx, out, now, 0.85, on ? 1.55 : 1.05);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(on ? 520 : 380, now + 0.01);
    osc.frequency.exponentialRampToValueAtTime(on ? 780 : 250, now + 0.055);
    g.gain.setValueAtTime(0.14, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g);
    g.connect(out);
    osc.start(now + 0.01);
    osc.stop(now + 0.07);
  }

  playZipperTick(progress01: number): void {
    if (!this.allowSfx('zipperTick', 38)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;
    const p = Math.max(0, Math.min(1, progress01));
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    const base = 920 + p * 560;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.72, now + 0.018);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = base * 1.1;
    filter.Q.value = 3.2;
    g.gain.setValueAtTime(0.1, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
    osc.connect(filter);
    filter.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.026);
  }

  playDialDetent(step = 0): void {
    if (!this.allowSfx('dialDetent', 50)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const scale = 1.0 + (Math.abs(step) % 12) * 0.035;
    this.scheduleWoodClack(bus.ctx, bus.out, bus.ctx.currentTime, 0.55, scale * 1.25);
  }

  playBellChime(noteIndex = 0, volume = 0.24): void {
    const idx = ((noteIndex % PENTATONIC.length) + PENTATONIC.length) % PENTATONIC.length;
    if (!this.allowSfx(`bell_${idx}`, 65)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;
    const f = PENTATONIC[idx] * 2;
    const partials: Array<[number, number, number]> = [
      [1.0, volume, 0.95],
      [2.02, volume * 0.34, 0.55],
      [3.01, volume * 0.16, 0.32],
    ];
    for (const [ratio, lvl, dur] of partials) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f * ratio, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(lvl, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      o.connect(g);
      g.connect(out);
      o.start(now);
      o.stop(now + dur + 0.03);
    }
  }

  playBlobSing(
    noteIndex: number,
    timbre: 'vocal' | 'marimba' | 'kalimba' | 'bell' = 'vocal',
    duration = 0.36,
    pitchScale = 1
  ): void {
    const idx = ((noteIndex % PENTATONIC.length) + PENTATONIC.length) % PENTATONIC.length;
    const pScale = Math.max(0.72, Math.min(1.42, pitchScale));
    if (!this.allowSfx(`blob_${timbre}_${idx}_${Math.round(pScale * 20)}`, 50)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;
    if (timbre === 'marimba') {
      this.scheduleMarimba(ctx, out, now, idx, 0.25, pScale);
      return;
    }
    if (timbre === 'bell') {
      const f = PENTATONIC[idx] * 1.5 * pScale;
      const partials: Array<[number, number, number]> = [
        [1.0, 0.22, Math.max(0.55, duration + 0.38)],
        [2.02, 0.08, 0.42],
        [3.01, 0.04, 0.26],
      ];
      for (const [ratio, lvl, dur] of partials) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(f * ratio, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(lvl, now + 0.007);
        g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
        o.connect(g);
        g.connect(out);
        o.start(now);
        o.stop(now + dur + 0.03);
      }
      return;
    }
    if (timbre === 'kalimba') {
      const f = PENTATONIC[idx] * pScale;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const over = ctx.createOscillator();
      const g2 = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, now);
      over.type = 'triangle';
      over.frequency.setValueAtTime(f * 3.0, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + Math.max(0.42, duration + 0.14));
      g2.gain.setValueAtTime(0.06, now);
      g2.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      o.connect(g);
      over.connect(g2);
      g2.connect(g);
      g.connect(out);
      o.start(now);
      over.start(now);
      o.stop(now + Math.max(0.46, duration + 0.18));
      over.stop(now + 0.15);
      return;
    }
    // Warm "la/oo" vocal-formant blob synth with gentle vibrato
    const f = PENTATONIC[idx] * 0.5 * pScale;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f * 0.96, now);
    osc.frequency.exponentialRampToValueAtTime(f, now + 0.045);

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 5.4;
    lfoGain.gain.value = f * 0.018;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(idx % 2 === 0 ? 640 : 480, now);
    f1.Q.value = 4.2;

    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.setValueAtTime(idx % 2 === 0 ? 1220 : 940, now);
    f2.Q.value = 5.0;

    const g1 = ctx.createGain();
    g1.gain.value = 0.65;
    const g2 = ctx.createGain();
    g2.gain.value = 0.35;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.28, now + 0.04);
    env.gain.setValueAtTime(0.22, now + Math.max(0.08, duration * 0.55));
    env.gain.exponentialRampToValueAtTime(0.001, now + duration + 0.08);

    osc.connect(f1);
    osc.connect(f2);
    f1.connect(g1);
    f2.connect(g2);
    g1.connect(env);
    g2.connect(env);
    env.connect(out);

    osc.start(now);
    lfo.start(now);
    osc.stop(now + duration + 0.12);
    lfo.stop(now + duration + 0.12);
  }

  playHandDrum(accent = false): void {
    if (!this.allowSfx('handDrum', 55)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;
    const vol = accent ? 0.34 : 0.24;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 215 : 168, now);
    osc.frequency.exponentialRampToValueAtTime(accent ? 82 : 64, now + 0.13);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.18);

    this.playNoiseBurst(ctx, out, now, 0.04, (src) => {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(vol * 0.45, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      src.connect(filter);
      filter.connect(nGain);
      return nGain;
    });
  }

  playShaker(accent = false): void {
    if (!this.allowSfx('shaker', 50)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;
    const vol = accent ? 0.22 : 0.14;

    this.playNoiseBurst(ctx, out, now, 0.055, (src) => {
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 4200;
      filter.Q.value = 2.0;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      src.connect(filter);
      filter.connect(g);
      return g;
    });

    if (accent) {
      const ping = ctx.createOscillator();
      const pg = ctx.createGain();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(2640, now);
      pg.gain.setValueAtTime(0.06, now);
      pg.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      ping.connect(pg);
      pg.connect(out);
      ping.start(now);
      ping.stop(now + 0.1);
    }
  }

  playSizzle(): void {
    if (!this.allowSfx('sizzle', 220)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;
    this.playNoiseBurst(ctx, out, now, 0.24, (src) => {
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 2600;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.065, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      src.connect(filter);
      filter.connect(g);
      return g;
    });
  }

  playWoodRoll(speed = 1): void {
    if (!this.allowSfx('woodRoll', 110)) return;
    const bus = this.ensureSfxBus();
    if (!bus) return;
    const intensity = Math.min(0.65, Math.max(0.12, speed * 0.12));
    this.scheduleWoodClack(bus.ctx, bus.out, bus.ctx.currentTime, intensity, 1.3 + Math.random() * 0.25);
  }
}

export const soundEngine = new SoundEngine();
