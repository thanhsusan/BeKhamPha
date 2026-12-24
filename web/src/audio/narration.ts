import { store } from '../state/store';
import { soundEngine } from './soundEngine';
import { musicEngine } from './musicEngine';
import { parentRecorder, VoiceSlotId } from './parentRecorder';
import { VOICE_CLIPS } from './voiceClips.generated';
import { VOICE_CATALOG } from './voiceCatalog';

export interface SpeakState {
  speaking: boolean;
  text: string;
}

interface AndroidBridgeTts {
  speak?: (text: string, rate: number, pitch: number, interrupt: boolean) => void;
  speakWithVolume?: (
    text: string,
    rate: number,
    pitch: number,
    interrupt: boolean,
    volume: number
  ) => void;
  stopSpeak?: () => void;
  vibrate?: (ms: number) => void;
  getDeviceInfo?: () => string;
}

function normalizePhrase(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/[.,!?…]/g, '')
    .replace(/\s+/g, ' ');
}

const TEXT_TO_CLIP_ID = new Map<string, string>();
for (const spec of VOICE_CATALOG) {
  TEXT_TO_CLIP_ID.set(normalizePhrase(spec.text), spec.id);
}

const PRAISE_IDS = ['praise_1', 'praise_2', 'praise_3', 'praise_4', 'praise_5', 'praise_6'];
const TRY_IDS = ['try_1', 'try_2', 'try_3'];

export type SpeakPriority = 'essential' | 'intro' | 'chatter';

class NarrationController {
  private speaking = false;
  private currentText = '';
  private bubbleTimer: number | null = null;
  private listeners = new Set<(state: SpeakState) => void>();
  private viVoice: SpeechSynthesisVoice | null = null;
  private activeAudio: HTMLAudioElement | null = null;
  private praiseCursor = 0;
  private parentPraiseCursor = 0;
  private tryCursor = 0;
  private playSeq = 0;
  private lastSpeakKey = '';
  private lastSpeakMs = 0;

  constructor() {
    store.subscribe(() => {
      if (this.activeAudio) {
        this.activeAudio.volume = this.getVoiceVolume();
      }
    });
    if (typeof window !== 'undefined') {
      (window as unknown as { __onTtsState?: (active: boolean) => void }).__onTtsState = (
        active: boolean
      ) => {
        this.speaking = active;
        musicEngine.setDuck(active);
        this.emit();
      };
      if ('speechSynthesis' in window) {
        const pickVoice = () => {
          const voices = window.speechSynthesis.getVoices();
          const viList = voices.filter(
            (v) =>
              v.lang.toLowerCase().startsWith('vi') ||
              v.name.toLowerCase().includes('vietnam')
          );
          this.viVoice =
            viList.find((v) => /hoaimy|namminh|google|linh|an\b/i.test(v.name)) ??
            viList[0] ??
            null;
        };
        pickVoice();
        window.speechSynthesis.addEventListener('voiceschanged', pickVoice);
      }
    }
  }

  private emit(): void {
    const snap: SpeakState = { speaking: this.speaking, text: this.currentText };
    this.listeners.forEach((fn) => fn(snap));
  }

  subscribe(fn: (state: SpeakState) => void): () => void {
    this.listeners.add(fn);
    fn({ speaking: this.speaking, text: this.currentText });
    return () => this.listeners.delete(fn);
  }

  getCurrentBubble(): SpeakState {
    return { speaking: this.speaking, text: this.currentText };
  }

  private clearBubbleLater(ms: number): void {
    if (this.bubbleTimer !== null) {
      if (typeof window !== 'undefined') window.clearTimeout(this.bubbleTimer);
      this.bubbleTimer = null;
    }
    if (typeof window === 'undefined') return;
    this.bubbleTimer = window.setTimeout(() => {
      this.speaking = false;
      this.currentText = '';
      musicEngine.setDuck(false);
      this.emit();
    }, ms);
  }

  private getVoiceVolume(): number {
    const v = store.getState().voiceVolume;
    if (typeof v !== 'number' || !Number.isFinite(v)) return 0.85;
    return Math.max(0, Math.min(1, v));
  }

  private playClip(clipId: string): boolean {
    const dataUri = VOICE_CLIPS[clipId];
    if (!dataUri || typeof Audio === 'undefined') return false;

    this.stopAudioOnly();
    const seq = this.playSeq;

    const audio = new Audio(dataUri);
    audio.volume = this.getVoiceVolume();
    this.activeAudio = audio;
    this.speaking = true;
    musicEngine.setDuck(true);
    this.emit();

    audio.onended = () => {
      if (this.activeAudio === audio && this.playSeq === seq) {
        this.activeAudio = null;
        this.speaking = false;
        musicEngine.setDuck(false);
        this.emit();
      }
    };
    audio.onerror = () => {
      if (this.activeAudio === audio && this.playSeq === seq) {
        this.activeAudio = null;
        this.speaking = false;
        musicEngine.setDuck(false);
        this.emit();
      }
    };

    void audio
      .play()
      .then(() => {
        if (this.activeAudio !== audio || this.playSeq !== seq) {
          audio.onended = null;
          audio.onerror = null;
          audio.pause();
          audio.removeAttribute('src');
          audio.load();
        }
      })
      .catch(() => {
        if (this.activeAudio === audio && this.playSeq === seq) {
          this.activeAudio = null;
          this.speaking = false;
          musicEngine.setDuck(false);
          this.emit();
        }
      });
    return true;
  }

  private androidHasVietnameseTts(bridge: AndroidBridgeTts): boolean {
    try {
      if (!bridge.getDeviceInfo) return false;
      const info = JSON.parse(bridge.getDeviceInfo()) as { hasVietnameseTts?: boolean };
      return Boolean(info.hasVietnameseTts);
    } catch {
      return false;
    }
  }

  private pickEnabledParentSlot(candidates: VoiceSlotId[]): VoiceSlotId | null {
    const enabled = candidates.filter(
      (slot) => store.isParentSlotEnabled(slot) && parentRecorder.hasCached(slot)
    );
    if (enabled.length === 0) return null;
    if (enabled.length === 1) return enabled[0];
    const picked = enabled[this.parentPraiseCursor++ % enabled.length];
    return picked;
  }

  private async playParentSlot(slotId: VoiceSlotId, subtitleText: string, bubbleMs = 3800): Promise<boolean> {
    this.stopAudioOnly();
    const seq = ++this.playSeq;
    this.currentText = store.formatPrompt(subtitleText);
    this.speaking = true;
    musicEngine.setDuck(true);
    this.emit();
    const ok = await parentRecorder.playRecording(slotId);
    if (this.playSeq !== seq) return false;
    this.clearBubbleLater(bubbleMs);
    if (!ok) {
      this.speaking = false;
      musicEngine.setDuck(false);
      this.emit();
    }
    return ok;
  }

  speak(
    rawText: string,
    opts?: {
      clipId?: string;
      interrupt?: boolean;
      rate?: number;
      pitch?: number;
      priority?: SpeakPriority;
    }
  ): void {
    const text = store.formatPrompt(rawText);
    const interrupt = opts?.interrupt ?? true;
    const rate = opts?.rate ?? 0.96;
    const pitch = opts?.pitch ?? 1.04;
    const priority = opts?.priority ?? 'essential';
    const st = store.getState();

    // Respect minimal chatter setting so filler chatter stays quiet, while intros always play!
    if (st.voiceChatter === 'minimal' && priority === 'chatter') {
      return;
    }

    const dedupeKey = opts?.clipId ?? normalizePhrase(text);
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (dedupeKey && dedupeKey === this.lastSpeakKey && nowMs - this.lastSpeakMs < 280) {
      return;
    }
    this.lastSpeakKey = dedupeKey;
    this.lastSpeakMs = nowMs;
    this.playSeq += 1;

    this.currentText = text;
    if (this.bubbleTimer !== null) {
      if (typeof window !== 'undefined') window.clearTimeout(this.bubbleTimer);
      this.bubbleTimer = null;
    }

    // sfx_only or recorded_only never play bot TTS speech!
    if (st.voiceMode === 'sfx_only' || st.voiceMode === 'recorded_only') {
      this.speaking = false;
      this.emit();
      this.clearBubbleLater(Math.min(4800, Math.max(2000, text.length * 60)));
      return;
    }

    const vol = this.getVoiceVolume();
    if (vol <= 0.01) {
      this.stopAudioOnly();
      this.speaking = false;
      musicEngine.setDuck(false);
      this.emit();
      this.clearBubbleLater(Math.min(4800, Math.max(2000, text.length * 60)));
      return;
    }

    if (interrupt) {
      this.stopAudioOnly();
    }

    // Priority 1: Bundled studio Southern Vietnamese clip (exact clipId or normalized phrase match)
    const matchedClipId = opts?.clipId ?? TEXT_TO_CLIP_ID.get(normalizePhrase(text));
    if (matchedClipId && VOICE_CLIPS[matchedClipId]) {
      const ok = this.playClip(matchedClipId);
      if (ok) {
        this.clearBubbleLater(Math.min(6200, Math.max(2200, text.length * 75)));
        return;
      }
    }

    // Priority 2: Native Android TTS ONLY when verified Vietnamese voice is installed
    const bridge =
      typeof window !== 'undefined'
        ? (window as unknown as { AndroidBridge?: AndroidBridgeTts }).AndroidBridge
        : undefined;
    if (bridge?.speak && this.androidHasVietnameseTts(bridge)) {
      this.speaking = true;
      musicEngine.setDuck(true);
      this.emit();
      if (bridge.speakWithVolume) {
        bridge.speakWithVolume(text, rate, pitch, interrupt, vol);
      } else {
        bridge.speak(text, rate, pitch, interrupt);
      }
      this.clearBubbleLater(Math.min(6200, Math.max(2400, text.length * 80)));
      return;
    }

    // Priority 3: Web SpeechSynthesis ONLY if a real vi-VN voice exists (never English David/Zira!)
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && this.viVoice) {
      if (interrupt) {
        window.speechSynthesis.cancel();
      }
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'vi-VN';
      utter.voice = this.viVoice;
      utter.rate = rate;
      utter.pitch = pitch;
      utter.volume = vol;
      utter.onstart = () => {
        this.speaking = true;
        musicEngine.setDuck(true);
        this.emit();
      };
      utter.onend = () => {
        this.speaking = false;
        musicEngine.setDuck(false);
        this.emit();
      };
      utter.onerror = () => {
        this.speaking = false;
        musicEngine.setDuck(false);
        this.emit();
      };
      this.speaking = true;
      musicEngine.setDuck(true);
      this.emit();
      window.speechSynthesis.speak(utter);
      this.clearBubbleLater(Math.min(6200, Math.max(2400, text.length * 80)));
      return;
    }

    // Graceful silent-TTS fallback: friendly marimba cue + clear Vietnamese subtitle on screen
    this.speaking = false;
    musicEngine.setDuck(false);
    this.emit();
    this.clearBubbleLater(Math.min(5000, Math.max(2000, text.length * 65)));
  }

  private stopAudioOnly(): void {
    if (this.activeAudio) {
      const old = this.activeAudio;
      this.activeAudio = null;
      old.onended = null;
      old.onerror = null;
      try {
        old.pause();
        old.removeAttribute('src');
        old.load();
      } catch {
        // ignore
      }
    }
    const bridge =
      typeof window !== 'undefined'
        ? (window as unknown as { AndroidBridge?: AndroidBridgeTts }).AndroidBridge
        : undefined;
    if (bridge?.stopSpeak) {
      bridge.stopSpeak();
    } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  stopSpeak(): void {
    this.playSeq += 1;
    this.stopAudioOnly();
    this.speaking = false;
    this.currentText = '';
    musicEngine.setDuck(false);
    if (this.bubbleTimer !== null) {
      window.clearTimeout(this.bubbleTimer);
      this.bubbleTimer = null;
    }
    this.emit();
  }

  async celebrate(
    fallbackText: string,
    slotId: VoiceSlotId = 'praise',
    clipId?: string
  ): Promise<void> {
    soundEngine.playSuccessFanfare();
    this.triggerHaptic(18);

    const st = store.getState();
    const useParent = st.voiceMode === 'parent_priority' || st.voiceMode === 'recorded_only';
    if (useParent) {
      const candidates: VoiceSlotId[] =
        slotId === 'praise'
          ? ['praise', 'praise_2']
          : slotId === 'math_good'
            ? ['math_good', 'praise', 'praise_2']
            : slotId === 'level_up'
              ? ['level_up', 'praise', 'praise_2']
              : [slotId];
      const chosenSlot = this.pickEnabledParentSlot(candidates);
      if (chosenSlot) {
        const played = await this.playParentSlot(chosenSlot, fallbackText, 3800);
        if (played) return;
      }
    }

    if (st.voiceMode === 'recorded_only' || st.voiceMode === 'sfx_only') {
      this.currentText = store.formatPrompt(fallbackText);
      this.speaking = false;
      this.emit();
      this.clearBubbleLater(2600);
      return;
    }

    const chosenClip = clipId ?? PRAISE_IDS[this.praiseCursor++ % PRAISE_IDS.length];
    this.speak(fallbackText, { clipId: chosenClip, interrupt: true, priority: 'essential' });
  }

  async encourage(fallbackText = 'Thử lại nha con!'): Promise<void> {
    soundEngine.playGentleTryAgain();
    const st = store.getState();
    const useParent = st.voiceMode === 'parent_priority' || st.voiceMode === 'recorded_only';
    if (useParent) {
      const chosenSlot = this.pickEnabledParentSlot(['encourage']);
      if (chosenSlot) {
        const ok = await this.playParentSlot(chosenSlot, fallbackText, 3400);
        if (ok) return;
      }
    }
    const clip = TRY_IDS[this.tryCursor++ % TRY_IDS.length];
    this.speak(fallbackText, { clipId: clip, interrupt: true, priority: 'essential' });
  }

  async speakSlotOrFallback(
    slotId: VoiceSlotId,
    fallbackText: string,
    fallbackClipId?: string,
    priority: SpeakPriority = 'essential'
  ): Promise<void> {
    const st = store.getState();
    const useParent = st.voiceMode === 'parent_priority' || st.voiceMode === 'recorded_only';
    if (useParent && store.isParentSlotEnabled(slotId) && parentRecorder.hasCached(slotId)) {
      const ok = await this.playParentSlot(slotId, fallbackText, 4000);
      if (ok) return;
    }
    this.speak(fallbackText, { clipId: fallbackClipId, interrupt: true, priority });
  }

  triggerHaptic(ms = 12): void {
    if (!store.getState().hapticsEnabled) return;
    if (typeof window === 'undefined') return;
    const bridge = (window as unknown as { AndroidBridge?: AndroidBridgeTts }).AndroidBridge;
    if (bridge?.vibrate) {
      bridge.vibrate(ms);
      return;
    }
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(ms);
      } catch {
        // ignore
      }
    }
  }
}

export const narration = new NarrationController();
