import { GameApp, PointerEventData, Scene } from '../engine/appShell';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import { DifficultyLevel, store } from '../state/store';
import { drawModeTab } from '../graphics/painter';
import { LetterMonsterMode } from './LetterMonsterMode';
import { LetterTraceMode } from './LetterTraceMode';
import { LetterSkyCatchMode } from './LetterSkyCatchMode';
import { LetterWordTrainMode } from './LetterWordTrainMode';

type LetterMode = 'monster' | 'trace' | 'catch' | 'train';

export class VietnameseLettersScene implements Scene {
  id = 'letters' as const;
  title = 'Vườn Chữ Cái Việt';
  private app!: GameApp;
  private mode: LetterMode = 'monster';
  private level: DifficultyLevel = 1;
  private selectedLetterIdx = 0;

  private monsterMode = new LetterMonsterMode(
    () => this.selectedLetterIdx,
    (idx) => {
      this.selectedLetterIdx = idx;
    },
    (idx) => {
      this.selectedLetterIdx = idx;
      this.switchMode('trace', true);
    }
  );
  private traceMode = new LetterTraceMode(
    () => this.selectedLetterIdx,
    (idx) => {
      this.selectedLetterIdx = idx;
    }
  );
  private catchMode = new LetterSkyCatchMode(
    () => this.selectedLetterIdx,
    (idx) => {
      this.selectedLetterIdx = idx;
    }
  );
  private trainMode = new LetterWordTrainMode();

  enter(app: GameApp): void {
    this.app = app;
    this.level = store.getWorldLevel('letters');
    this.switchMode('monster', false);
    narration.speak('Vườn Chữ Cái nè! Chạm hoặc kéo đúng bánh chữ cho Măm Măm ăn nha!', {
      clipId: 'letters_world_intro',
      priority: 'intro',
    });
  }

  onLevelChange(level: DifficultyLevel): void {
    this.level = level;
    this.monsterMode.onLevelChange(level);
    this.catchMode.onLevelChange(level);
    this.trainMode.onLevelChange(level);
  }

  exit(): void {
    this.monsterMode.exit();
    this.traceMode.exit();
    this.catchMode.exit();
    this.trainMode.exit();
  }

  getRepeatInstruction(): string {
    if (this.mode === 'monster') return this.monsterMode.getRepeatInstruction();
    if (this.mode === 'trace') return this.traceMode.getRepeatInstruction();
    if (this.mode === 'catch') return this.catchMode.getRepeatInstruction();
    return this.trainMode.getRepeatInstruction();
  }

  getRepeatClipId(): string {
    if (this.mode === 'monster') return 'letters_monster_intro';
    if (this.mode === 'trace') return 'letters_trace_intro';
    if (this.mode === 'catch') return 'letters_catch_intro';
    return 'letters_train_intro';
  }

  private switchMode(next: LetterMode, speakIntro = false): void {
    this.monsterMode.exit();
    this.traceMode.exit();
    this.catchMode.exit();
    this.trainMode.exit();

    this.mode = next;
    if (next === 'monster') this.monsterMode.enter(this.app, this.level, speakIntro);
    else if (next === 'trace') this.traceMode.enter(this.app, speakIntro);
    else if (next === 'catch') this.catchMode.enter(this.app, this.level, speakIntro);
    else this.trainMode.enter(this.app, this.level, speakIntro);
  }

  update(dt: number): void {
    if (this.mode === 'monster') this.monsterMode.update(dt);
    else if (this.mode === 'trace') this.traceMode.update(dt);
    else if (this.mode === 'catch') this.catchMode.update(dt);
    else this.trainMode.update(dt);
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    if (this.mode === 'monster') this.monsterMode.render(ctx, time);
    else if (this.mode === 'trace') this.traceMode.render(ctx, time);
    else if (this.mode === 'catch') this.catchMode.render(ctx, time);
    else this.trainMode.render(ctx, time);

    this.renderModeBar(ctx);
  }

  private renderModeBar(ctx: CanvasRenderingContext2D): void {
    const tabs: Array<{
      id: LetterMode;
      label: string;
      icon: 'letter_monster' | 'letter_track' | 'letter_balloon' | 'letter_train';
    }> = [
      { id: 'monster', label: 'Quái Vật Chữ', icon: 'letter_monster' },
      { id: 'trace', label: 'Đường Đua Chữ', icon: 'letter_track' },
      { id: 'catch', label: 'Khinh Khí Cầu', icon: 'letter_balloon' },
      { id: 'train', label: 'Tàu Ghép Từ', icon: 'letter_train' },
    ];
    tabs.forEach((t, i) => {
      const bx = 104 + i * 218;
      drawModeTab(ctx, bx, 14, 206, 60, {
        icon: t.icon,
        label: t.label,
        active: this.mode === t.id,
      });
    });
  }

  onPointerDown(ev: PointerEventData): void {
    if (ev.y >= 12 && ev.y <= 76) {
      const ids: LetterMode[] = ['monster', 'trace', 'catch', 'train'];
      for (let i = 0; i < 4; i++) {
        const bx = 104 + i * 218;
        if (ev.x >= bx && ev.x <= bx + 206) {
          soundEngine.playPop();
          this.switchMode(ids[i], true);
          return;
        }
      }
    }

    if (this.mode === 'monster') this.monsterMode.onPointerDown(ev);
    else if (this.mode === 'trace') this.traceMode.onPointerDown(ev);
    else if (this.mode === 'catch') this.catchMode.onPointerDown(ev);
    else this.trainMode.onPointerDown(ev);
  }

  onPointerMove(ev: PointerEventData): void {
    if (this.mode === 'monster') this.monsterMode.onPointerMove(ev);
    else if (this.mode === 'trace') this.traceMode.onPointerMove(ev);
    else if (this.mode === 'catch') this.catchMode.onPointerMove(ev);
    else this.trainMode.onPointerMove(ev);
  }

  onPointerUp(ev: PointerEventData): void {
    if (this.mode === 'monster') this.monsterMode.onPointerUp(ev);
    else if (this.mode === 'trace') this.traceMode.onPointerUp(ev);
    else if (this.mode === 'catch') this.catchMode.onPointerUp(ev);
    else this.trainMode.onPointerUp(ev);
  }
}
