import { store } from '../state/store';

// Warm pentatonic music-box & kalimba melody (C5-G5-A5-E5...)
const MELODY_HZ: number[] = [
  523.25, 659.25, 783.99, 659.25,
  587.33, 659.25, 523.25, 0,
  440.0, 523.25, 659.25, 523.25,
  587.33, 659.25, 783.99, 0,
  698.46, 880.0, 783.99, 659.25,
  587.33, 523.25, 440.0, 0,
  523.25, 587.33, 659.25, 783.99,
  659.25, 587.33, 523.25, 0,
];

const BASS_HZ: number[] = [
  261.63, 261.63, 220.0, 220.0,
  174.61, 174.61, 196.0, 261.63,
];

class MusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private duckGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private timerId = 0;
  private step = 0;
  private started = false;
  private ducked = false;

  constructor() {
    if (typeof window !== 'undefined') {
      store.subscribe(() => this.syncVolume());
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) {
          void this.ctx.suspend().catch(() => {});
        } else if (store.getState().musicEnabled) {
          void this.ctx.resume().catch(() => {});
        }
      });
    }
  }

  unlockAndStart(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 1150;

      this.duckGain = this.ctx.createGain();
      this.duckGain.gain.value = 1;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.targetMasterGain();

      this.filter.connect(this.duckGain);
      this.duckGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended' && store.getState().musicEnabled) {
      void this.ctx.resume().catch(() => {});
    }

    if (!this.started) {
      this.started = true;
      this.timerId = window.setInterval(() => this.tick(), 420);
    }
    this.syncVolume();
  }

  private targetMasterGain(): number {
    const st = store.getState();
    if (!st.musicEnabled) return 0;
    return Math.max(0, Math.min(1, st.musicVolume)) * 0.24;
  }

  syncVolume(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const target = this.targetMasterGain();
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(target, now, 0.08);
    if (store.getState().musicEnabled && this.ctx.state === 'suspended' && !document.hidden) {
      void this.ctx.resume().catch(() => {});
    }
  }

  setDuck(duck: boolean): void {
    this.ducked = duck;
    if (!this.ctx || !this.duckGain) return;
    const now = this.ctx.currentTime;
    this.duckGain.gain.cancelScheduledValues(now);
    this.duckGain.gain.setTargetAtTime(duck ? 0.28 : 1.0, now, duck ? 0.08 : 0.25);
  }

  private tick(): void {
    if (!this.ctx || !this.filter || !store.getState().musicEnabled) return;
    if (document.hidden || this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const freq = MELODY_HZ[this.step % MELODY_HZ.length];
    if (freq > 0) {
      this.playKalimbaNote(freq, now, 0.55, 0.26);
    }

    if (this.step % 4 === 0) {
      const bassIdx = Math.floor(this.step / 4) % BASS_HZ.length;
      this.playWarmPad(BASS_HZ[bassIdx], now, 1.6, 0.16);
    }

    this.step = (this.step + 1) % MELODY_HZ.length;
  }

  private playKalimbaNote(freq: number, startTime: number, duration: number, level: number): void {
    if (!this.ctx || !this.filter) return;
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const g2 = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, startTime);

    g.gain.setValueAtTime(0.001, startTime);
    g.gain.linearRampToValueAtTime(level, startTime + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    g2.gain.setValueAtTime(level * 0.14, startTime);
    g2.gain.exponentialRampToValueAtTime(0.001, startTime + duration * 0.35);

    osc.connect(g);
    overtone.connect(g2);
    g2.connect(g);
    g.connect(this.filter);

    osc.start(startTime);
    overtone.start(startTime);
    osc.stop(startTime + duration + 0.04);
    overtone.stop(startTime + duration * 0.4 + 0.02);
  }

  private playWarmPad(freq: number, startTime: number, duration: number, level: number): void {
    if (!this.ctx || !this.filter) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    g.gain.setValueAtTime(0.001, startTime);
    g.gain.linearRampToValueAtTime(level, startTime + 0.22);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(g);
    g.connect(this.filter);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  dispose(): void {
    if (this.timerId) {
      window.clearInterval(this.timerId);
      this.timerId = 0;
    }
    void this.ducked;
  }
}

export const musicEngine = new MusicEngine();
