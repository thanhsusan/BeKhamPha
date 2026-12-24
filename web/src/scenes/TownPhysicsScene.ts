import { GameApp, PointerEventData, Scene } from '../engine/appShell';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import { DifficultyLevel, store } from '../state/store';
import { CustomVehicleConfig, DEFAULT_CUSTOM_VEHICLE } from '../data/vehicleWorldData';
import { drawModeTab } from '../graphics/painter';
import { TownDriveMode } from './TownDriveMode';
import { TownGarageMode } from './TownGarageMode';
import { TownRescueMode } from './TownRescueMode';
import { TownRailMode } from './TownRailMode';

type TownMode = 'drive' | 'garage' | 'rescue' | 'rail';

export class TownPhysicsScene implements Scene {
  id = 'town' as const;
  title = 'Thành Phố Xe Cộ';
  private app!: GameApp;
  private mode: TownMode = 'drive';
  private level: DifficultyLevel = 1;
  private customVehicle: CustomVehicleConfig = { ...DEFAULT_CUSTOM_VEHICLE };

  private driveMode = new TownDriveMode(() => this.customVehicle);
  private garageMode = new TownGarageMode(
    () => this.customVehicle,
    (cfg) => {
      this.customVehicle = { ...cfg };
    },
    () => this.switchMode('drive', true)
  );
  private rescueMode = new TownRescueMode();
  private railMode = new TownRailMode();

  enter(app: GameApp): void {
    this.app = app;
    this.level = store.getWorldLevel('town');
    this.switchMode('drive', false);
    narration.speak('Thành phố Xe cộ nè! Giữ nút chạy để lái xe vượt đồi nha!', {
      clipId: 'town_world_intro',
      priority: 'intro',
    });
  }

  onLevelChange(level: DifficultyLevel): void {
    this.level = level;
    this.driveMode.onLevelChange(level);
    this.rescueMode.onLevelChange(level);
    this.railMode.onLevelChange(level);
  }

  exit(): void {
    this.driveMode.exit();
    this.garageMode.exit();
    this.rescueMode.exit();
    this.railMode.exit();
  }

  getRepeatInstruction(): string {
    if (this.mode === 'drive') return this.driveMode.getRepeatInstruction();
    if (this.mode === 'garage') return this.garageMode.getRepeatInstruction();
    if (this.mode === 'rescue') return this.rescueMode.getRepeatInstruction();
    return this.railMode.getRepeatInstruction();
  }

  getRepeatClipId(): string {
    if (this.mode === 'drive') return 'town_drive_intro';
    if (this.mode === 'garage') return 'town_garage_intro';
    if (this.mode === 'rescue') return this.rescueMode.getRepeatClipId();
    return 'town_rail_intro';
  }

  private switchMode(next: TownMode, speakIntro = false): void {
    this.driveMode.exit();
    this.garageMode.exit();
    this.rescueMode.exit();
    this.railMode.exit();

    this.mode = next;
    if (next === 'drive') this.driveMode.enter(this.app, this.level, speakIntro);
    else if (next === 'garage') this.garageMode.enter(this.app, speakIntro);
    else if (next === 'rescue') this.rescueMode.enter(this.app, this.level, speakIntro);
    else this.railMode.enter(this.app, this.level, speakIntro);
  }

  update(dt: number): void {
    if (this.mode === 'drive') this.driveMode.update(dt);
    else if (this.mode === 'garage') this.garageMode.update(dt);
    else if (this.mode === 'rescue') this.rescueMode.update(dt);
    else this.railMode.update(dt);
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    if (this.mode === 'drive') this.driveMode.render(ctx, time);
    else if (this.mode === 'garage') this.garageMode.render(ctx, time);
    else if (this.mode === 'rescue') this.rescueMode.render(ctx, time);
    else this.railMode.render(ctx, time);

    this.renderModeBar(ctx);
  }

  private renderModeBar(ctx: CanvasRenderingContext2D): void {
    const tabs: Array<{
      id: TownMode;
      label: string;
      icon: 'drive_car' | 'wrench_paint' | 'fire_hose' | 'rail_switch';
    }> = [
      { id: 'drive', label: 'Lái Xe Đua', icon: 'drive_car' },
      { id: 'garage', label: 'Xưởng Độ Xe', icon: 'wrench_paint' },
      { id: 'rescue', label: 'Cứu Hộ', icon: 'fire_hose' },
      { id: 'rail', label: 'Đường Ray', icon: 'rail_switch' },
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
      const ids: TownMode[] = ['drive', 'garage', 'rescue', 'rail'];
      for (let i = 0; i < 4; i++) {
        const bx = 104 + i * 218;
        if (ev.x >= bx && ev.x <= bx + 206) {
          soundEngine.playPop();
          this.switchMode(ids[i], true);
          return;
        }
      }
    }

    if (this.mode === 'drive') this.driveMode.onPointerDown(ev);
    else if (this.mode === 'garage') this.garageMode.onPointerDown(ev);
    else if (this.mode === 'rescue') this.rescueMode.onPointerDown(ev);
    else this.railMode.onPointerDown(ev);
  }

  onPointerMove(ev: PointerEventData): void {
    if (this.mode === 'drive') this.driveMode.onPointerMove(ev);
    else if (this.mode === 'garage') this.garageMode.onPointerMove(ev);
    else if (this.mode === 'rescue') this.rescueMode.onPointerMove(ev);
    else this.railMode.onPointerMove(ev);
  }

  onPointerUp(ev: PointerEventData): void {
    if (this.mode === 'drive') this.driveMode.onPointerUp(ev);
    else if (this.mode === 'garage') this.garageMode.onPointerUp(ev);
    else if (this.mode === 'rescue') this.rescueMode.onPointerUp(ev);
    else this.railMode.onPointerUp(ev);
  }
}
