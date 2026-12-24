import { GameApp, PointerEventData, fillFullBackdrop, fillFullGround } from '../engine/appShell';
import { LOGICAL_H, LOGICAL_W } from '../engine/physics';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import { DifficultyLevel, store } from '../state/store';
import {
  CLINIC_AILMENTS,
  CLINIC_TOOLS,
  ClinicAilmentId,
  ClinicToolId,
  DINO_SPECIES,
  DinoSpeciesId,
  generateClinicCase,
  getDinoSpecies,
} from '../data/dinoWorldData';
import {
  FONT_BODY,
  FONT_DISPLAY,
  INK,
  drawAmberXray,
  drawClinicTool,
  drawCrispText,
  drawDinoFoodItem,
  drawDinoSpecies,
  drawRoundedCard,
  drawRubberDuck,
  roundRectPath,
} from '../graphics/painter';
import { drawStarPath } from '../engine/particles';

export class DinoClinicMode {
  private app!: GameApp;
  private level: DifficultyLevel = 1;
  private caseIdx = 0;
  private speciesId: DinoSpeciesId = 'trex';
  private ailments: ClinicAilmentId[] = [];
  private curedCount = 0;
  private totalAilments = 1;
  private curedSpecies = new Set<DinoSpeciesId>();
  private showFactCard = false;

  private draggingTool: ClinicToolId | null = null;
  private dragPos = { x: 0, y: 0 };
  private selectedTool: ClinicToolId | null = null;
  private duckPopTimer = 0;
  private patientBounce = 0;
  private patientWobble = 0;
  private timers: number[] = [];

  private readonly patientX = 456;
  private readonly patientY = 446;

  enter(app: GameApp, level: DifficultyLevel, speakIntro = false): void {
    this.app = app;
    this.level = level;
    this.loadNextCase(this.caseIdx, speakIntro);
  }

  onLevelChange(level: DifficultyLevel): void {
    this.level = level;
    this.loadNextCase(this.caseIdx, false);
  }

  exit(): void {
    this.clearTimers();
    this.draggingTool = null;
    this.selectedTool = null;
  }

  getRepeatInstruction(): string {
    if (this.showFactCard) {
      return getDinoSpecies(this.speciesId).factSpeech;
    }
    const first = this.ailments[0];
    if (first) return CLINIC_AILMENTS[first].symptomText;
    return 'Chọn dụng cụ bác sĩ bên phải để khám cho bạn khủng long nha!';
  }

  private clearTimers(): void {
    for (const id of this.timers) window.clearTimeout(id);
    this.timers = [];
  }

  private schedule(fn: () => void, ms: number): void {
    const id = window.setTimeout(() => {
      this.timers = this.timers.filter((t) => t !== id);
      fn();
    }, ms);
    this.timers.push(id);
  }

  private loadNextCase(idx: number, speakIntro = false): void {
    this.clearTimers();
    this.caseIdx = idx % DINO_SPECIES.length;
    const sp = DINO_SPECIES[this.caseIdx];
    const cc = generateClinicCase(this.level, sp.id, idx);
    this.speciesId = cc.speciesId;
    this.ailments = [...cc.ailments];
    this.curedCount = 0;
    this.totalAilments = cc.ailments.length;
    this.showFactCard = false;
    this.draggingTool = null;
    this.selectedTool = null;
    this.duckPopTimer = 0;
    this.patientBounce = 18;
    this.patientWobble = 0;

    if (speakIntro) {
      const first = this.ailments[0];
      narration.speak(
        first
          ? `Bạn ${sp.shortName} tới khám nè! ${CLINIC_AILMENTS[first].symptomText}`
          : `Khám bệnh cho bạn ${sp.shortName} nha!`,
        { priority: 'intro' }
      );
    }
  }

  private getToolCardRect(idx: number): { x: number; y: number; w: number; h: number } {
    return {
      x: 892,
      y: 136 + idx * 88,
      w: 348,
      h: 78,
    };
  }

  private getHotspotPos(ailment: ClinicAilmentId): { x: number; y: number } {
    const spec = CLINIC_AILMENTS[ailment];
    return {
      x: this.patientX + spec.dx,
      y: this.patientY + spec.dy,
    };
  }

  private tryApplyTool(toolId: ClinicToolId, dropX: number, dropY: number, isAutoTap = false): void {
    if (this.showFactCard) return;

    const matchingAilment = this.ailments.find((a) => CLINIC_AILMENTS[a].requiredTool === toolId);
    if (!matchingAilment) {
      this.patientWobble = 0.45;
      soundEngine.playGentleTryAgain();
      narration.speak('Thử chọn dụng cụ khác giúp bạn khủng long nha!', { priority: 'chatter' });
      return;
    }

    const hp = this.getHotspotPos(matchingAilment);
    const closeEnough = isAutoTap || Math.hypot(dropX - hp.x, dropY - hp.y) < 185 || Math.hypot(dropX - this.patientX, dropY - (this.patientY - 40)) < 210;
    if (!closeEnough) return;

    // Cure ailment!
    this.ailments = this.ailments.filter((a) => a !== matchingAilment);
    this.curedCount += 1;
    this.patientBounce = 34;
    this.selectedTool = null;

    if (matchingAilment === 'xray_duck') {
      this.duckPopTimer = 1.6;
      soundEngine.playSqueakDuck();
      soundEngine.playGiggle();
      this.app.particles.burstConfetti(hp.x, hp.y - 40, 26);
    } else if (matchingAilment === 'tooth') {
      soundEngine.playWashFoam();
      this.app.particles.burstStars(hp.x, hp.y, 12);
    } else if (matchingAilment === 'fever') {
      soundEngine.playSplash();
      this.app.particles.burstStars(hp.x, hp.y, 12);
    } else if (matchingAilment === 'scrape') {
      soundEngine.playSnap();
      this.app.particles.burstStars(hp.x, hp.y, 12);
    } else {
      soundEngine.playPop(1.25);
      this.app.particles.burstStars(hp.x, hp.y, 12);
    }

    narration.speak(CLINIC_AILMENTS[matchingAilment].curedText, { priority: 'chatter' });

    if (this.ailments.length === 0) {
      this.curedSpecies.add(this.speciesId);
      store.addStars('dino', 2);
      store.recordWorldWin('dino', 1);
      const spec = getDinoSpecies(this.speciesId);
      this.schedule(() => {
        this.showFactCard = true;
        soundEngine.playSuccessFanfare();
        this.app.particles.burstConfetti(640, 240, 32);
        narration.speak(spec.factSpeech, { priority: 'essential' });
      }, matchingAilment === 'xray_duck' ? 950 : 520);
    }
  }

  update(dt: number): void {
    this.patientBounce = Math.max(0, this.patientBounce - dt * 95);
    this.patientWobble = Math.max(0, this.patientWobble - dt);
    this.duckPopTimer = Math.max(0, this.duckPopTimer - dt);
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    const spec = getDinoSpecies(this.speciesId);

    // Warm sunlit jungle clinic backdrop
    fillFullBackdrop(ctx, '#FFF5E1', '#DFF6E6');
    fillFullGround(ctx, 480, '#74C69D', '#40916C');

    // Clinic Canopy Tent
    ctx.save();
    ctx.fillStyle = '#7D5A38';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.fillRect(190, 210, 14, 290);
    ctx.fillRect(700, 210, 14, 290);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#FF8FA3' : '#FFFDF7';
      ctx.beginPath();
      ctx.moveTo(154 + i * 98, 224);
      ctx.lineTo(154 + (i + 1) * 98, 224);
      ctx.lineTo(154 + (i + 1) * 98, 174);
      ctx.lineTo(154 + i * 98, 174);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Soft mossy examination bed
    ctx.save();
    ctx.fillStyle = '#E8F5E9';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    roundRectPath(ctx, 270, 482, 372, 54, 22);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Top-left 5-species cured collection bar
    drawRoundedCard(ctx, 20, 88, 636, 62, 22, '#FFFDF7', INK, 4);
    DINO_SPECIES.forEach((s, i) => {
      const cx = 78 + i * 124;
      const cy = 119;
      const done = this.curedSpecies.has(s.id);
      const isNow = s.id === this.speciesId;
      ctx.fillStyle = done ? '#FFE680' : isNow ? '#D8F3DC' : '#F1ECE2';
      ctx.strokeStyle = isNow ? '#2D6A4F' : INK;
      ctx.lineWidth = isNow ? 3.2 : 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 23, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawDinoSpecies(ctx, s.id, cx - 1, cy - 1, 0.34, time, 0, { color: s.color });
      if (done) {
        ctx.save();
        ctx.translate(cx + 17, cy - 16);
        ctx.fillStyle = '#52B788';
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFDF7';
        drawStarPath(ctx, 6);
        ctx.fill();
        ctx.restore();
      }
      drawCrispText(ctx, s.shortName, cx + 42, cy + 1, {
        size: 13,
        weight: 700,
        font: FONT_BODY,
        color: INK,
        align: 'left',
      });
    });

    // Progress badge
    drawRoundedCard(ctx, 672, 88, 198, 62, 22, '#FFF8E8', INK, 4);
    drawCrispText(ctx, `Khám: ${this.curedCount}/${this.totalAilments}`, 771, 120, {
      size: 22,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#C97B1A',
    });

    // Patient dinosaur
    const wobX = this.patientWobble > 0 ? Math.sin(time * 38) * 10 : 0;
    drawDinoSpecies(
      ctx,
      this.speciesId,
      this.patientX + wobX,
      this.patientY,
      1.52,
      time,
      this.patientBounce,
      {
        happy: this.ailments.length === 0,
        color: spec.color,
      }
    );

    // Symptom hotspots
    for (const ailment of this.ailments) {
      const hp = this.getHotspotPos(ailment);
      const pulse = 1 + Math.sin(time * 5.5) * 0.14;

      ctx.save();
      ctx.translate(hp.x, hp.y);
      ctx.scale(pulse, pulse);
      ctx.strokeStyle = ailment === 'xray_duck' ? '#F4A261' : '#EF476F';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.fill();
      ctx.restore();

      if (ailment === 'tooth') {
        drawCrispText(ctx, '🦷', hp.x, hp.y + 2, {
          size: 26,
          weight: 700,
          font: FONT_DISPLAY,
          color: INK,
        });
      } else if (ailment === 'fever') {
        // Red steaming thermometer
        ctx.save();
        ctx.translate(hp.x, hp.y);
        ctx.fillStyle = '#FFFDF7';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        roundRectPath(ctx, -6, -18, 12, 26, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#EF476F';
        ctx.beginPath();
        ctx.arc(0, 10, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillRect(-3, -6, 6, 16);
        ctx.restore();
      } else if (ailment === 'scrape') {
        ctx.strokeStyle = '#EF476F';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(hp.x - 10, hp.y - 10);
        ctx.lineTo(hp.x + 10, hp.y + 10);
        ctx.moveTo(hp.x + 10, hp.y - 10);
        ctx.lineTo(hp.x - 10, hp.y + 10);
        ctx.stroke();
      } else if (ailment === 'thorn') {
        ctx.fillStyle = '#7D5A38';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(hp.x - 12, hp.y + 8);
        ctx.lineTo(hp.x, hp.y - 14);
        ctx.lineTo(hp.x + 12, hp.y + 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (ailment === 'xray_duck') {
        // When hovering X-ray scanner near belly, reveal the hilarious rubber duck!
        const scanning =
          (this.draggingTool === 'xray' && Math.hypot(this.dragPos.x - hp.x, this.dragPos.y - hp.y) < 130) ||
          this.selectedTool === 'xray';
        if (scanning) {
          drawAmberXray(ctx, hp.x, hp.y, 1.3, time);
          drawRubberDuck(ctx, hp.x, hp.y + 6, 0.72, Math.sin(time * 8) * 0.08);
        } else {
          drawCrispText(ctx, '?', hp.x, hp.y + 2, {
            size: 32,
            weight: 800,
            font: FONT_DISPLAY,
            color: '#D97757',
          });
        }
      }
    }

    // Popping rubber duck animation when xray_duck is cured!
    if (this.duckPopTimer > 0) {
      const progress = 1 - this.duckPopTimer / 1.6;
      const dy = this.patientY - 110 - Math.sin(progress * Math.PI) * 150;
      drawRubberDuck(ctx, this.patientX + 10 + progress * 90, dy, 1.05, Math.sin(time * 12) * 0.15);
    }

    // Right-Side Medical Tool Tray (cleanly below global Level pill)
    drawRoundedCard(ctx, 876, 122, 380, 566, 26, '#FFFDF7', INK, 5);
    CLINIC_TOOLS.forEach((tool, idx) => {
      const r = this.getToolCardRect(idx);
      const isSelected = this.selectedTool === tool.id;
      const neededNow = this.ailments.some((a) => CLINIC_AILMENTS[a].requiredTool === tool.id);
      drawRoundedCard(
        ctx,
        r.x,
        r.y,
        r.w,
        r.h,
        20,
        isSelected ? '#FFE9A8' : neededNow ? '#EBFBEE' : '#F4F1EA',
        isSelected ? '#FF9F1C' : neededNow ? '#52B788' : INK,
        4
      );
      if (isSelected || neededNow) {
        ctx.strokeStyle = isSelected ? '#FF9F1C' : '#52B788';
        ctx.lineWidth = isSelected ? 4 : 2.5;
        roundRectPath(ctx, r.x, r.y, r.w, r.h, 20);
        ctx.stroke();
      }
      drawClinicTool(ctx, tool.id, r.x + 56, r.y + r.h * 0.5, 1.05);
      drawCrispText(ctx, tool.label, r.x + 114, r.y + 30, {
        size: 22,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
        align: 'left',
      });
      drawCrispText(ctx, tool.hint, r.x + 114, r.y + 56, {
        size: 15,
        weight: 700,
        font: FONT_BODY,
        color: '#6B5E53',
        align: 'left',
      });
    });

    // Bottom Hint Banner (right of Bibo)
    drawRoundedCard(ctx, 126, 602, 728, 92, 24, '#FFFDF7', INK, 4);
    const activeAilment = this.ailments[0];
    drawCrispText(ctx, spec.name, 490, 630, {
      size: 22,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#2D6A4F',
    });
    drawCrispText(
      ctx,
      activeAilment
        ? CLINIC_AILMENTS[activeAilment].symptomText
        : 'Bạn khủng long khỏe mạnh rồi!',
      490,
      664,
      {
        size: 19,
        weight: 700,
        font: FONT_BODY,
        color: INK,
      }
    );

    // Dragged tool under finger
    if (this.draggingTool) {
      drawClinicTool(ctx, this.draggingTool, this.dragPos.x, this.dragPos.y, 1.45);
    }

    // Educational Fact Card Reward Overlay
    if (this.showFactCard) {
      ctx.fillStyle = 'rgba(28, 38, 34, 0.36)';
      ctx.fillRect(-120, -80, LOGICAL_W + 240, LOGICAL_H + 160);
      drawRoundedCard(ctx, 250, 146, 780, 434, 34, '#FFFDF7', INK, 6);
      drawCrispText(ctx, `THẺ KIẾN THỨC: ${spec.shortName.toUpperCase()}`, 640, 198, {
        size: 32,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#2D6A4F',
      });

      drawDinoSpecies(ctx, this.speciesId, 410, 336, 1.38, time, Math.sin(time * 4) * 5, {
        happy: true,
        color: spec.color,
      });

      // Diet & Size badges
      drawRoundedCard(ctx, 560, 248, 410, 56, 20, '#EBFBEE', '#52B788', 4);
      drawDinoFoodItem(ctx, spec.diet === 'carnivore' ? 'meat' : 'fern', 604, 276, 0.85);
      drawCrispText(
        ctx,
        spec.diet === 'carnivore' ? 'Nhóm: Khủng Long Ăn Thịt' : 'Nhóm: Khủng Long Ăn Cỏ',
        642,
        277,
        {
          size: 20,
          weight: 800,
          font: FONT_DISPLAY,
          color: '#2D6A4F',
          align: 'left',
        }
      );

      drawRoundedCard(ctx, 560, 318, 410, 56, 20, '#FFF3D6', '#E09F3E', 4);
      drawCrispText(ctx, `Kích thước: ${spec.sizeBadge}`, 765, 347, {
        size: 20,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#C97B1A',
      });

      // Wrap factSpeech cleanly into two lines
      const words = spec.factSpeech.split(' ');
      const mid = Math.ceil(words.length / 2);
      drawCrispText(ctx, words.slice(0, mid).join(' '), 765, 404, {
        size: 18,
        weight: 700,
        font: FONT_BODY,
        color: INK,
      });
      drawCrispText(ctx, words.slice(mid).join(' '), 765, 432, {
        size: 18,
        weight: 700,
        font: FONT_BODY,
        color: INK,
      });

      // Next Patient Button
      drawRoundedCard(ctx, 470, 488, 340, 68, 24, '#52B788', INK, 5);
      const allDone = this.curedSpecies.size === DINO_SPECIES.length;
      drawCrispText(
        ctx,
        allDone ? 'Khám Lại Từ Đầu!' : 'Khám Bạn Tiếp Theo!',
        640,
        523,
        {
          size: 24,
          weight: 800,
          font: FONT_DISPLAY,
          color: '#FFFDF7',
        }
      );
    }
  }

  onPointerDown(ev: PointerEventData): void {
    if (this.showFactCard) {
      if (ev.x >= 470 && ev.x <= 810 && ev.y >= 488 && ev.y <= 556) {
        soundEngine.playPop();
        if (this.curedSpecies.size === DINO_SPECIES.length) {
          this.curedSpecies.clear();
        }
        this.loadNextCase(this.caseIdx + 1, true);
      }
      return;
    }

    // Species quick switch at top bar
    for (let i = 0; i < DINO_SPECIES.length; i++) {
      const cx = 78 + i * 124;
      if (Math.hypot(ev.x - cx, ev.y - 119) < 38) {
        soundEngine.playPop();
        this.loadNextCase(i, true);
        return;
      }
    }

    // Medical tool cards (drag OR tap-select + tap patient / double tap)
    for (let i = 0; i < CLINIC_TOOLS.length; i++) {
      const r = this.getToolCardRect(i);
      if (ev.x >= r.x && ev.x <= r.x + r.w && ev.y >= r.y && ev.y <= r.y + r.h) {
        const toolId = CLINIC_TOOLS[i].id;
        soundEngine.playPop();
        if (this.selectedTool === toolId) {
          this.tryApplyTool(toolId, this.patientX, this.patientY, true);
          return;
        }
        this.selectedTool = toolId;
        this.draggingTool = toolId;
        this.dragPos = { x: ev.x, y: ev.y };
        return;
      }
    }

    // If a tool is already selected, tapping the patient applies it!
    if (this.selectedTool && Math.hypot(ev.x - this.patientX, ev.y - (this.patientY - 40)) < 185) {
      this.tryApplyTool(this.selectedTool, ev.x, ev.y, true);
    }
  }

  onPointerMove(ev: PointerEventData): void {
    if (this.draggingTool) {
      this.dragPos = { x: ev.x, y: ev.y };
    }
  }

  onPointerUp(ev: PointerEventData): void {
    if (this.draggingTool) {
      const toolId = this.draggingTool;
      this.draggingTool = null;
      this.tryApplyTool(toolId, ev.x, ev.y, false);
    }
  }
}
