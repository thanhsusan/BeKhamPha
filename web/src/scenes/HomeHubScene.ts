import { GameApp, PointerEventData, Scene, fillFullBackdrop } from '../engine/appShell';
import { LOGICAL_H, LOGICAL_W } from '../engine/physics';
import { drawStarPath } from '../engine/particles';
import { LEVEL_META, store, WorldId } from '../state/store';
import { parentRecorder } from '../audio/parentRecorder';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import {
  FONT_BODY,
  FONT_DISPLAY,
  INK,
  drawCrispText,
  drawDumpTruck,
  drawFamilyMember,
  drawRoundedCard,
  drawSmoothCloud,
  drawTRex,
  roundRectPath,
} from '../graphics/painter';
import { drawLetterArt } from '../graphics/letterArt';

interface WorldCardDef {
  id: WorldId;
  title: string;
  subtitle: string;
  x: number;
  y: number;
  w: number;
  h: number;
  bg: string;
  halo: string;
}

const WORLD_CARDS: WorldCardDef[] = [
  {
    id: 'town',
    title: 'Thành Phố Xe Cộ',
    subtitle: 'Xe tải, cứu hỏa & tên lửa',
    x: 84,
    y: 168,
    w: 348,
    h: 222,
    bg: '#FFE7BD',
    halo: '#FFF6E3',
  },
  {
    id: 'dino',
    title: 'Thung Lũng Khủng Long',
    subtitle: 'Ấp trứng, cho ăn & nhạc đá',
    x: 466,
    y: 168,
    w: 348,
    h: 222,
    bg: '#D8F3DC',
    halo: '#F1FAEE',
  },
  {
    id: 'letters',
    title: 'Vườn Chữ Cái Việt',
    subtitle: '29 chữ cái, tập tô & ghép từ',
    x: 848,
    y: 168,
    w: 348,
    h: 222,
    bg: '#FFD9E2',
    halo: '#FFF0F4',
  },
  {
    id: 'math',
    title: 'Xưởng Toán Vui',
    subtitle: 'Đếm số & cân thăng bằng',
    x: 84,
    y: 416,
    w: 348,
    h: 222,
    bg: '#CDEAC0',
    halo: '#F0FAEB',
  },
  {
    id: 'logic',
    title: 'Xưởng Tư Duy',
    subtitle: 'Xếp hình, tháp gỗ & quy luật',
    x: 466,
    y: 416,
    w: 348,
    h: 222,
    bg: '#D2E9FF',
    halo: '#EFF7FF',
  },
  {
    id: 'family',
    title: 'Ngôi Nhà Gia Đình',
    subtitle: 'Nấu cơm, cảm xúc & gắn kết',
    x: 848,
    y: 416,
    w: 348,
    h: 222,
    bg: '#FFE3D8',
    halo: '#FFF4EF',
  },
];

export class HomeHubScene implements Scene {
  id = 'home' as const;
  title = 'Đảo Khám Phá';
  private app!: GameApp;
  private sunScale = 1;
  private balloonBounce = 0;
  private cardPulse = new Map<WorldId, number>();
  private hasGreeted = false;

  enter(app: GameApp): void {
    this.app = app;
    this.sunScale = 1;
    if (!this.hasGreeted) {
      this.hasGreeted = true;
      window.setTimeout(() => {
        if (this.app.getCurrentSceneId() === 'home') {
          void narration.speakSlotOrFallback(
            'welcome',
            'Chào {name} nha! Mình chơi chút xíu hông?',
            'home_welcome',
            'intro'
          );
        }
      }, 450);
    }
  }

  exit(): void {}

  getRepeatInstruction(): string {
    return 'Chào {name}! Chạm vào hòn đảo để chơi nha!';
  }

  update(dt: number): void {
    if (this.sunScale > 1) {
      this.sunScale = Math.max(1, this.sunScale - dt * 2.2);
    }
    if (this.balloonBounce > 0) {
      this.balloonBounce = Math.max(0, this.balloonBounce - dt * 2.4);
    }
    for (const [k, v] of this.cardPulse.entries()) {
      const nv = Math.max(0, v - dt * 3);
      if (nv === 0) this.cardPulse.delete(k);
      else this.cardPulse.set(k, nv);
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    fillFullBackdrop(ctx, '#D4F0FF', '#B7E5F5', '#FAF3E3');

    // Drifting seamless storybook clouds & playful hot-air balloon
    drawSmoothCloud(ctx, ((time * 15) % (LOGICAL_W + 300)) - 150, 78, 1.05);
    drawSmoothCloud(ctx, ((time * 10 + 520) % (LOGICAL_W + 300)) - 150, 108, 0.8);
    drawSmoothCloud(ctx, ((time * 13 + 940) % (LOGICAL_W + 300)) - 150, 68, 0.92);
    this.drawHotAirBalloon(
      ctx,
      1218,
      152 + Math.sin(time * 0.9) * 12 - Math.sin(this.balloonBounce * Math.PI) * 32,
      time
    );
    this.drawTinyBird(ctx, ((time * 32 + 200) % (LOGICAL_W + 140)) - 70, 142, time);
    this.drawTinyBird(ctx, ((time * 26 + 760) % (LOGICAL_W + 140)) - 70, 132, time + 1.4);

    // Interactive Smiling Sun
    this.drawSun(ctx, 106, 78, time);

    // Distant soft pastel hills near the ocean horizon
    ctx.save();
    ctx.fillStyle = 'rgba(183, 228, 199, 0.55)';
    ctx.beginPath();
    ctx.moveTo(-900, LOGICAL_H - 58);
    ctx.quadraticCurveTo(220, LOGICAL_H - 135, 520, LOGICAL_H - 64);
    ctx.quadraticCurveTo(880, LOGICAL_H - 140, 1380, LOGICAL_H - 62);
    ctx.lineTo(LOGICAL_W + 900, LOGICAL_H);
    ctx.lineTo(-900, LOGICAL_H);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Gentle full-bleed Ocean Waves at bottom + tiny drifting paper sailboat
    const boatX = ((time * 24 + 340) % (LOGICAL_W + 180)) - 90;
    const boatY = LOGICAL_H - 66 + Math.sin(boatX * 0.018 + time * 2.1) * 6;
    ctx.save();
    ctx.translate(boatX, boatY);
    ctx.rotate(Math.cos(boatX * 0.018 + time * 2.1) * 0.08);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(14, -4);
    ctx.lineTo(0, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F26B5B';
    ctx.beginPath();
    ctx.moveTo(-16, -2);
    ctx.lineTo(18, -2);
    ctx.lineTo(12, 8);
    ctx.lineTo(-10, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.fillStyle = '#97D7EC';
    ctx.beginPath();
    ctx.moveTo(-900, LOGICAL_H - 64);
    for (let x = -900; x <= LOGICAL_W + 900; x += 48) {
      const wy = LOGICAL_H - 58 + Math.sin(x * 0.018 + time * 2.1) * 8;
      ctx.lineTo(x, wy);
    }
    ctx.lineTo(LOGICAL_W + 900, LOGICAL_H + 450);
    ctx.lineTo(-900, LOGICAL_H + 450);
    ctx.closePath();
    ctx.fill();

    // Soft wave foam ribbon
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = -900; x <= LOGICAL_W + 900; x += 48) {
      const wy = LOGICAL_H - 58 + Math.sin(x * 0.018 + time * 2.1) * 8;
      if (x === -900) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
    ctx.restore();

    // Title Banner (crisp Baloo 2 Vietnamese typography)
    drawCrispText(ctx, 'BÉ KHÁM PHÁ', LOGICAL_W / 2, 48, {
      size: 44,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#3B312B',
      outlineColor: '#FFFDF7',
      outlineWidth: 6,
      shadowOffsetY: 3,
    });

    const st = store.getState();
    const name = st.childName || 'Bé yêu';
    const recCount = parentRecorder.getRecordedCount();
    const voiceBadge =
      st.voiceMode === 'recorded_only'
        ? `Chỉ giọng ghi âm (${recCount}/8)`
        : st.voiceMode === 'sfx_only'
          ? 'Chỉ âm thanh vui'
          : st.voiceMode === 'bot_light'
            ? 'Bot miền Nam (ít nói)'
            : `Ưu tiên ghi âm (${recCount}/8) • Bot ít nói`;
    drawCrispText(ctx, `Thế giới tuổi thơ của ${name} • ${voiceBadge}`, LOGICAL_W / 2, 92, {
      size: 18,
      weight: 800,
      font: FONT_BODY,
      color: '#5E4F45',
    });

    // 6 World Cards with Level badge, progress bar & star count
    const stars = st.stars;
    WORLD_CARDS.forEach((card, idx) => {
      const floatY = Math.sin(time * 2.0 + idx * 0.9) * 3.5;
      const pulse = this.cardPulse.get(card.id) ?? 0;
      const cx = card.x + card.w / 2;
      const cy = card.y + card.h / 2 + floatY;
      const prog = store.getWorldProgress(card.id);
      const lvMeta = LEVEL_META[prog.level];

      ctx.save();
      ctx.translate(cx, cy);
      const sc = 1 + Math.sin(pulse * Math.PI) * 0.06;
      ctx.scale(sc, sc);
      drawRoundedCard(ctx, -card.w / 2, -card.h / 2, card.w, card.h, 28, card.bg, INK, 7);

      // Subtle top glossy highlight stripe
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      roundRectPath(ctx, -card.w / 2 + 12, -card.h / 2 + 8, card.w - 24, 16, 10);
      ctx.fill();
      ctx.restore();

      // Decorative soft inner halo
      ctx.fillStyle = card.halo;
      ctx.beginPath();
      ctx.arc(0, -24, 62, 0, Math.PI * 2);
      ctx.fill();

      this.drawCardIcon(ctx, card.id, 0, -22, time);

      drawCrispText(ctx, card.title, 0, 48, {
        size: 22,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });

      drawCrispText(ctx, card.subtitle, 0, 74, {
        size: 14,
        weight: 700,
        font: FONT_BODY,
        color: '#5E4F45',
      });

      // Mini Level Progress Bar inside bottom of card
      const barW = 200;
      const ratio = prog.needed > 0 ? Math.min(1, prog.done / prog.needed) : 1;
      ctx.fillStyle = 'rgba(59,49,43,0.12)';
      roundRectPath(ctx, -barW / 2, 91, barW, 8, 4);
      ctx.fill();
      ctx.fillStyle = lvMeta.color;
      roundRectPath(ctx, -barW / 2, 91, Math.max(10, barW * ratio), 8, 4);
      ctx.fill();

      // Level pill in top-left of card
      drawRoundedCard(ctx, -card.w / 2 + 14, -card.h / 2 + 12, 74, 30, 13, lvMeta.color, INK, 2);
      drawCrispText(ctx, `${lvMeta.short} ${lvMeta.label}`, -card.w / 2 + 51, -card.h / 2 + 28, {
        size: 13,
        weight: 800,
        font: FONT_DISPLAY,
        color: prog.level === 3 ? '#FFFDF7' : INK,
      });

      // Star badge in top-right of card
      const count = stars[card.id] ?? 0;
      drawRoundedCard(ctx, card.w / 2 - 74, -card.h / 2 + 12, 60, 32, 14, '#FFFDF7', INK, 2);
      ctx.save();
      ctx.translate(card.w / 2 - 56, -card.h / 2 + 28);
      drawStarPath(ctx, 10);
      ctx.fillStyle = '#FFB703';
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();

      drawCrispText(ctx, String(count), card.w / 2 - 42, -card.h / 2 + 29, {
        size: 16,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
        align: 'left',
      });

      ctx.restore();
    });
  }

  private drawHotAirBalloon(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(time * 0.7) * 0.05);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    // Strings
    ctx.beginPath();
    ctx.moveTo(-8, 18);
    ctx.lineTo(-5, 32);
    ctx.moveTo(8, 18);
    ctx.lineTo(5, 32);
    ctx.stroke();
    // Basket
    ctx.fillStyle = '#B57D40';
    roundRectPath(ctx, -9, 32, 18, 12, 4);
    ctx.fill();
    ctx.stroke();
    // Balloon
    ctx.fillStyle = '#F26B5B';
    ctx.beginPath();
    ctx.ellipse(0, -4, 22, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.ellipse(0, -4, 10, 25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawTinyBird(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
    const flap = Math.sin(time * 7) * 5;
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = '#5E4F45';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, -flap);
    ctx.quadraticCurveTo(-4, -6, 0, 0);
    ctx.quadraticCurveTo(4, -6, 10, -flap);
    ctx.stroke();
    ctx.restore();
  }

  private drawCardIcon(
    ctx: CanvasRenderingContext2D,
    id: WorldId,
    x: number,
    y: number,
    time: number
  ): void {
    switch (id) {
      case 'town':
        drawDumpTruck(ctx, x, y + 6, 0.9, false);
        break;
      case 'dino':
        drawTRex(ctx, x, y + 4, 1.04, '#6BCB77', true, time);
        break;
      case 'letters':
        drawLetterArt(ctx, 'star_lantern', x + 30, y, 62, time);
        drawCrispText(ctx, 'Ă', x - 24, y + 4, {
          size: 56,
          weight: 800,
          font: FONT_DISPLAY,
          color: '#E63946',
          outlineColor: INK,
          outlineWidth: 6,
        });
        break;
      case 'math':
        drawCrispText(ctx, '1 2 3', x, y - 6, {
          size: 46,
          weight: 800,
          font: FONT_DISPLAY,
          color: '#FFB703',
          outlineColor: INK,
          outlineWidth: 6,
        });
        drawCrispText(ctx, '+  −  =', x, y + 32, {
          size: 26,
          weight: 800,
          font: FONT_DISPLAY,
          color: '#2A9D8F',
        });
        break;
      case 'logic':
        drawLetterArt(ctx, 'rocket', x - 20, y + 4, 70, time);
        drawLetterArt(ctx, 'ball', x + 32, y + 18, 44, time);
        break;
      case 'family':
        drawFamilyMember(ctx, 'dad', x - 28, y + 6, 0.7, true, time);
        drawFamilyMember(ctx, 'mom', x + 28, y + 6, 0.7, true, time);
        drawFamilyMember(ctx, 'boy', x, y + 16, 0.62, true, time);
        break;
    }
  }

  private drawSun(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(this.sunScale, this.sunScale);

    ctx.save();
    ctx.rotate(time * 0.25);
    ctx.strokeStyle = '#FFB703';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * 2 * i) / 10;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 36, Math.sin(a) * 36);
      ctx.lineTo(Math.cos(a) * 48, Math.sin(a) * 48);
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = '#FFD166';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-9, -4, 3.2, 0, Math.PI * 2);
    ctx.arc(9, -4, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 3, 9.5, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  onPointerDown(ev: PointerEventData): void {
    if (Math.hypot(ev.x - 106, ev.y - 78) <= 50) {
      this.sunScale = 1.28;
      soundEngine.playMarimba(6, 0.25);
      this.app.particles.burstStars(106, 78, 8);
      narration.speak('Ông mặt trời chào con nè!', {
        clipId: 'home_sun',
        interrupt: true,
        priority: 'chatter',
      });
      return;
    }

    if (Math.hypot(ev.x - 1218, ev.y - 152) <= 44) {
      this.balloonBounce = 1;
      soundEngine.playMarimba(4, 0.24);
      this.app.particles.burstConfetti(1218, 138, 12);
      narration.triggerHaptic(12);
      return;
    }

    for (const card of WORLD_CARDS) {
      if (
        ev.x >= card.x &&
        ev.x <= card.x + card.w &&
        ev.y >= card.y &&
        ev.y <= card.y + card.h
      ) {
        this.cardPulse.set(card.id, 1);
        soundEngine.playSnap();
        narration.triggerHaptic(14);
        this.app.particles.burstStars(ev.x, ev.y, 10);
        window.setTimeout(() => {
          this.app.switchScene(card.id);
        }, 120);
        return;
      }
    }
  }

  onPointerMove(_ev: PointerEventData): void {}
  onPointerUp(_ev: PointerEventData): void {}
}
