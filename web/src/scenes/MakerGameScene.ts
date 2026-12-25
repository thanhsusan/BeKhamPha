import { GameApp, PointerEventData, Scene, getVisibleWorldBounds } from '../engine/appShell';
import { LOGICAL_H, LOGICAL_W } from '../engine/physics';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import { DifficultyLevel, store } from '../state/store';
import { drawBgCover, drawSprite } from '../assets/spriteLoader';
import { drawStarPath } from '../engine/particles';
import {
  FONT_DISPLAY,
  INK,
  drawCrispText,
  drawIconArrow,
  drawIconDice,
  drawIconDrop,
  drawIconFlame,
  drawIconPlay,
  drawIconWrench,
  drawPillBadge,
  drawRoundedCard,
  drawSoftShadow,
  roundRectPath,
} from '../graphics/uiKit';
import {
  CHASSIS_LIST,
  CHASSIS_SPECS,
  COURSE_LIST,
  ContraptionBuild,
  CourseId,
  MakerSave,
  PART_LIST,
  PART_SPECS,
  PartId,
  SocketSlot,
  computeContraptionStats,
  getCourseSpec,
  loadMakerSave,
  randomContraptionBuild,
  sampleCourseTerrainY,
  saveMakerSave,
} from '../maker/makerCatalog';
import { ContraptionPhysics } from '../maker/contraptionPhysics';
import { MissionOverlay } from '../maker/missionOverlay';

type SceneMode = 'workshop' | 'field';

interface DragPartState {
  partId: PartId;
  x: number;
  y: number;
}

const WORKBENCH_CX = 588;
const WORKBENCH_CY = 362;
const WORKBENCH_SCALE = 1.48;

export class MakerGameScene implements Scene {
  id = 'maker' as const;
  title = 'Xưởng Chế Tạo Của Bé';
  hideBackButton = true;
  levelWorldId = 'town' as const;

  private app!: GameApp;
  private save: MakerSave = loadMakerSave();
  private mode: SceneMode = 'workshop';
  private level: DifficultyLevel = 1;
  private sim: ContraptionPhysics | null = null;
  private missionOverlay: MissionOverlay;
  private dragPart: DragPartState | null = null;
  private curtain = 0; // 0 = open, 1 = closed transition
  private curtainTarget: SceneMode | null = null;
  private craftBounce = 0;
  private dustTimer = 0;
  private hornBounce = 0;
  private goalTriggered = false;
  private sinkTipPlayed = false;

  // Field touch controls
  private holdGas = false;
  private holdRev = false;
  private holdFly = false;
  private holdSpray = false;
  private gasPid: number | null = null;
  private revPid: number | null = null;
  private flyPid: number | null = null;
  private sprayPid: number | null = null;
  private keyDown: (e: KeyboardEvent) => void;
  private keyUp: (e: KeyboardEvent) => void;

  constructor() {
    this.missionOverlay = new MissionOverlay({
      onMissionCleared: () => {
        if (this.sim) {
          this.sim.gateSolved = true;
        }
      },
      onBackToWorkshop: () => this.transitionTo('workshop'),
      onNextCourse: () => {
        const idx = COURSE_LIST.findIndex((c) => c.id === this.save.courseId);
        const next = COURSE_LIST[(idx + 1) % COURSE_LIST.length].id;
        this.save.courseId = next;
        saveMakerSave(this.save);
        this.launchFieldRun();
      },
    });

    this.keyDown = (e: KeyboardEvent) => {
      if (this.mode !== 'field' || this.missionOverlay.isOpen()) return;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.holdGas = true;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.holdRev = true;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        this.holdFly = true;
        this.sim?.triggerJump();
      }
      if (e.code === 'KeyF') this.holdSpray = true;
    };
    this.keyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.holdGas = false;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.holdRev = false;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') this.holdFly = false;
      if (e.code === 'KeyF') this.holdSpray = false;
    };
  }

  enter(app: GameApp): void {
    this.app = app;
    this.save = loadMakerSave();
    this.level = store.getWorldLevel('town');
    this.mode = 'workshop';
    this.curtain = 0;
    this.curtainTarget = null;
    this.missionOverlay.close();
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.keyDown);
      window.addEventListener('keyup', this.keyUp);
    }
    narration.speak(
      'Chào con đến Xưởng Chế Tạo! Chọn xe rồi gắn bánh, cánh hay phao xong bấm Chạy Thử nha!',
      { clipId: 'maker_welcome', priority: 'intro' }
    );
  }

  exit(): void {
    this.releaseAllControls();
    this.sim?.dispose();
    this.sim = null;
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.keyDown);
      window.removeEventListener('keyup', this.keyUp);
    }
  }

  onBack(): boolean {
    if (this.missionOverlay.isOpen() && !this.missionOverlay.isVictory()) {
      this.missionOverlay.close();
      return true;
    }
    if (this.mode === 'field') {
      this.transitionTo('workshop');
      return true;
    }
    return false;
  }

  onLevelChange(level: DifficultyLevel): void {
    this.level = level;
    if (this.mode === 'field' && !this.missionOverlay.isOpen()) {
      this.launchFieldRun();
    }
  }

  getRepeatInstruction(): string {
    if (this.missionOverlay.isOpen()) {
      return this.missionOverlay.getRepeatInfo().text;
    }
    if (this.mode === 'workshop') {
      return 'Chạm hoặc kéo đồ chơi bên dưới gắn vô khung rồi bấm nút xanh Chạy Thử nha!';
    }
    return 'Giữ nút chạy để tiến lên, bấm nút bay hoặc nhảy vượt qua chướng ngại nha!';
  }

  getRepeatClipId(): string | undefined {
    if (this.missionOverlay.isOpen()) {
      return this.missionOverlay.getRepeatInfo().clipId;
    }
    return this.mode === 'workshop' ? 'maker_workshop_tip' : 'maker_drive_tip';
  }

  private releaseAllControls(): void {
    this.holdGas = false;
    this.holdRev = false;
    this.holdFly = false;
    this.holdSpray = false;
    this.gasPid = null;
    this.revPid = null;
    this.flyPid = null;
    this.sprayPid = null;
  }

  private transitionTo(next: SceneMode): void {
    if (this.curtainTarget !== null) return;
    this.releaseAllControls();
    this.dragPart = null;
    this.curtainTarget = next;
    this.curtain = 0.02;
    soundEngine.playWoodClack(0.65, 1.05);
  }

  private launchFieldRun(): void {
    this.releaseAllControls();
    this.sim?.dispose();
    this.sim = new ContraptionPhysics(this.save.build, this.save.courseId, this.level);
    this.goalTriggered = false;
    this.sinkTipPlayed = false;
    this.missionOverlay.close();
    this.mode = 'field';
    const course = getCourseSpec(this.save.courseId);
    narration.speak(course.introText, { clipId: course.introClipId, priority: 'intro' });
  }

  update(dt: number): void {
    if (this.craftBounce > 0) this.craftBounce = Math.max(0, this.craftBounce - dt * 4);
    if (this.hornBounce > 0) this.hornBounce = Math.max(0, this.hornBounce - dt * 3.8);

    // Smooth wooden curtain transition between Workshop & Field
    if (this.curtainTarget !== null) {
      this.curtain += dt * 4.4;
      if (this.curtain >= 1) {
        const dest = this.curtainTarget;
        this.curtainTarget = null;
        if (dest === 'field') {
          this.launchFieldRun();
        } else {
          this.sim?.dispose();
          this.sim = null;
          this.missionOverlay.close();
          this.mode = 'workshop';
          narration.speak('Chạm hoặc kéo đồ chơi bên dưới gắn vô khung rồi bấm nút xanh Chạy Thử nha!', {
            clipId: 'maker_workshop_tip',
            priority: 'intro',
          });
        }
      }
      return;
    } else if (this.curtain > 0) {
      this.curtain = Math.max(0, this.curtain - dt * 4.4);
    }

    if (this.mode !== 'field' || !this.sim) return;

    if (this.missionOverlay.isOpen()) {
      this.missionOverlay.update(dt);
      return;
    }

    const ev = this.sim.step(
      dt,
      {
        gas: this.holdGas,
        reverse: this.holdRev,
        fly: this.holdFly,
        spray: this.holdSpray,
      },
      this.app.time
    );

    const camX = this.getCameraX();
    const sx = this.sim.getX() - camX;
    const sy = this.sim.getY();

    if (ev.collectedStar) {
      store.recordWorldWin('math', 1);
      soundEngine.playMarimba(3 + (this.sim.starsCollected % 5), 0.25);
      this.app.particles.burstStars(sx, sy - 20, 10);
    }
    if (ev.hitCrate) {
      soundEngine.playWoodClack(0.7, 0.92 + Math.random() * 0.22);
    }
    if (ev.duckRescue) {
      soundEngine.playSqueakDuck();
      this.app.particles.burstStars(sx, sy, 14);
      if (!this.sinkTipPlayed) {
        this.sinkTipPlayed = true;
        narration.speak('Ôi ục ục! Phao vịt cứu lên rồi! Về xưởng gắn thêm phao nổi thử lại nha!', {
          clipId: 'maker_water_sink',
          priority: 'essential',
        });
      }
    }
    if (ev.inWaterSplash) {
      soundEngine.playSplash();
    }
    if (ev.fireHit) {
      this.app.particles.emitSmoke(this.sim.course.fireX - camX, 470);
      soundEngine.playSplash();
    }
    if (ev.fireOut) {
      soundEngine.playBubble();
      this.app.particles.burstConfetti(this.sim.course.fireX - camX, 460, 26);
      void narration.celebrate('Dập tắt lửa rồi! Giỏi quá trời!', 'praise');
    }
    if (ev.jetActive && Math.random() < 0.7) {
      this.app.particles.emitFlame(sx - 92, sy + 8);
    }
    if (this.sim.grounded && Math.abs(this.sim.getVx()) > 1.8) {
      this.dustTimer -= dt;
      if (this.dustTimer <= 0) {
        this.dustTimer = 0.09;
        this.app.particles.puffDust(sx - 48, sy + 42, 2);
      }
    }
    if (ev.reachedGate && !this.missionOverlay.isOpen()) {
      this.releaseAllControls();
      this.missionOverlay.openMission(this.sim.course, this.level, this.app);
    }
    if (ev.reachedGoal && !this.goalTriggered) {
      this.goalTriggered = true;
      this.releaseAllControls();
      this.save.deliveriesCount += 1;
      if (!this.save.completedCourses.includes(this.save.courseId)) {
        this.save.completedCourses.push(this.save.courseId);
      }
      saveMakerSave(this.save);
      store.recordWorldWin('town', 2);
      this.missionOverlay.openVictory(this.sim.course, this.save.deliveriesCount, this.app);
    }
  }

  private getCameraX(): number {
    if (!this.sim) return 0;
    return Math.max(0, Math.min(this.sim.course.length - LOGICAL_W + 120, this.sim.getX() - 370));
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    if (this.mode === 'workshop') {
      this.renderWorkshop(ctx, time);
    } else {
      this.renderField(ctx, time);
    }

    // Wooden curtain transition wipe
    if (this.curtain > 0.01) {
      const b = getVisibleWorldBounds();
      const half = b.width * 0.52 * this.curtain;
      ctx.save();
      ctx.fillStyle = '#C68B50';
      ctx.fillRect(b.left, b.top, half, b.height);
      ctx.fillRect(b.right - half, b.top, half, b.height);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(b.left + half, b.top);
      ctx.lineTo(b.left + half, b.bottom);
      ctx.moveTo(b.right - half, b.top);
      ctx.lineTo(b.right - half, b.bottom);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawContraption(
    ctx: CanvasRenderingContext2D,
    build: ContraptionBuild,
    cx: number,
    cy: number,
    scale: number,
    angle: number,
    time: number,
    opts?: {
      wheelSpin?: number;
      propSpin?: number;
      suspY?: number;
      showSockets?: boolean;
      highlightSlot?: SocketSlot | null;
      duckRescue?: boolean;
    }
  ): void {
    const ch = CHASSIS_SPECS[build.chassis];
    const suspY = opts?.suspY ?? 0;

    ctx.save();
    ctx.translate(cx, cy + suspY);
    ctx.rotate(angle);
    ctx.scale(scale, scale);

    // Rescue rubber duck ring under vehicle if saved from water
    if (opts?.duckRescue) {
      ctx.save();
      ctx.fillStyle = '#FFD166';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 38, 126, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Back-layer parts (wing, jet) drawn behind chassis
    for (const slot of ['back', 'top'] as SocketSlot[]) {
      const pid = build[slot];
      if (!pid) continue;
      if (slot === 'back' && pid === 'jet') continue; // jet drawn near side rear
      const pSpec = PART_SPECS[pid];
      const pt = ch.sockets[slot];
      const spin = pid === 'propeller' ? Math.sin((opts?.propSpin ?? time * 5) * 2.2) : 0;
      drawSprite(ctx, pSpec.sprite, pt.x, pt.y, pSpec.drawSize, undefined, {
        scaleX: pid === 'propeller' ? Math.max(0.28, Math.abs(spin)) : 1,
      });
    }

    // Pilot sitting inside open cockpit window (drawn BEFORE chassis with transparent cutout or right on top!)
    if (build.chassis === 'car' || build.chassis === 'plane' || build.chassis === 'boat') {
      drawSprite(
        ctx,
        'char_pilot',
        ch.pilotOffset.x,
        ch.pilotOffset.y + Math.sin(time * 4) * 1.5,
        ch.pilotOffset.size
      );
    }

    // Main hand-painted chassis body!
    drawSprite(ctx, ch.sprite, 0, 0, ch.drawW);

    // Side/front layered parts: jet, wheels, floats
    if (build.back === 'jet') {
      const pt = ch.sockets.back;
      drawSprite(ctx, 'part_jet', pt.x, pt.y, PART_SPECS.jet.drawSize);
    }
    for (const slot of ['bottomRear', 'bottomFront'] as SocketSlot[]) {
      const pid = build[slot];
      if (!pid) continue;
      const pSpec = PART_SPECS[pid];
      const pt = ch.sockets[slot];
      drawSprite(ctx, pSpec.sprite, pt.x, pt.y, pSpec.drawSize, undefined, {
        rotation: pSpec.spin ? opts?.wheelSpin ?? 0 : 0,
      });
    }

    // Workshop magnetic snap sockets
    if (opts?.showSockets) {
      (['bottomRear', 'bottomFront', 'top', 'back'] as SocketSlot[]).forEach((slot) => {
        const pt = ch.sockets[slot];
        const filled = build[slot] !== null;
        const hi = opts.highlightSlot === slot;
        ctx.save();
        ctx.strokeStyle = hi ? '#FF595E' : filled ? 'rgba(107,203,119,0.6)' : 'rgba(255,159,28,0.92)';
        ctx.fillStyle = hi ? 'rgba(255,89,94,0.22)' : filled ? 'rgba(255,255,255,0.06)' : 'rgba(255,241,184,0.45)';
        ctx.lineWidth = hi ? 4 : 2.6;
        ctx.setLineDash(filled ? [] : [6, 5]);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, hi ? 28 : 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      });
    }

    ctx.restore();
  }

  private renderWorkshop(ctx: CanvasRenderingContext2D, time: number): void {
    const b = getVisibleWorldBounds();
    drawBgCover(ctx, 'bg_workshop', b, 0);

    // Compact title badge at top-center (safe from top-right HUD & subtitle pill)
    drawPillBadge(ctx, 592, 46, 384, 52, 'rgba(255,249,232,0.95)', 'XƯỞNG CHẾ TẠO CỦA BÉ', '#B54836');

    // Left panel: 4 Chassis selector cards (x=22..164, y=94..538)
    drawRoundedCard(ctx, 20, 96, 152, 452, 24, 'rgba(255,248,232,0.92)', INK, 5);
    drawCrispText(ctx, 'KHUNG XE', 96, 122, { size: 15, weight: 800, font: FONT_DISPLAY, color: '#8A5A2B' });
    CHASSIS_LIST.forEach((ch, i) => {
      const cy = 142 + i * 98;
      const active = this.save.build.chassis === ch.id;
      drawRoundedCard(
        ctx,
        34,
        cy,
        124,
        88,
        20,
        active ? '#FFE599' : '#FFFDF7',
        active ? '#E07A22' : INK,
        active ? 5 : 3
      );
      drawSprite(ctx, ch.sprite, 96, cy + 36, ch.id === 'robot' ? 58 : 88);
      drawCrispText(ctx, ch.label, 96, cy + 74, {
        size: 12,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });
    });

    // Workbench Center Stage: Contraption + soft contact shadow + mini stats pills
    drawSoftShadow(ctx, WORKBENCH_CX, WORKBENCH_CY + 132, 190, 26, 0.25);
    const bounceOffset = Math.sin(this.craftBounce * Math.PI) * 20;
    const hoverSlot = this.dragPart ? this.findNearestSlot(this.dragPart.x, this.dragPart.y, this.dragPart.partId) : null;
    this.drawContraption(
      ctx,
      this.save.build,
      WORKBENCH_CX,
      WORKBENCH_CY - bounceOffset,
      WORKBENCH_SCALE,
      0,
      time,
      {
        wheelSpin: time * 0.9,
        propSpin: time * 1.4,
        showSockets: true,
        highlightSlot: hoverSlot,
      }
    );

    // Live capability pills directly under bench vehicle (icon-driven!)
    const stats = computeContraptionStats(this.save.build);
    const badges: Array<{ label: string; color: string; on: boolean }> = [
      { label: stats.hasWheels ? 'Chạy nhanh' : 'Chưa bánh', color: '#D8F3DC', on: stats.hasWheels },
      { label: stats.buoyancy >= 0.8 ? 'Nổi nước' : 'Sẽ chìm', color: '#CFEFFF', on: stats.buoyancy >= 0.8 },
      { label: stats.canFly ? 'Bay cao' : 'Chưa cánh', color: '#FFE599', on: stats.canFly },
      { label: stats.hasCannon ? 'Xịt nước' : 'Chưa vòi', color: '#E0F7FA', on: stats.hasCannon },
    ];
    badges.forEach((bd, i) => {
      drawPillBadge(ctx, 356 + i * 154, 522, 138, 34, bd.on ? bd.color : 'rgba(240,232,220,0.85)', bd.label, bd.on ? INK : '#8A7B6D');
    });

    // Right panel: Course Selector (4 landscapes) + Dice + HUGE Green PLAY CTA
    drawRoundedCard(ctx, 1018, 136, 242, 560, 26, 'rgba(255,248,232,0.94)', INK, 6);
    drawCrispText(ctx, 'CHỌN ĐƯỜNG THỬ', 1139, 166, {
      size: 16,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#8A5A2B',
    });

    COURSE_LIST.forEach((c, i) => {
      const cy = 188 + i * 76;
      const active = this.save.courseId === c.id;
      const done = this.save.completedCourses.includes(c.id);
      drawRoundedCard(
        ctx,
        1034,
        cy,
        210,
        66,
        18,
        active ? '#D8F3DC' : '#FFFDF7',
        active ? '#2A9D8F' : INK,
        active ? 5 : 3
      );
      drawSprite(ctx, c.bgSprite, 1072, cy + 33, 62, 42);
      drawCrispText(ctx, c.label + (done ? ' ★' : ''), 1168, cy + 33, {
        size: 16,
        weight: 800,
        font: FONT_DISPLAY,
        color: done ? '#2A9D8F' : INK,
      });
    });

    // Random fun build Dice button
    drawRoundedCard(ctx, 1034, 502, 210, 62, 20, '#FFE08A', INK, 5);
    drawIconDice(ctx, 1078, 533, 36);
    drawCrispText(ctx, 'LẮP NGẪU NHIÊN', 1164, 534, {
      size: 15,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });

    // HUGE Green Launch CTA!
    const pulse = 1 + Math.sin(time * 4) * 0.025;
    ctx.save();
    ctx.translate(1139, 626);
    ctx.scale(pulse, pulse);
    drawRoundedCard(ctx, -106, -46, 212, 92, 26, '#6BCB77', INK, 6);
    drawIconPlay(ctx, -64, 0, 34, '#FFFDF7');
    drawCrispText(ctx, 'CHẠY THỬ!', 22, 1, {
      size: 26,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#FFFDF7',
      outlineColor: INK,
      outlineWidth: 4,
    });
    ctx.restore();

    // Bottom Wooden Parts Tray (x=116..1000, y=566..698 — clear of dino mascot!)
    drawRoundedCard(ctx, 114, 566, 886, 130, 26, '#C99660', INK, 6);
    PART_LIST.forEach((p, i) => {
      const px = 128 + i * 124;
      const py = 580;
      const equipped =
        this.save.build.bottomFront === p.id ||
        this.save.build.bottomRear === p.id ||
        this.save.build.top === p.id ||
        this.save.build.back === p.id;
      drawRoundedCard(
        ctx,
        px,
        py,
        112,
        102,
        18,
        equipped ? '#FFF1B8' : '#FFFDF7',
        equipped ? '#FF9F1C' : INK,
        equipped ? 5 : 3
      );
      drawSprite(ctx, p.sprite, px + 56, py + 40, p.id === 'propeller' || p.id === 'wing' ? 84 : 62);
      drawCrispText(ctx, p.label, px + 56, py + 84, {
        size: 12,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });
    });

    // Dragged part floating over bench
    if (this.dragPart) {
      const pSpec = PART_SPECS[this.dragPart.partId];
      drawSprite(ctx, pSpec.sprite, this.dragPart.x, this.dragPart.y, pSpec.drawSize * 1.2);
    }
  }

  private renderField(ctx: CanvasRenderingContext2D, time: number): void {
    if (!this.sim) return;
    const course = this.sim.course;
    const b = getVisibleWorldBounds();
    const camX = this.getCameraX();

    // 1. Hand-painted 16:9 parallax background (0.2x)
    drawBgCover(ctx, course.bgSprite, b, camX * 0.2);

    // 2. Water basins back layer (drawn slightly behind road shore)
    for (const wz of course.waterZones) {
      const sx1 = wz.startX - camX;
      const sx2 = wz.endX - camX;
      if (sx2 < b.left || sx1 > b.right) continue;
      ctx.save();
      ctx.fillStyle = course.waterTint;
      ctx.fillRect(sx1 - 24, wz.waterY, sx2 - sx1 + 48, b.bottom - wz.waterY);
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let wx = sx1 - 20; wx <= sx2 + 20; wx += 20) {
        const wy = wz.waterY + Math.sin(time * 4 + (wx + camX) * 0.04) * 5;
        if (wx === sx1 - 20) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 3. Real 2.5D Terrain curve with grass/sand crust + earthy depth
    ctx.save();
    ctx.fillStyle = course.groundDeepColor;
    ctx.beginPath();
    ctx.moveTo(b.left, b.bottom);
    for (let sx = Math.floor(b.left) - 24; sx <= b.right + 48; sx += 24) {
      const ry = sampleCourseTerrainY(sx + camX, course.id, this.level);
      ctx.lineTo(sx, ry);
    }
    ctx.lineTo(b.right + 48, b.bottom);
    ctx.closePath();
    ctx.fill();

    // Top turf / sand ribbon
    ctx.strokeStyle = course.groundTopColor;
    ctx.lineWidth = 22;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let sx = Math.floor(b.left) - 24; sx <= b.right + 48; sx += 24) {
      const ry = sampleCourseTerrainY(sx + camX, course.id, this.level);
      if (sx === Math.floor(b.left) - 24) ctx.moveTo(sx, ry + 8);
      else ctx.lineTo(sx, ry + 8);
    }
    ctx.stroke();

    // Dark ink contour edge
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let sx = Math.floor(b.left) - 24; sx <= b.right + 48; sx += 24) {
      const ry = sampleCourseTerrainY(sx + camX, course.id, this.level);
      if (sx === Math.floor(b.left) - 24) ctx.moveTo(sx, ry - 2);
      else ctx.lineTo(sx, ry - 2);
    }
    ctx.stroke();
    ctx.restore();

    // 4. Mud zones
    for (const mz of course.mudZones) {
      const mx1 = mz.startX - camX;
      const mx2 = mz.endX - camX;
      if (mx2 < b.left || mx1 > b.right) continue;
      const gy = sampleCourseTerrainY((mz.startX + mz.endX) * 0.5, course.id, this.level);
      ctx.save();
      ctx.fillStyle = '#754C29';
      ctx.strokeStyle = '#4E3119';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse((mx1 + mx2) * 0.5, gy + 10, (mx2 - mx1) * 0.5, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 5. Educational mission gate landmark
    const gx = course.gateX - camX;
    if (gx > b.left - 180 && gx < b.right + 180) {
      const gy = sampleCourseTerrainY(course.gateX, course.id, this.level);
      ctx.save();
      ctx.fillStyle = this.sim.gateSolved ? '#6BCB77' : '#FFB703';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      roundRectPath(ctx, gx - 16, gy - 178, 32, 184, 10);
      ctx.fill();
      ctx.stroke();
      drawRoundedCard(
        ctx,
        gx - 88,
        gy - 224,
        176,
        52,
        18,
        this.sim.gateSolved ? '#D8F3DC' : '#FFF1B8',
        INK,
        4
      );
      const label = this.sim.gateSolved
        ? 'ĐÃ MỞ ✓'
        : course.missionKind === 'letter_gate'
          ? 'CỔNG CHỮ CÁI'
          : course.missionKind === 'shape_bridge'
            ? 'CẦU HÌNH KHỐI'
            : 'GIAO HÀNG TOÁN';
      drawCrispText(ctx, label, gx, gy - 197, {
        size: 15,
        weight: 800,
        font: FONT_DISPLAY,
        color: this.sim.gateSolved ? '#2A9D8F' : '#B54836',
      });
      ctx.restore();
    }

    // 6. Fire obstacle (for water cannon interaction!)
    if (course.hasFireObstacle && !this.sim.fireOut) {
      const fx = course.fireX - camX;
      const fy = sampleCourseTerrainY(course.fireX, course.id, this.level);
      const sc = 0.6 + this.sim.fireHp * 0.7;
      drawIconFlame(ctx, fx, fy - 42 * sc, 96 * sc);
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.86)';
      roundRectPath(ctx, fx - 38, fy - 122, 76, 12, 6);
      ctx.fill();
      ctx.fillStyle = '#FF595E';
      roundRectPath(ctx, fx - 36, fy - 120, Math.max(4, 72 * this.sim.fireHp), 8, 4);
      ctx.fill();
      ctx.restore();
    }

    // 7. Finish villager waiting to cheer!
    const rx = course.length - 110 - camX;
    if (rx > b.left - 180 && rx < b.right + 180) {
      const ry = sampleCourseTerrainY(course.length - 110, course.id, this.level);
      drawSoftShadow(ctx, rx, ry + 2, 54, 14, 0.25);
      drawSprite(ctx, course.residentSprite, rx, ry - 72 + Math.sin(time * 4) * 4, 148);
      drawPillBadge(ctx, rx, ry - 164, 148, 36, '#FFF1B8', course.residentName, '#B54836');
    }

    // 8. Real Matter.js tumbling wooden crates
    for (const c of this.sim.crates) {
      const cx = c.body.position.x - camX;
      if (cx < b.left - 80 || cx > b.right + 80) continue;
      ctx.save();
      ctx.translate(cx, c.body.position.y);
      ctx.rotate(c.body.angle);
      drawRoundedCard(ctx, -c.size * 0.5, -c.size * 0.5, c.size, c.size, 8, c.color, INK, 0);
      ctx.strokeStyle = 'rgba(59,47,39,0.45)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-c.size * 0.34, -c.size * 0.34);
      ctx.lineTo(c.size * 0.34, c.size * 0.34);
      ctx.moveTo(c.size * 0.34, -c.size * 0.34);
      ctx.lineTo(-c.size * 0.34, c.size * 0.34);
      ctx.stroke();
      ctx.restore();
    }

    // 9. Star pickups
    for (const s of this.sim.stars) {
      if (s.collected) continue;
      const sx = s.x - camX;
      if (sx < b.left - 60 || sx > b.right + 60) continue;
      ctx.save();
      ctx.translate(sx, s.y + Math.sin(time * 4 + s.id) * 6);
      drawStarPath(ctx, 22);
      ctx.fillStyle = '#FFD166';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.8;
      ctx.stroke();
      ctx.restore();
    }

    // 10. Kid's custom hand-painted contraption!
    const px = this.sim.getX() - camX;
    const py = this.sim.getY() - Math.sin(this.hornBounce * Math.PI) * 14;
    if (this.sim.grounded) {
      drawSoftShadow(ctx, px, sampleCourseTerrainY(this.sim.getX(), course.id, this.level) + 6, 86, 16, 0.25);
    }
    this.drawContraption(ctx, this.save.build, px, py, 0.96, this.sim.getAngle(), time, {
      wheelSpin: this.sim.wheelSpin,
      propSpin: this.sim.propSpin,
      suspY: this.sim.suspOffset,
      duckRescue: this.sim.duckRescueActive,
    });

    // Water droplets from cannon
    ctx.save();
    ctx.fillStyle = '#4CC9F0';
    ctx.strokeStyle = '#1D6FA5';
    ctx.lineWidth = 2;
    for (const d of this.sim.drops) {
      ctx.beginPath();
      ctx.arc(d.x - camX, d.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // 11. Top HUD: Back to Workshop + Course Progress Strip
    drawRoundedCard(ctx, 18, 16, 128, 58, 20, '#FFE599', INK, 4);
    drawIconWrench(ctx, 48, 45, 28, INK);
    drawCrispText(ctx, 'XƯỞNG', 94, 46, { size: 17, weight: 800, font: FONT_DISPLAY, color: INK });

    drawRoundedCard(ctx, 162, 22, 814, 46, 20, 'rgba(255,253,247,0.92)', INK, 3);
    const prog = Math.max(0, Math.min(1, this.sim.getX() / course.length));
    ctx.save();
    ctx.fillStyle = '#E6DAC6';
    roundRectPath(ctx, 190, 38, 756, 14, 7);
    ctx.fill();
    ctx.fillStyle = '#6BCB77';
    roundRectPath(ctx, 190, 38, Math.max(14, 756 * prog), 14, 7);
    ctx.fill();
    // Gate marker dot
    const gateDotX = 190 + (course.gateX / course.length) * 756;
    ctx.fillStyle = this.sim.gateSolved ? '#6BCB77' : '#FFB703';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(gateDotX, 45, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Tiny vehicle dot
    ctx.fillStyle = '#FF595E';
    ctx.beginPath();
    ctx.arc(190 + 756 * prog, 45, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 12. Driving Touch Controls (clear of bottom-left dino mascot!)
    if (!this.missionOverlay.isOpen()) {
      drawRoundedCard(ctx, 120, 600, 94, 90, 24, this.holdRev ? '#FFB703' : '#FFE599', INK, 5);
      drawIconArrow(ctx, 167, 645, 36, 'left', INK);

      drawRoundedCard(ctx, 226, 608, 86, 82, 24, '#BDE0FE', INK, 5);
      drawCrispText(ctx, 'CÒI', 269, 650, { size: 20, weight: 800, font: FONT_DISPLAY, color: INK });

      if (this.sim.stats.hasCannon || !this.sim.fireOut) {
        drawRoundedCard(ctx, 818, 598, 104, 92, 26, this.holdSpray ? '#4CC9F0' : '#BDE0FE', INK, 5);
        drawIconDrop(ctx, 870, 632, 34);
        drawCrispText(ctx, 'XỊT', 870, 670, { size: 16, weight: 800, font: FONT_DISPLAY, color: INK });
      }

      const canFly = this.sim.stats.canFly || this.sim.stats.jetThrust > 0;
      drawRoundedCard(
        ctx,
        938,
        594,
        122,
        96,
        26,
        this.holdFly ? '#FFB703' : canFly ? '#FFD166' : '#FFF1B8',
        INK,
        5
      );
      drawIconArrow(ctx, 999, 626, 34, 'up', INK);
      drawCrispText(ctx, canFly ? 'BAY!' : 'NHẢY', 999, 668, {
        size: 18,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });

      drawRoundedCard(
        ctx,
        1076,
        this.holdGas ? 580 : 574,
        176,
        118,
        30,
        this.holdGas ? '#46B359' : '#6BCB77',
        INK,
        this.holdGas ? 3 : 6
      );
      drawIconPlay(ctx, 1164, 618, 36, '#FFFDF7');
      drawCrispText(ctx, 'CHẠY', 1164, 666, {
        size: 22,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#FFFDF7',
        outlineColor: INK,
        outlineWidth: 3.5,
      });
    }

    // Mission / Victory modal overlay
    this.missionOverlay.render(ctx, time);
  }

  private findNearestSlot(x: number, y: number, partId: PartId): SocketSlot | null {
    const ch = CHASSIS_SPECS[this.save.build.chassis];
    const allowed = PART_SPECS[partId].allowedSlots;
    let best: SocketSlot | null = null;
    let bestDist = 115;
    for (const slot of allowed) {
      const pt = ch.sockets[slot];
      const wx = WORKBENCH_CX + pt.x * WORKBENCH_SCALE;
      const wy = WORKBENCH_CY + pt.y * WORKBENCH_SCALE;
      const d = Math.hypot(x - wx, y - wy);
      if (d < bestDist) {
        bestDist = d;
        best = slot;
      }
    }
    return best;
  }

  private attachPart(partId: PartId, targetSlot?: SocketSlot | null): void {
    const spec = PART_SPECS[partId];
    let slot = targetSlot ?? null;
    if (!slot || !spec.allowedSlots.includes(slot)) {
      // Smart 1-tap auto-slot placement (fill empty allowed slot, else replace preferred)
      const empty = spec.allowedSlots.find((s) => this.save.build[s] === null);
      slot = empty ?? spec.preferredSlot;
    }
    // If tapping a wheel part, auto-match both wheel arches for instant kid joy!
    if ((partId === 'wheel_normal' || partId === 'wheel_monster' || partId === 'float') && !targetSlot) {
      this.save.build.bottomFront = partId;
      this.save.build.bottomRear = partId;
    } else {
      this.save.build[slot] = partId;
    }
    saveMakerSave(this.save);
    this.craftBounce = 1;
    soundEngine.playSnap();
    this.app.particles.burstStars(WORKBENCH_CX, WORKBENCH_CY, 12);
    narration.speak(spec.voiceText, { clipId: spec.voiceClipId, priority: 'essential' });
  }

  onPointerDown(ev: PointerEventData): void {
    if (this.curtainTarget !== null) return;

    if (this.mode === 'workshop') {
      // Launch button
      if (ev.x >= 1032 && ev.x <= 1246 && ev.y >= 578 && ev.y <= 674) {
        soundEngine.playCarHorn();
        this.transitionTo('field');
        return;
      }
      // Random dice button
      if (ev.x >= 1034 && ev.x <= 1244 && ev.y >= 502 && ev.y <= 564) {
        this.save.build = randomContraptionBuild();
        saveMakerSave(this.save);
        this.craftBounce = 1;
        soundEngine.playPartyHorn();
        this.app.particles.burstConfetti(WORKBENCH_CX, WORKBENCH_CY, 26);
        narration.speak('Hô biến! Ra cỗ máy siêu hài luôn nè!', { clipId: 'maker_random', priority: 'essential' });
        return;
      }
      // Course cards
      for (let i = 0; i < COURSE_LIST.length; i++) {
        const cy = 188 + i * 76;
        if (ev.x >= 1034 && ev.x <= 1244 && ev.y >= cy && ev.y <= cy + 66) {
          this.save.courseId = COURSE_LIST[i].id;
          saveMakerSave(this.save);
          soundEngine.playPop(1.1 + i * 0.08);
          return;
        }
      }
      // Chassis cards on left
      for (let i = 0; i < CHASSIS_LIST.length; i++) {
        const cy = 142 + i * 98;
        if (ev.x >= 34 && ev.x <= 158 && ev.y >= cy && ev.y <= cy + 88) {
          const ch = CHASSIS_LIST[i];
          this.save.build = { ...ch.defaultBuild };
          saveMakerSave(this.save);
          this.craftBounce = 1;
          soundEngine.playSnap();
          this.app.particles.burstStars(WORKBENCH_CX, WORKBENCH_CY, 10);
          return;
        }
      }
      // Parts tray (start drag, or quick-attach on tap!)
      for (let i = 0; i < PART_LIST.length; i++) {
        const px = 128 + i * 124;
        if (ev.x >= px && ev.x <= px + 112 && ev.y >= 578 && ev.y <= 688) {
          this.dragPart = { partId: PART_LIST[i].id, x: ev.x, y: ev.y };
          soundEngine.playPop(1.15);
          return;
        }
      }
      // Tapping an already-equipped socket removes that part playfully
      const ch = CHASSIS_SPECS[this.save.build.chassis];
      for (const slot of ['top', 'back', 'bottomFront', 'bottomRear'] as SocketSlot[]) {
        if (!this.save.build[slot]) continue;
        const pt = ch.sockets[slot];
        const wx = WORKBENCH_CX + pt.x * WORKBENCH_SCALE;
        const wy = WORKBENCH_CY + pt.y * WORKBENCH_SCALE;
        if (Math.hypot(ev.x - wx, ev.y - wy) <= 44) {
          this.save.build[slot] = null;
          saveMakerSave(this.save);
          soundEngine.playPop(0.8);
          return;
        }
      }
      return;
    }

    // Field mode
    if (this.missionOverlay.isOpen()) {
      this.missionOverlay.onPointerDown(ev);
      return;
    }
    if (ev.x >= 18 && ev.x <= 146 && ev.y >= 16 && ev.y <= 76) {
      this.transitionTo('workshop');
      return;
    }
    if (ev.x >= 1070 && ev.x <= 1262 && ev.y >= 566 && ev.y <= 708) {
      this.holdGas = true;
      this.gasPid = ev.id;
      return;
    }
    if (ev.x >= 932 && ev.x <= 1066 && ev.y >= 584 && ev.y <= 704) {
      this.holdFly = true;
      this.flyPid = ev.id;
      this.sim?.triggerJump();
      return;
    }
    if (ev.x >= 812 && ev.x <= 926 && ev.y >= 590 && ev.y <= 704) {
      this.holdSpray = true;
      this.sprayPid = ev.id;
      return;
    }
    if (ev.x >= 112 && ev.x <= 220 && ev.y >= 590 && ev.y <= 704) {
      this.holdRev = true;
      this.revPid = ev.id;
      return;
    }
    if (ev.x >= 222 && ev.x <= 318 && ev.y >= 598 && ev.y <= 702) {
      this.hornBounce = 1;
      soundEngine.playCarHorn();
      return;
    }
  }

  onPointerMove(ev: PointerEventData): void {
    if (this.dragPart) {
      this.dragPart.x = ev.x;
      this.dragPart.y = ev.y;
      return;
    }
    if (this.missionOverlay.isOpen()) {
      this.missionOverlay.onPointerMove(ev);
    }
  }

  onPointerUp(ev: PointerEventData): void {
    if (this.dragPart) {
      const dp = this.dragPart;
      this.dragPart = null;
      const slot = ev.y < 545 ? this.findNearestSlot(ev.x, ev.y, dp.partId) : null;
      this.attachPart(dp.partId, slot);
      return;
    }
    if (this.gasPid === ev.id) {
      this.holdGas = false;
      this.gasPid = null;
    }
    if (this.revPid === ev.id) {
      this.holdRev = false;
      this.revPid = null;
    }
    if (this.flyPid === ev.id) {
      this.holdFly = false;
      this.flyPid = null;
    }
    if (this.sprayPid === ev.id) {
      this.holdSpray = false;
      this.sprayPid = null;
    }
    if (this.missionOverlay.isOpen()) {
      this.missionOverlay.onPointerUp();
    }
  }
}
