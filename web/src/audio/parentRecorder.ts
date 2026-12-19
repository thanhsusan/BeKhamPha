export type VoiceSlotId =
  | 'praise'
  | 'praise_2'
  | 'level_up'
  | 'encourage'
  | 'welcome'
  | 'math_good'
  | 'hello_family'
  | 'rest';

export interface VoiceSlotMeta {
  id: VoiceSlotId;
  label: string;
  category: string;
  suggestion: string;
}

export const VOICE_SLOTS: VoiceSlotMeta[] = [
  {
    id: 'praise',
    label: 'Lời khen 1',
    category: 'Khi bé làm đúng',
    suggestion: '"Giỏi quá con trai ơi! Ba Má thương con lắm luôn!"',
  },
  {
    id: 'praise_2',
    label: 'Lời khen 2 (xoay vòng)',
    category: 'Khi bé làm đúng',
    suggestion: '"Hay quá trời! Con giỏi số một nhà mình rồi nè!"',
  },
  {
    id: 'level_up',
    label: 'Chúc mừng lên cấp',
    category: 'Khi qua Level',
    suggestion: '"Hoan hô! Con lên cấp mới rồi, giỏi xuất sắc luôn!"',
  },
  {
    id: 'encourage',
    label: 'Lời cổ vũ thử lại',
    category: 'Khi chưa đúng',
    suggestion: '"Không sao đâu con yêu, mình thử lại thêm lần nữa nha!"',
  },
  {
    id: 'welcome',
    label: 'Lời chào mở app',
    category: 'Chào hỏi',
    suggestion: '"Chào con trai cưng! Hôm nay mình chơi chút xíu nha!"',
  },
  {
    id: 'math_good',
    label: 'Khen học chữ & toán',
    category: 'Học tập',
    suggestion: '"Con đọc chữ và đếm số giỏi quá, Ba Má tự hào lắm!"',
  },
  {
    id: 'hello_family',
    label: 'Lời nhắn yêu thương',
    category: 'Gắn kết',
    suggestion: '"Chơi xong nhớ lại ôm Ba Má một cái thiệt chặt nha!"',
  },
  {
    id: 'rest',
    label: 'Nhắc nghỉ mắt',
    category: 'Bảo vệ mắt',
    suggestion: '"Tới giờ cho mắt nghỉ rồi con ơi, cất máy lại ôm Ba Má nha!"',
  },
];

interface AndroidBridgeType {
  speak?: (text: string, rate: number, pitch: number, interrupt: boolean) => void;
  stopSpeak?: () => void;
  vibrate?: (ms: number) => void;
  startRecording?: (slot: string) => void;
  stopRecording?: (slot: string) => void;
  saveRecordingBase64?: (slot: string, base64Data: string, ext: string) => boolean;
  playRecording?: (slot: string) => void;
  deleteRecording?: (slot: string) => void;
  hasRecording?: (slot: string) => boolean;
  getDeviceInfo?: () => string;
}

function getBridge(): AndroidBridgeType | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AndroidBridge?: AndroidBridgeType };
  return w.AndroidBridge ?? null;
}

const DB_NAME = 'be_kham_pha_voices';
const STORE_NAME = 'slots';

function openVoiceDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(slot: VoiceSlotId): Promise<Blob | null> {
  const db = await openVoiceDb();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const st = tx.objectStore(STORE_NAME);
    const req = st.get(slot);
    req.onsuccess = () => resolve((req.result as Blob) ?? null);
    req.onerror = () => resolve(null);
  });
}

async function idbPut(slot: VoiceSlotId, blob: Blob): Promise<void> {
  const db = await openVoiceDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(blob, slot);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDelete(slot: VoiceSlotId): Promise<void> {
  const db = await openVoiceDb();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(slot);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export interface RecorderEvent {
  type: 'recording_started' | 'recording_stopped' | 'playback_done' | 'error';
  slot?: string;
  message?: string;
}

class ParentRecorder {
  private mediaRecorder: MediaRecorder | null = null;
  private chunks: BlobPart[] = [];
  private activeStream: MediaStream | null = null;
  private activeSlot: VoiceSlotId | null = null;
  private cachedPresence: Record<VoiceSlotId, boolean> = {
    praise: false,
    praise_2: false,
    level_up: false,
    encourage: false,
    welcome: false,
    math_good: false,
    hello_family: false,
    rest: false,
  };
  private currentAudio: HTMLAudioElement | null = null;
  private listeners = new Set<(ev: RecorderEvent) => void>();

  constructor() {
    if (typeof window !== 'undefined') {
      (window as unknown as { __onRecorderEvent?: (raw: string) => void }).__onRecorderEvent = (raw: string) => {
        try {
          const ev = JSON.parse(raw) as RecorderEvent;
          if (ev.type === 'recording_stopped' && ev.slot) {
            this.cachedPresence[ev.slot as VoiceSlotId] = true;
          }
          this.listeners.forEach((fn) => fn(ev));
        } catch {
          // ignore
        }
      };
      void this.refreshCache();
    }
  }

  onEvent(fn: (ev: RecorderEvent) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  async refreshCache(): Promise<Record<VoiceSlotId, boolean>> {
    const bridge = getBridge();
    if (bridge?.hasRecording) {
      for (const s of VOICE_SLOTS) {
        this.cachedPresence[s.id] = Boolean(bridge.hasRecording(s.id));
      }
      return { ...this.cachedPresence };
    }
    if (typeof indexedDB !== 'undefined') {
      for (const s of VOICE_SLOTS) {
        const blob = await idbGet(s.id);
        this.cachedPresence[s.id] = Boolean(blob && blob.size > 0);
      }
    }
    return { ...this.cachedPresence };
  }

  hasCached(slot: VoiceSlotId): boolean {
    const bridge = getBridge();
    if (bridge?.hasRecording) {
      this.cachedPresence[slot] = Boolean(bridge.hasRecording(slot));
    }
    return this.cachedPresence[slot];
  }

  async startRecording(slot: VoiceSlotId): Promise<void> {
    const bridge = getBridge();
    if (bridge?.startRecording) {
      this.activeSlot = slot;
      bridge.startRecording(slot);
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.listeners.forEach((fn) =>
        fn({ type: 'error', slot, message: 'Trình duyệt không hỗ trợ ghi âm micro.' })
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.activeStream = stream;
      this.activeSlot = slot;
      this.chunks = [];

      const mime = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      this.mediaRecorder = rec;
      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) this.chunks.push(e.data);
      };
      rec.onstop = async () => {
        const blob = new Blob(this.chunks, { type: rec.mimeType || 'audio/webm' });
        if (blob.size > 0) {
          await idbPut(slot, blob);
          this.cachedPresence[slot] = true;
        }
        this.cleanupStream();
        this.listeners.forEach((fn) => fn({ type: 'recording_stopped', slot }));
      };
      rec.start();
      this.listeners.forEach((fn) => fn({ type: 'recording_started', slot }));
    } catch {
      this.cleanupStream();
      this.listeners.forEach((fn) =>
        fn({
          type: 'error',
          slot,
          message: 'Chưa được cấp quyền Micro. Hãy cho phép Micro để ghi âm nhé.',
        })
      );
    }
  }

  stopRecording(slot?: VoiceSlotId): void {
    const target = slot ?? this.activeSlot ?? 'praise';
    const bridge = getBridge();
    if (bridge?.stopRecording) {
      bridge.stopRecording(target);
      this.activeSlot = null;
      return;
    }
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }
    this.activeSlot = null;
  }

  private cleanupStream(): void {
    if (this.activeStream) {
      this.activeStream.getTracks().forEach((t) => t.stop());
      this.activeStream = null;
    }
    this.mediaRecorder = null;
  }

  async playRecording(slot: VoiceSlotId): Promise<boolean> {
    const bridge = getBridge();
    if (bridge?.playRecording) {
      if (!this.hasCached(slot)) return false;
      bridge.playRecording(slot);
      return true;
    }
    if (typeof indexedDB === 'undefined') return false;
    const blob = await idbGet(slot);
    if (!blob) {
      this.cachedPresence[slot] = false;
      return false;
    }
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio = null;
    }
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    this.currentAudio = audio;
    audio.onended = () => {
      URL.revokeObjectURL(url);
      this.listeners.forEach((fn) => fn({ type: 'playback_done', slot }));
    };
    await audio.play().catch(() => {});
    return true;
  }

  async importAudioFile(slot: VoiceSlotId, file: File): Promise<boolean> {
    if (!file || file.size === 0 || file.size > 5 * 1024 * 1024) {
      this.listeners.forEach((fn) =>
        fn({
          type: 'error',
          slot,
          message: 'File âm thanh phải nhỏ hơn 5 MB (MP3/M4A/WAV/OGG).',
        })
      );
      return false;
    }

    const extMatch = /\.([a-z0-9]+)$/i.exec(file.name);
    const ext = extMatch ? extMatch[1].toLowerCase() : 'mp3';
    const bridge = getBridge();
    if (bridge?.saveRecordingBase64) {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let bin = '';
      for (let i = 0; i < bytes.length; i += 8192) {
        bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
      }
      const ok = Boolean(bridge.saveRecordingBase64(slot, btoa(bin), ext));
      if (ok) this.cachedPresence[slot] = true;
      return ok;
    }

    if (typeof indexedDB !== 'undefined') {
      await idbPut(slot, file);
      this.cachedPresence[slot] = true;
      this.listeners.forEach((fn) => fn({ type: 'recording_stopped', slot }));
      return true;
    }
    return false;
  }

  getRecordedCount(): number {
    return VOICE_SLOTS.filter((s) => this.cachedPresence[s.id]).length;
  }

  async deleteRecording(slot: VoiceSlotId): Promise<void> {
    const bridge = getBridge();
    if (bridge?.deleteRecording) {
      bridge.deleteRecording(slot);
      this.cachedPresence[slot] = false;
      return;
    }
    if (typeof indexedDB !== 'undefined') {
      await idbDelete(slot);
    }
    this.cachedPresence[slot] = false;
  }
}

export const parentRecorder = new ParentRecorder();
