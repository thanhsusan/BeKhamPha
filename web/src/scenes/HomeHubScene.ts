import { GameApp, PointerEventData, Scene, fillFullBackdrop, getVisibleWorldBounds } from '../engine/appShell';
import { LOGICAL_H, LOGICAL_W } from '../engine/physics';
import { drawStarPath } from '../engine/particles';
import { LEVEL_META, store, WorldId } from '../state/store';
import { parentRecorder } from '../audio/parentRecorder';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import { updateManager } from '../update/updateManager';
import {
  FONT_BODY,
  FONT_DISPLAY,
  INK,
  drawCrispText,
  drawDumpTruck,
  drawFamilyMember,
  drawRoundedCard,
  drawRubberDuck,
  drawSillyShades,
  drawSmoothCloud,
  drawTRex,
  radialShade,
  roundRectPath,
  verticalGrad,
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
  ribbon: string;
}

const WORLD_CARDS: WorldCardDef[] = [
  {
    id: 'town',
    title: 'Thành Phố Xe Cộ',
    subtitle: 'Lái xe đua, độ xe, cứu hộ & đường ray',
    x: 84,
    y: 168,
    w: 348,
    h: 222,
    bg: '#FFE7BD',
    ribbon: '#FFCF70',
  },
  {
    id: 'dino',
    title: 'Thung Lũng Khủng Long',
    subtitle: 'Chăm khủng long, phiêu lưu, đào thẻ & bác sĩ',
    x: 466,
    y: 168,
    w: 348,
    h: 222,
    bg: '#D8F3DC',
    ribbon: '#95D5B2',
  },
  {
    id: 'letters',
    title: 'Vườn Chữ Cái Việt',
    subtitle: 'Quái vật chữ, đường đua viết, khí cầu & tàu từ',
    x: 848,
    y: 168,
    w: 348,
    h: 222,
    bg: '#FFD9E2',
    ribbon: '#FFA8C0',
  },
  {
    id: 'math',
    title: 'Xưởng Toán Vui',
    subtitle: 'Đếm hạt, cân & cá sấu so sánh',
    x: 84,
    y: 416,
    w: 348,
    h: 222,
    bg: '#CDEAC0',
    ribbon: '#9BE0A0',
  },
  {
    id: 'logic',
    title: 'Xưởng Tư Duy',
    subtitle: 'Xếp hình, tháp gỗ & đào lật thẻ',
    x: 466,
    y: 416,
    w: 348,
    h: 222,
    bg: '#D2E9FF',
    ribbon: '#99CEFF',
  },
  {
    id: 'family',
    title: 'Ngôi Nhà Gia Đình',
    subtitle: 'Khuấy canh, tưới hoa & gắn kết',
    x: 848,
    y: 416,
    w: 348,
    h: 222,
    bg: '#FFE3D8',
    ribbon: '#FFB8A2',
  },
];

export class HomeHubScene implements Scene {
  id = 'home' as const;
  title = 'Đảo Khám Phá';
  private app!: GameApp;
  private sunScale = 1;
  private sunCoolTimer = 0;
  private lighthouseFlash = 0;
  private balloonBounce = 0;
  private windmillBoost = 0;
  private boatHop = 0;
  private cardPulse = new Map<WorldId, number>();
  private hasGreeted = false;
  private dioramaCache = new Map<WorldId, HTMLCanvasElement>();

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
    return 'Chạm vô hòn đảo con thích để chơi nha!';
  }

  getRepeatClipId(): string {
    return 'home_repeat';
  }

  update(dt: number): void {
    if (this.sunScale > 1) this.sunScale = Math.max(1, this.sunScale - dt * 2.2);
    if (this.sunCoolTimer > 0) this.sunCoolTimer = Math.max(0, this.sunCoolTimer - dt);
    if (this.lighthouseFlash > 0) this.lighthouseFlash = Math.max(0, this.lighthouseFlash - dt * 1.4);
    if (this.balloonBounce > 0) this.balloonBounce = Math.max(0, this.balloonBounce - dt * 2.4);
    if (this.windmillBoost > 0) this.windmillBoost = Math.max(0, this.windmillBoost - dt * 1.4);
    if (this.boatHop > 0) this.boatHop = Math.max(0, this.boatHop - dt * 2.4);
    for (const [k, v] of this.cardPulse.entries()) {
      const nv = Math.max(0, v - dt * 3);
      if (nv === 0) this.cardPulse.delete(k);
      else this.cardPulse.set(k, nv);
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    // Rich sunlit pastel sky panorama
    fillFullBackdrop(ctx, '#A9E2FF', '#DCF4FF', '#FFF6E3');

    // Warm rotating sunbeams radiating softly behind sky
    ctx.save();
    ctx.translate(106, 78);
    ctx.rotate(time * 0.08);
    for (let i = 0; i < 12; i++) {
      ctx.rotate((Math.PI * 2) / 12);
      ctx.fillStyle = 'rgba(255, 240, 175, 0.22)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-22, 260);
      ctx.lineTo(22, 260);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Seamless clouds & floating birds
    drawSmoothCloud(ctx, ((time * 15) % (LOGICAL_W + 300)) - 150, 74, 1.06);
    drawSmoothCloud(ctx, ((time * 10 + 520) % (LOGICAL_W + 300)) - 150, 108, 0.82);
    drawSmoothCloud(ctx, ((time * 13 + 940) % (LOGICAL_W + 300)) - 150, 68, 0.9);
    this.drawTinyBird(ctx, ((time * 32 + 200) % (LOGICAL_W + 140)) - 70, 138, time);
    this.drawTinyBird(ctx, ((time * 26 + 760) % (LOGICAL_W + 140)) - 70, 128, time + 1.4);

    // Hot-air balloon easter egg
    this.drawHotAirBalloon(
      ctx,
      1218,
      152 + Math.sin(time * 0.9) * 11 - Math.sin(this.balloonBounce * Math.PI) * 32,
      time
    );

    // Smiling Interactive Sun
    this.drawSun(ctx, 106, 78, time);

    // Distant lavender-mint mountains (scoped to visible bounds)
    const vb = getVisibleWorldBounds();
    ctx.save();
    ctx.fillStyle = 'rgba(148, 206, 198, 0.45)';
    ctx.beginPath();
    ctx.moveTo(vb.left, LOGICAL_H - 64);
    ctx.quadraticCurveTo(140, LOGICAL_H - 185, 420, LOGICAL_H - 70);
    ctx.quadraticCurveTo(700, LOGICAL_H - 210, 1020, LOGICAL_H - 72);
    ctx.quadraticCurveTo(1240, LOGICAL_H - 170, vb.right, LOGICAL_H - 64);
    ctx.lineTo(vb.right, vb.bottom);
    ctx.lineTo(vb.left, vb.bottom);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Closer emerald rolling island hills
    ctx.save();
    ctx.fillStyle = verticalGrad(ctx, LOGICAL_H - 150, LOGICAL_H - 40, '#95D5B2', 18, -22);
    ctx.beginPath();
    ctx.moveTo(vb.left, LOGICAL_H - 54);
    ctx.quadraticCurveTo(180, LOGICAL_H - 148, 490, LOGICAL_H - 60);
    ctx.quadraticCurveTo(860, LOGICAL_H - 146, vb.right, LOGICAL_H - 58);
    ctx.lineTo(vb.right, vb.bottom);
    ctx.lineTo(vb.left, vb.bottom);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Interactive Dutch Windmill on far-left hill
    this.drawWindmill(ctx, 42, LOGICAL_H - 118, time);

    // Striped Coastal Lighthouse on far-right hill
    this.drawLighthouse(ctx, 1236, LOGICAL_H - 120, time);

    // Playful leaping dolphin arc in ocean
    const dCycle = (time * 0.35) % 4;
    if (dCycle < 1.1) {
      const p = dCycle / 1.1;
      const dx = 900 + p * 120;
      const dy = LOGICAL_H - 48 - Math.sin(p * Math.PI) * 34;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate((p - 0.5) * 1.4);
      ctx.fillStyle = '#5AA9E6';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Bobbing Sailboat (tappable!)
    const boatX = ((time * 24 + 340) % (LOGICAL_W + 180)) - 90;
    const boatY =
      LOGICAL_H -
      66 +
      Math.sin(boatX * 0.018 + time * 2.1) * 5 -
      Math.sin(this.boatHop * Math.PI) * 16;
    ctx.save();
    ctx.translate(boatX, boatY);
    ctx.rotate(Math.cos(boatX * 0.018 + time * 2.1) * 0.08);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(16, -4);
    ctx.lineTo(0, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(-12, -4);
    ctx.lineTo(0, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F26B5B';
    ctx.beginPath();
    ctx.moveTo(-18, -2);
    ctx.lineTo(20, -2);
    ctx.lineTo(13, 9);
    ctx.lineTo(-12, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    if (this.boatHop > 0.05) {
      drawRubberDuck(
        ctx,
        boatX + 36,
        boatY - 8 - Math.sin(this.boatHop * Math.PI) * 26,
        0.72,
        Math.abs(Math.sin(this.boatHop * Math.PI * 2)) * 0.4
      );
    }

    // Shimmering layered Ocean waves (visible bounds, 56px wave step)
    ctx.save();
    const seaGrad = ctx.createLinearGradient(0, LOGICAL_H - 68, 0, vb.bottom);
    seaGrad.addColorStop(0, '#7BDFF2');
    seaGrad.addColorStop(0.45, '#4ECDC4');
    seaGrad.addColorStop(1, '#2A9D8F');
    ctx.fillStyle = seaGrad;
    ctx.beginPath();
    const startWx = Math.floor(vb.left / 56) * 56;
    ctx.moveTo(startWx, LOGICAL_H - 54 + Math.sin(startWx * 0.018 + time * 2.1) * 7);
    for (let x = startWx + 56; x <= vb.right + 56; x += 56) {
      const wy = LOGICAL_H - 54 + Math.sin(x * 0.018 + time * 2.1) * 7;
      ctx.lineTo(x, wy);
    }
    ctx.lineTo(vb.right + 56, vb.bottom);
    ctx.lineTo(startWx, vb.bottom);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = startWx; x <= vb.right + 56; x += 56) {
      const wy = LOGICAL_H - 54 + Math.sin(x * 0.018 + time * 2.1) * 7;
      if (x === startWx) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
    ctx.restore();

    // Storybook Wooden Title Banner
    drawRoundedCard(ctx, LOGICAL_W / 2 - 224, 14, 448, 62, 26, '#FFF7DF', INK, 5);
    ctx.save();
    for (const sx of [LOGICAL_W / 2 - 190, LOGICAL_W / 2 + 190]) {
      ctx.save();
      ctx.translate(sx, 44);
      ctx.rotate(time * 0.9);
      drawStarPath(ctx, 13);
      ctx.fillStyle = '#FFB703';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    drawCrispText(ctx, 'BÉ KHÁM PHÁ', LOGICAL_W / 2, 47, {
      size: 40,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#E0603F',
      outlineColor: INK,
      outlineWidth: 5,
      shadowOffsetY: 2,
    });

    const st = store.getState();
    const name = st.childName || 'Bé yêu';
    const recCount = parentRecorder.getRecordedCount();
    const appVer = updateManager.getSnapshot().local.appVersionName;
    const voiceBadge =
      st.voiceMode === 'recorded_only'
        ? `Chỉ giọng ghi âm (${recCount}/8)`
        : st.voiceMode === 'sfx_only'
          ? 'Chỉ âm thanh vui'
          : st.voiceMode === 'bot_light'
            ? 'Bot miền Nam (ít nói)'
            : `Ưu tiên ghi âm (${recCount}/8) • v${appVer}`;
    drawRoundedCard(ctx, LOGICAL_W / 2 - 246, 86, 492, 32, 16, 'rgba(255,253,247,0.9)', INK, 2);
    drawCrispText(ctx, `Đảo tuổi thơ của ${name} • ${voiceBadge}`, LOGICAL_W / 2, 103, {
      size: 15,
      weight: 800,
      font: FONT_BODY,
      color: '#5E4F45',
    });

    // 6 Living Diorama Cards with clipped miniature world scenery!
    const stars = st.stars;
    WORLD_CARDS.forEach((card, idx) => {
      const floatY = Math.sin(time * 1.9 + idx * 0.85) * 3.2;
      const pulse = this.cardPulse.get(card.id) ?? 0;
      const cx = card.x + card.w / 2;
      const cy = card.y + card.h / 2 + floatY;
      const prog = store.getWorldProgress(card.id);
      const lvMeta = LEVEL_META[prog.level];

      ctx.save();
      ctx.translate(cx, cy);
      const sc = 1 + Math.sin(pulse * Math.PI) * 0.06;
      ctx.scale(sc, sc);

      // Card base drop shadow & frame
      drawRoundedCard(ctx, -card.w / 2, -card.h / 2, card.w, card.h, 28, card.bg, INK, 7);

      // Cached static mini-diorama window (ZERO per-frame ctx.clip!)
      const winW = card.w - 12;
      const winH = 134;
      const winX = -card.w / 2 + 6;
      const winY = -card.h / 2 + 6;
      const cached = this.getCachedDiorama(card.id, winW, winH);
      if (cached) {
        ctx.drawImage(cached, winX, winY, winW, winH);
      } else {
        this.drawMiniDioramaBackdrop(ctx, card.id, winX, winY, winW, winH);
      }
      this.drawCardIcon(ctx, card.id, 0, -34, time);

      // Subtle frame around diorama window
      ctx.strokeStyle = 'rgba(59,49,43,0.18)';
      ctx.lineWidth = 2;
      roundRectPath(ctx, -card.w / 2 + 6, -card.h / 2 + 6, card.w - 12, 134, 22);
      ctx.stroke();

      // Tactile title ribbon pill
      drawRoundedCard(ctx, -card.w / 2 + 18, 22, card.w - 36, 40, 14, card.ribbon, INK, 2.5);
      drawCrispText(ctx, card.title, 0, 43, {
        size: 20,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });

      drawCrispText(ctx, card.subtitle, 0, 76, {
        size: 13.5,
        weight: 800,
        font: FONT_BODY,
        color: '#5E4F45',
      });

      // Level Progress Bar
      const barW = 216;
      const ratio = prog.needed > 0 ? Math.min(1, prog.done / prog.needed) : 1;
      ctx.fillStyle = 'rgba(59,49,43,0.14)';
      roundRectPath(ctx, -barW / 2, 92, barW, 9, 4.5);
      ctx.fill();
      ctx.fillStyle = lvMeta.color;
      roundRectPath(ctx, -barW / 2, 92, Math.max(12, barW * ratio), 9, 4.5);
      ctx.fill();

      // Level badge (top-left)
      drawRoundedCard(ctx, -card.w / 2 + 14, -card.h / 2 + 12, 76, 30, 13, lvMeta.color, INK, 2);
      drawCrispText(ctx, `${lvMeta.short} ${lvMeta.label}`, -card.w / 2 + 52, -card.h / 2 + 28, {
        size: 13,
        weight: 800,
        font: FONT_DISPLAY,
        color: prog.level === 3 ? '#FFFDF7' : INK,
      });

      // Star badge (top-right)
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

  private getCachedDiorama(id: WorldId, w: number, h: number): HTMLCanvasElement | null {
    const existing = this.dioramaCache.get(id);
    if (existing) return existing;
    if (typeof document === 'undefined') return null;
    const off = document.createElement('canvas');
    off.width = Math.round(w);
    off.height = Math.round(h);
    const octx = off.getContext('2d');
    if (!octx) return null;
    octx.save();
    roundRectPath(octx, 0, 0, w, h, 22);
    octx.clip();
    this.drawMiniDioramaBackdrop(octx, id, 0, 0, w, h);
    octx.restore();
    this.dioramaCache.set(id, off);
    return off;
  }

  private drawMiniDioramaBackdrop(
    ctx: CanvasRenderingContext2D,
    id: WorldId,
    x: number,
    y: number,
    w: number,
    h: number
  ): void {
    const cx = x + w / 2;
    if (id === 'town') {
      ctx.fillStyle = verticalGrad(ctx, y, y + h, '#BDE8FF', 10, -8);
      ctx.fillRect(x, y, w, h);
      // Elevated rail viaduct line in backdrop
      ctx.fillStyle = '#D6C7B2';
      ctx.fillRect(x, y + 66, w, 8);
      // Mini skyline silhouettes
      ctx.fillStyle = '#E8D6CB';
      ctx.fillRect(x + 28, y + 36, 46, 72);
      ctx.fillStyle = '#DCEEFB';
      ctx.fillRect(x + 258, y + 26, 52, 82);
      ctx.fillStyle = '#FCE6B8';
      ctx.fillRect(x + 216, y + 48, 38, 60);
      // Road
      ctx.fillStyle = '#7A6F67';
      ctx.fillRect(x, y + 96, w, 40);
      ctx.fillStyle = '#FFD166';
      for (let rx = x + 14; rx < x + w; rx += 46) {
        ctx.fillRect(rx, y + 112, 24, 5);
      }
    } else if (id === 'dino') {
      ctx.fillStyle = verticalGrad(ctx, y, y + h, '#CCF2DF', 10, -10);
      ctx.fillRect(x, y, w, h);
      // Distant mini volcano
      ctx.fillStyle = '#A8896C';
      ctx.beginPath();
      ctx.moveTo(cx + 42, y + 98);
      ctx.lineTo(cx + 76, y + 24);
      ctx.lineTo(cx + 102, y + 24);
      ctx.lineTo(cx + 142, y + 98);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(cx + 89, y + 14, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7BD88F';
      ctx.fillRect(x, y + 94, w, 42);
    } else if (id === 'letters') {
      ctx.fillStyle = verticalGrad(ctx, y, y + h, '#FFF0F5', 6, -10);
      ctx.fillRect(x, y, w, h);
      // Pastel bunting along top
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#FFADAD' : '#FFD166';
        ctx.beginPath();
        ctx.moveTo(x + 12 + i * 40, y);
        ctx.lineTo(x + 36 + i * 40, y);
        ctx.lineTo(x + 24 + i * 40, y + 22);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#F6D8AE';
      ctx.fillRect(x, y + 102, w, 34);
    } else if (id === 'math') {
      ctx.fillStyle = verticalGrad(ctx, y, y + h, '#E6F9E8', 6, -10);
      ctx.fillRect(x, y, w, h);
      // Subtle grid graph paper
      ctx.strokeStyle = 'rgba(42,157,143,0.12)';
      ctx.lineWidth = 1.5;
      for (let gx = x; gx < x + w; gx += 28) {
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.lineTo(gx, y + h);
        ctx.stroke();
      }
      ctx.fillStyle = '#E6C28F';
      ctx.fillRect(x, y + 102, w, 34);
    } else if (id === 'logic') {
      ctx.fillStyle = verticalGrad(ctx, y, y + h, '#DFF0FF', 6, -10);
      ctx.fillRect(x, y, w, h);
      // Decorative static workshop gears
      for (const [gx, gy] of [
        [x + 62, y + 48],
        [x + w - 58, y + 48],
      ]) {
        ctx.save();
        ctx.translate(gx, gy);
        ctx.fillStyle = 'rgba(90,169,230,0.22)';
        for (let i = 0; i < 6; i++) {
          ctx.rotate(Math.PI / 3);
          ctx.fillRect(-5, -24, 10, 12);
        }
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#E8C594';
      ctx.fillRect(x, y + 102, w, 34);
    } else {
      ctx.fillStyle = verticalGrad(ctx, y, y + h, '#FFF1E6', 6, -10);
      ctx.fillRect(x, y, w, h);
      // Sunlit window behind family
      ctx.fillStyle = '#CFEFFF';
      roundRectPath(ctx, cx - 50, y + 12, 100, 56, 10);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#E8C594';
      ctx.fillRect(x, y + 98, w, 38);
    }
  }

  private drawWindmill(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = verticalGrad(ctx, 0, 62, '#FFF3D6', 10, -18);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(14, 0);
    ctx.lineTo(22, 62);
    ctx.lineTo(-22, 62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F26B5B';
    ctx.beginPath();
    ctx.arc(0, 0, 14, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.rotate(time * (1.2 + this.windmillBoost * 5.5));
    ctx.fillStyle = '#D9A76A';
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      roundRectPath(ctx, -4, 0, 8, 34, 3);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawLighthouse(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
    ctx.save();
    ctx.translate(x, y);
    // Sweeping light beam (bright golden burst when tapped!)
    const beam = 0.25 + Math.abs(Math.sin(time * 1.4)) * 0.28 + this.lighthouseFlash * 0.42;
    ctx.fillStyle = `rgba(255, 243, 176, ${Math.min(0.95, beam)})`;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(-110 - this.lighthouseFlash * 55, -34 - this.lighthouseFlash * 16);
    ctx.lineTo(-110 - this.lighthouseFlash * 55, 12 + this.lighthouseFlash * 16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.fillStyle = '#FFF9EE';
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(12, 0);
    ctx.lineTo(18, 60);
    ctx.lineTo(-18, 60);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F26B5B';
    ctx.fillRect(-14, 18, 28, 12);
    ctx.fillRect(-16, 40, 32, 12);
    ctx.fillStyle = '#FFD166';
    roundRectPath(ctx, -10, -14, 20, 14, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F26B5B';
    ctx.beginPath();
    ctx.moveTo(-12, -14);
    ctx.lineTo(0, -28);
    ctx.lineTo(12, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawHotAirBalloon(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(time * 0.7) * 0.05);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-8, 18);
    ctx.lineTo(-5, 32);
    ctx.moveTo(8, 18);
    ctx.lineTo(5, 32);
    ctx.stroke();
    ctx.fillStyle = verticalGrad(ctx, 32, 44, '#B57D40', 22, -20);
    roundRectPath(ctx, -9, 32, 18, 12, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = radialShade(ctx, -6, -12, 26, '#F26B5B', 28, -26);
    ctx.beginPath();
    ctx.ellipse(0, -4, 22, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = verticalGrad(ctx, -28, 22, '#FFD166', 24, -22);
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
        drawDumpTruck(ctx, x - 6 + Math.sin(time * 1.4) * 14, y + 6, 0.88, false, time, 0);
        break;
      case 'dino':
        drawTRex(ctx, x - 8, y + 4, 1.0, '#6BCB77', true, time);
        break;
      case 'letters':
        drawLetterArt(ctx, 'star_lantern', x + 36, y + 2, 60, time);
        drawCrispText(ctx, 'Ă', x - 26, y + 4, {
          size: 56,
          weight: 800,
          font: FONT_DISPLAY,
          color: '#E63946',
          outlineColor: INK,
          outlineWidth: 6,
        });
        break;
      case 'math':
        drawCrispText(ctx, '1 2 3', x, y - 8, {
          size: 46,
          weight: 800,
          font: FONT_DISPLAY,
          color: '#FFB703',
          outlineColor: INK,
          outlineWidth: 6,
        });
        drawCrispText(ctx, '+  −  =', x, y + 28, {
          size: 25,
          weight: 800,
          font: FONT_DISPLAY,
          color: '#2A9D8F',
        });
        break;
      case 'logic':
        drawLetterArt(ctx, 'rocket', x - 22, y + 2, 68, time);
        drawLetterArt(ctx, 'ball', x + 32, y + 18, 42, time);
        break;
      case 'family':
        drawFamilyMember(ctx, 'dad', x - 34, y + 4, 0.68, true, time);
        drawFamilyMember(ctx, 'mom', x + 34, y + 4, 0.68, true, time);
        drawFamilyMember(ctx, 'boy', x, y + 14, 0.6, true, time);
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
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * 2 * i) / 10;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 35, Math.sin(a) * 35);
      ctx.lineTo(Math.cos(a) * 48, Math.sin(a) * 48);
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = radialShade(ctx, -8, -8, 32, '#FFD166', 28, -22);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(242,107,91,0.36)';
    ctx.beginPath();
    ctx.arc(-14, 4, 4.5, 0, Math.PI * 2);
    ctx.arc(14, 4, 4.5, 0, Math.PI * 2);
    ctx.fill();

    if (this.sunCoolTimer > 0) {
      drawSillyShades(ctx, 0, -4, 0.96);
    } else {
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-9, -4, 3.2, 0, Math.PI * 2);
      ctx.arc(9, -4, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.beginPath();
    ctx.arc(0, 3, 9.5, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  onPointerDown(ev: PointerEventData): void {
    if (Math.hypot(ev.x - 106, ev.y - 78) <= 50) {
      this.sunScale = 1.28;
      this.sunCoolTimer = 4.0;
      soundEngine.playGiggle();
      this.app.particles.burstStars(106, 78, 10);
      this.app.particles.emitFloatingText(120, 44, 'COOL!', '#FFD166');
      narration.speak('Ông mặt trời chào con nè!', {
        clipId: 'home_sun',
        interrupt: true,
        priority: 'chatter',
      });
      return;
    }

    if (Math.hypot(ev.x - 1236, ev.y - (LOGICAL_H - 120)) <= 56) {
      this.lighthouseFlash = 1;
      soundEngine.playPartyHorn();
      this.app.particles.burstStars(1230, LOGICAL_H - 135, 16);
      this.app.particles.emitFloatingText(1180, LOGICAL_H - 178, 'TÒ TE!', '#FFB703');
      return;
    }

    if (Math.hypot(ev.x - 1218, ev.y - 152) <= 44) {
      this.balloonBounce = 1;
      soundEngine.playMarimba(4, 0.24);
      this.app.particles.burstConfetti(1218, 138, 12);
      narration.triggerHaptic(12);
      return;
    }

    if (Math.hypot(ev.x - 42, ev.y - (LOGICAL_H - 118)) <= 48) {
      this.windmillBoost = 1;
      soundEngine.playMarimba(5, 0.22);
      this.app.particles.burstStars(42, LOGICAL_H - 128, 6);
      return;
    }

    if (ev.y >= LOGICAL_H - 96 && ev.y <= LOGICAL_H - 36) {
      this.boatHop = 1;
      soundEngine.playSqueakDuck();
      this.app.particles.emitWater(ev.x, LOGICAL_H - 58, 0, -90);
      this.app.particles.emitFloatingText(ev.x, LOGICAL_H - 96, 'CHÍT!', '#FFD166');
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
