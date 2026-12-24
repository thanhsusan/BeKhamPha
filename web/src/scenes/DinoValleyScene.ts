import { GameApp, PointerEventData, Scene } from '../engine/appShell';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import { DifficultyLevel, store } from '../state/store';
import { DEFAULT_DINO_PARTNER, DinoPartnerState } from '../data/dinoWorldData';
import { drawModeTab } from '../graphics/painter';
import { DinoNurseryMode } from './DinoNurseryMode';
import { DinoAdventureMode } from './DinoAdventureMode';
import { FossilMemoryGame } from './FossilMemoryGame';
import { DinoClinicMode } from './DinoClinicMode';

type DinoMode = 'nursery' | 'adventure' | 'dig' | 'clinic';

export class DinoValleyScene implements Scene {
  id = 'dino' as const;
  title = 'Thung Lũng Khủng Long';
  private app!: GameApp;
  private mode: DinoMode = 'nursery';
  private level: DifficultyLevel = 1;
  private partner: DinoPartnerState = { ...DEFAULT_DINO_PARTNER };

  private nurseryMode = new DinoNurseryMode(
    () => this.partner,
    (next) => {
      this.partner = { ...next };
    },
    () => this.switchMode('adventure', true)
  );
  private adventureMode = new DinoAdventureMode(() => this.partner);
  private fossilGame = new FossilMemoryGame('dino');
  private clinicMode = new DinoClinicMode();

  enter(app: GameApp): void {
    this.app = app;
    this.level = store.getWorldLevel('dino');
    this.fossilGame.attach(app);
    this.switchMode('nursery', false);
    narration.speak('Thung lũng Khủng long nè! Chạm đồ ăn cho khủng long ăn lớn nhanh nha!', {
      clipId: 'dino_world_intro',
      priority: 'intro',
    });
  }

  onLevelChange(level: DifficultyLevel): void {
    this.level = level;
    this.nurseryMode.onLevelChange(level);
    this.adventureMode.onLevelChange(level);
    this.fossilGame.setWorldDifficulty(level);
    this.clinicMode.onLevelChange(level);
  }

  exit(): void {
    this.nurseryMode.exit();
    this.adventureMode.exit();
    this.fossilGame.exit();
    this.clinicMode.exit();
  }

  getRepeatInstruction(): string {
    if (this.mode === 'nursery') return this.nurseryMode.getRepeatInstruction();
    if (this.mode === 'adventure') return this.adventureMode.getRepeatInstruction();
    if (this.mode === 'dig') return this.fossilGame.getRepeatInstruction();
    return this.clinicMode.getRepeatInstruction();
  }

  getRepeatClipId(): string {
    if (this.mode === 'nursery') return 'dino_nursery_intro';
    if (this.mode === 'adventure') return 'dino_adventure_intro';
    if (this.mode === 'dig') return 'fossil_dig_intro';
    return 'dino_clinic_intro';
  }

  private switchMode(next: DinoMode, speakIntro = false): void {
    this.nurseryMode.exit();
    this.adventureMode.exit();
    this.fossilGame.exit();
    this.clinicMode.exit();

    this.mode = next;
    if (next === 'nursery') {
      this.nurseryMode.enter(this.app, this.level, speakIntro);
    } else if (next === 'adventure') {
      this.adventureMode.enter(this.app, this.level, speakIntro);
    } else if (next === 'dig') {
      this.fossilGame.enterStage(this.fossilGame.getCurrentStage(), speakIntro);
    } else {
      this.clinicMode.enter(this.app, this.level, speakIntro);
    }
  }

  update(dt: number): void {
    if (this.mode === 'nursery') this.nurseryMode.update(dt);
    else if (this.mode === 'adventure') this.adventureMode.update(dt);
    else if (this.mode === 'dig') this.fossilGame.update(dt);
    else this.clinicMode.update(dt);
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    if (this.mode === 'nursery') this.nurseryMode.render(ctx, time);
    else if (this.mode === 'adventure') this.adventureMode.render(ctx, time);
    else if (this.mode === 'dig') this.fossilGame.render(ctx, time);
    else this.clinicMode.render(ctx, time);

    this.renderModeBar(ctx);
  }

  private renderModeBar(ctx: CanvasRenderingContext2D): void {
    const tabs: Array<{
      id: DinoMode;
      label: string;
      icon: 'dino_nest' | 'dino_run' | 'fossil_card' | 'dino_clinic';
    }> = [
      { id: 'nursery', label: 'Chăm Nuôi', icon: 'dino_nest' },
      { id: 'adventure', label: 'Phiêu Lưu', icon: 'dino_run' },
      { id: 'dig', label: 'Đào Lật Thẻ', icon: 'fossil_card' },
      { id: 'clinic', label: 'Bác Sĩ Dino', icon: 'dino_clinic' },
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
      const ids: DinoMode[] = ['nursery', 'adventure', 'dig', 'clinic'];
      for (let i = 0; i < 4; i++) {
        const bx = 104 + i * 218;
        if (ev.x >= bx && ev.x <= bx + 206) {
          soundEngine.playPop();
          this.switchMode(ids[i], true);
          return;
        }
      }
    }

    if (this.mode === 'nursery') this.nurseryMode.onPointerDown(ev);
    else if (this.mode === 'adventure') this.adventureMode.onPointerDown(ev);
    else if (this.mode === 'dig') this.fossilGame.onPointerDown(ev);
    else this.clinicMode.onPointerDown(ev);
  }

  onPointerMove(ev: PointerEventData): void {
    if (this.mode === 'nursery') this.nurseryMode.onPointerMove(ev);
    else if (this.mode === 'adventure') this.adventureMode.onPointerMove(ev);
    else if (this.mode === 'dig') this.fossilGame.onPointerMove(ev);
    else this.clinicMode.onPointerMove(ev);
  }

  onPointerUp(ev: PointerEventData): void {
    if (this.mode === 'nursery') this.nurseryMode.onPointerUp(ev);
    else if (this.mode === 'adventure') this.adventureMode.onPointerUp(ev);
    else if (this.mode === 'dig') this.fossilGame.onPointerUp(ev);
    else this.clinicMode.onPointerUp(ev);
  }
}
