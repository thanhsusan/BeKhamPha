export type AgeGroup = '3-4' | '5-6';
export type WorldId = 'town' | 'dino' | 'letters' | 'math' | 'logic' | 'family' | 'island';
export type DifficultyLevel = 1 | 2 | 3;
export type VoiceMode = 'parent_priority' | 'recorded_only' | 'bot_light' | 'sfx_only';
export type VoiceChatter = 'minimal' | 'normal';

export const LEVEL_META: Record<
  DifficultyLevel,
  { short: string; label: string; color: string; winsToAdvance: number }
> = {
  1: { short: 'Lv.1', label: 'Dễ', color: '#6BCB77', winsToAdvance: 3 },
  2: { short: 'Lv.2', label: 'Vừa', color: '#FFB703', winsToAdvance: 4 },
  3: { short: 'Lv.3', label: 'Khó', color: '#F26B5B', winsToAdvance: 5 },
};

export interface AppState {
  childName: string;
  ageGroup: AgeGroup;
  dadLabel: 'Bố' | 'Ba';
  momLabel: 'Mẹ' | 'Má';
  soundEnabled: boolean;
  musicEnabled: boolean;
  musicVolume: number;
  voiceVolume: number;
  voiceEnabled: boolean;
  parentVoiceEnabled: boolean;
  voiceMode: VoiceMode;
  voiceChatter: VoiceChatter;
  parentVoiceSlotsEnabled: Record<string, boolean>;
  hapticsEnabled: boolean;
  sessionLimitMinutes: 0 | 15 | 20 | 30;
  stars: Record<WorldId, number>;
  worldLevels: Record<WorldId, DifficultyLevel>;
  worldUnlockedLevel: Record<WorldId, DifficultyLevel>;
  worldLevelProgress: Record<WorldId, number>;
  tracedLetters: string[];
  bondingCompleted: number;
  todayDate: string;
  todayPlaySeconds: number;
}

const STORAGE_KEY = 'be_kham_pha_state_v1';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function getTodayStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createDefaultState(): AppState {
  return {
    childName: 'Bé yêu',
    ageGroup: '3-4',
    dadLabel: 'Ba',
    momLabel: 'Má',
    soundEnabled: true,
    musicEnabled: true,
    musicVolume: 0.42,
    voiceVolume: 0.85,
    voiceEnabled: true,
    parentVoiceEnabled: true,
    voiceMode: 'parent_priority',
    voiceChatter: 'minimal',
    parentVoiceSlotsEnabled: {},
    hapticsEnabled: true,
    sessionLimitMinutes: 20,
    stars: {
      town: 0,
      dino: 0,
      letters: 0,
      math: 0,
      logic: 0,
      family: 0,
      island: 0,
    },
    worldLevels: {
      town: 1,
      dino: 1,
      letters: 1,
      math: 1,
      logic: 1,
      family: 1,
      island: 1,
    },
    worldUnlockedLevel: {
      town: 1,
      dino: 1,
      letters: 1,
      math: 1,
      logic: 1,
      family: 1,
      island: 1,
    },
    worldLevelProgress: {
      town: 0,
      dino: 0,
      letters: 0,
      math: 0,
      logic: 0,
      family: 0,
      island: 0,
    },
    tracedLetters: [],
    bondingCompleted: 0,
    todayDate: getTodayStr(),
    todayPlaySeconds: 0,
  };
}

class Store {
  private state: AppState;
  private listeners = new Set<() => void>();
  private sleepListeners = new Set<() => void>();
  private levelUpListeners = new Set<(world: WorldId, newLevel: DifficultyLevel) => void>();
  private sessionElapsedSeconds = 0;
  private sleepTriggered = false;

  constructor() {
    this.state = this.load();
  }

  private load(): AppState {
    const def = createDefaultState();
    try {
      if (typeof localStorage === 'undefined') return def;
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw) as Partial<AppState>;
      const merged: AppState = {
        ...def,
        ...parsed,
        stars: { ...def.stars, ...(parsed.stars ?? {}) },
        worldLevels: { ...def.worldLevels, ...(parsed.worldLevels ?? {}) },
        worldUnlockedLevel: { ...def.worldUnlockedLevel, ...(parsed.worldUnlockedLevel ?? {}) },
        worldLevelProgress: { ...def.worldLevelProgress, ...(parsed.worldLevelProgress ?? {}) },
        parentVoiceSlotsEnabled:
          parsed.parentVoiceSlotsEnabled && typeof parsed.parentVoiceSlotsEnabled === 'object'
            ? { ...parsed.parentVoiceSlotsEnabled }
            : {},
        tracedLetters: Array.isArray(parsed.tracedLetters) ? parsed.tracedLetters : [],
      };
      // Migrate older saves that only had voiceEnabled/parentVoiceEnabled booleans
      if (!parsed.voiceMode) {
        if (!merged.voiceEnabled) {
          merged.voiceMode = merged.parentVoiceEnabled ? 'recorded_only' : 'sfx_only';
        } else if (merged.parentVoiceEnabled) {
          merged.voiceMode = 'parent_priority';
        } else {
          merged.voiceMode = 'bot_light';
        }
      }
      if (!parsed.voiceChatter) {
        merged.voiceChatter = 'minimal';
      }
      merged.musicVolume =
        typeof merged.musicVolume === 'number' && Number.isFinite(merged.musicVolume)
          ? clamp01(merged.musicVolume)
          : def.musicVolume;
      merged.voiceVolume =
        typeof merged.voiceVolume === 'number' && Number.isFinite(merged.voiceVolume)
          ? clamp01(merged.voiceVolume)
          : def.voiceVolume;
      if (merged.todayDate !== getTodayStr()) {
        merged.todayDate = getTodayStr();
        merged.todayPlaySeconds = 0;
      }
      return merged;
    } catch {
      return def;
    }
  }

  private save(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      }
    } catch {
      // Ignore storage quota errors cleanly
    }
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn());
  }

  getState(): AppState {
    return this.state;
  }

  getTotalStars(): number {
    return Object.values(this.state.stars).reduce((a, b) => a + b, 0);
  }

  update(patch: Partial<AppState>): void {
    const next: AppState = {
      ...this.state,
      ...patch,
      stars: patch.stars ? { ...this.state.stars, ...patch.stars } : this.state.stars,
      worldLevels: patch.worldLevels
        ? { ...this.state.worldLevels, ...patch.worldLevels }
        : this.state.worldLevels,
      worldUnlockedLevel: patch.worldUnlockedLevel
        ? { ...this.state.worldUnlockedLevel, ...patch.worldUnlockedLevel }
        : this.state.worldUnlockedLevel,
      worldLevelProgress: patch.worldLevelProgress
        ? { ...this.state.worldLevelProgress, ...patch.worldLevelProgress }
        : this.state.worldLevelProgress,
      parentVoiceSlotsEnabled: patch.parentVoiceSlotsEnabled
        ? { ...this.state.parentVoiceSlotsEnabled, ...patch.parentVoiceSlotsEnabled }
        : this.state.parentVoiceSlotsEnabled,
    };
    if (patch.musicVolume !== undefined && Number.isFinite(patch.musicVolume)) {
      next.musicVolume = clamp01(patch.musicVolume);
    }
    if (patch.voiceVolume !== undefined && Number.isFinite(patch.voiceVolume)) {
      next.voiceVolume = clamp01(patch.voiceVolume);
    }
    // Keep legacy boolean flags synchronized with voiceMode
    if (patch.voiceMode) {
      next.voiceEnabled = patch.voiceMode === 'parent_priority' || patch.voiceMode === 'bot_light';
      next.parentVoiceEnabled =
        patch.voiceMode === 'parent_priority' || patch.voiceMode === 'recorded_only';
    }
    this.state = next;
    this.save();
    this.notify();
  }

  getWorldLevel(world: WorldId): DifficultyLevel {
    const lv = this.state.worldLevels[world] ?? 1;
    return lv === 2 ? 2 : lv === 3 ? 3 : 1;
  }

  setWorldLevel(world: WorldId, level: DifficultyLevel): void {
    this.state = {
      ...this.state,
      worldLevels: { ...this.state.worldLevels, [world]: level },
      worldLevelProgress: { ...this.state.worldLevelProgress, [world]: 0 },
    };
    this.save();
    this.notify();
  }

  getWorldProgress(world: WorldId): { done: number; needed: number; level: DifficultyLevel } {
    const level = this.getWorldLevel(world);
    const needed = LEVEL_META[level].winsToAdvance;
    const done = Math.min(needed, this.state.worldLevelProgress[world] ?? 0);
    return { done, needed, level };
  }

  recordWorldWin(world: WorldId, stars = 1): { leveledUp: boolean; newLevel: DifficultyLevel } {
    const curLevel = this.getWorldLevel(world);
    const needed = LEVEL_META[curLevel].winsToAdvance;
    const nextStars = {
      ...this.state.stars,
      [world]: (this.state.stars[world] ?? 0) + stars,
    };
    let nextProg = (this.state.worldLevelProgress[world] ?? 0) + 1;
    let nextLevel = curLevel;
    let nextUnlocked = this.state.worldUnlockedLevel[world] ?? 1;
    let leveledUp = false;

    if (nextProg >= needed) {
      if (curLevel < 3) {
        nextProg = 0;
        nextLevel = (curLevel + 1) as DifficultyLevel;
        if (nextLevel > nextUnlocked) nextUnlocked = nextLevel;
        leveledUp = true;
      } else {
        nextProg = needed;
      }
    }

    this.state = {
      ...this.state,
      stars: nextStars,
      worldLevels: { ...this.state.worldLevels, [world]: nextLevel },
      worldUnlockedLevel: { ...this.state.worldUnlockedLevel, [world]: nextUnlocked },
      worldLevelProgress: { ...this.state.worldLevelProgress, [world]: nextProg },
    };
    this.save();
    this.notify();
    if (leveledUp) {
      this.levelUpListeners.forEach((fn) => fn(world, nextLevel));
    }
    return { leveledUp, newLevel: nextLevel };
  }

  isParentSlotEnabled(slotId: string): boolean {
    const map = this.state.parentVoiceSlotsEnabled;
    if (map && slotId in map) return Boolean(map[slotId]);
    return true;
  }

  setParentSlotEnabled(slotId: string, enabled: boolean): void {
    this.state = {
      ...this.state,
      parentVoiceSlotsEnabled: { ...this.state.parentVoiceSlotsEnabled, [slotId]: enabled },
    };
    this.save();
    this.notify();
  }

  addStars(world: WorldId, count = 1): void {
    this.recordWorldWin(world, count);
  }

  /**
   * Quietly logs open-ended Montessori play exploration without firing loud level-up banners.
   */
  recordDiscovery(world: WorldId, count = 1): void {
    this.state = {
      ...this.state,
      stars: {
        ...this.state.stars,
        [world]: (this.state.stars[world] ?? 0) + count,
      },
    };
    this.save();
    this.notify();
  }

  markLetterTraced(letter: string): void {
    if (!this.state.tracedLetters.includes(letter)) {
      this.state = {
        ...this.state,
        tracedLetters: [...this.state.tracedLetters, letter],
      };
      this.save();
      this.notify();
    }
  }

  incrementBonding(): void {
    this.state = {
      ...this.state,
      bondingCompleted: this.state.bondingCompleted + 1,
    };
    this.save();
    this.notify();
  }

  resetProgress(): void {
    const def = createDefaultState();
    this.state = {
      ...this.state,
      stars: def.stars,
      worldLevels: def.worldLevels,
      worldUnlockedLevel: def.worldUnlockedLevel,
      worldLevelProgress: def.worldLevelProgress,
      tracedLetters: [],
      bondingCompleted: 0,
      todayPlaySeconds: 0,
    };
    this.save();
    this.notify();
  }

  formatPrompt(template: string): string {
    const name = this.state.childName.trim() || 'Bé yêu';
    return template
      .replace(/\{name\}/g, name)
      .replace(/\{dad\}/g, this.state.dadLabel)
      .replace(/\{mom\}/g, this.state.momLabel);
  }

  tickPlaySecond(): void {
    const today = getTodayStr();
    if (this.state.todayDate !== today) {
      this.state.todayDate = today;
      this.state.todayPlaySeconds = 0;
    }
    this.state.todayPlaySeconds += 1;
    this.sessionElapsedSeconds += 1;
    if (this.state.todayPlaySeconds % 10 === 0) {
      this.save();
    }
    if (
      this.state.sessionLimitMinutes > 0 &&
      !this.sleepTriggered &&
      this.sessionElapsedSeconds >= this.state.sessionLimitMinutes * 60
    ) {
      this.sleepTriggered = true;
      this.sleepListeners.forEach((fn) => fn());
    }
  }

  extendSession(minutes = 15): void {
    this.sleepTriggered = false;
    this.sessionElapsedSeconds = Math.max(
      0,
      this.state.sessionLimitMinutes * 60 - minutes * 60
    );
    this.notify();
  }

  getRemainingMinutes(): number {
    if (this.state.sessionLimitMinutes <= 0) return Infinity;
    const rem = this.state.sessionLimitMinutes * 60 - this.sessionElapsedSeconds;
    return Math.max(0, Math.ceil(rem / 60));
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  onSleepTrigger(fn: () => void): () => void {
    this.sleepListeners.add(fn);
    return () => this.sleepListeners.delete(fn);
  }

  onLevelUp(fn: (world: WorldId, newLevel: DifficultyLevel) => void): () => void {
    this.levelUpListeners.add(fn);
    return () => this.levelUpListeners.delete(fn);
  }
}

export const store = new Store();
