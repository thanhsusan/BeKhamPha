import { store } from '../state/store';
import { getSharedAudioContext, onAudioVisibilityChange, resumeSharedAudio } from './soundEngine';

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
  private lastNoteCtxTime = -1;

  constructor() {
    if (typeof window !== 'undefined') {
      store.subscribe(() => this.syncVolume());
      onAudioVisibilityChange((hidden) => {
        if (hidden) {
          this.lastNoteCtxTime = -1;
        }
      });
    }
  }

  private ensureGraph(): AudioContext | null {
    const ctx = getSharedAudioContext();
    if (!ctx) return null;
    if (this.ctx !== ctx || !this.filter || !this.duckGain || !this.masterGain) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1150;

      const duckGain = ctx.createGain();
      duckGain.gain.value = this.ducked ? 0.28 : 1;

      const masterGain = ctx.createGain();
      masterGain.gain.value = this.targetMasterGain();

      filter.connect(duckGain);
      duckGain.connect(masterGain);
      masterGain.connect(ctx.destination);

      this.ctx = ctx;
      this.filter = filter;
      this.duckGain = duckGain;
      this.masterGain = masterGain;
      this.lastNoteCtxTime = -1;
    }
    return ctx;
  }

  unlockAndStart(): void {
    if (typeof window === 'undefined') return;
    const ctx = this.ensureGraph();
    if (!ctx) return;

    if (store.getState().musicEnabled) {
      resumeSharedAudio();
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
      resumeSharedAudio();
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
    if (typeof document !== 'undefined' && document.hidden) return;
    if (this.ctx.state !== 'running') return;

    // Anti-stutter/anti-repeat guard: never double-fire notes when WebView resumes or throttles timers
    if (this.lastNoteCtxTime > 0 && this.ctx.currentTime - this.lastNoteCtxTime < 0.34) {
      return;
    }

    const startAt = this.ctx.currentTime + 0.02;
    this.lastNoteCtxTime = startAt;

    const freq = MELODY_HZ[this.step % MELODY_HZ.length];
    if (freq > 0) {
      this.playKalimbaNote(freq, startAt, 0.55, 0.26);
    }

    if (this.step % 4 === 0) {
      const bassIdx = Math.floor(this.step / 4) % BASS_HZ.length;
      this.playWarmPad(BASS_HZ[bassIdx], startAt, 1.6, 0.16);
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
    this.started = false;
    this.lastNoteCtxTime = -1;
  }
}

export const musicEngine = new MusicEngine();
