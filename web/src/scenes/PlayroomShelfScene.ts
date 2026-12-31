import { GameApp, PointerEventData, Scene, SceneId, getVisibleWorldBounds } from '../engine/appShell';
import { LOGICAL_H, LOGICAL_W } from '../engine/physics';
import { narration } from '../audio/narration';
import { soundEngine } from '../audio/soundEngine';
import { store } from '../state/store';
import { BONDING_CARDS } from '../data/familyData';
import { FONT_BODY, FONT_DISPLAY, INK, drawCrispText, drawRoundedCard, roundRectPath } from '../graphics/uiKit';
import {
  POK_PALETTE,
  RoomMood,
  drawBrassScrew,
  drawContactShadow,
  drawGlossySphere,
  drawMontessoriCharacter,
  drawWoodBlockShape,
  drawWoodPanel,
  fillLinenBackdrop,
} from '../graphics/pokArt';
import { StaticLayerCache } from '../graphics/spriteCache';

interface ShelfToyCard {
  id: SceneId;
  label: string;
  accent: string;
  x: number;
  y: number;
  w: number;
  h: number;
  bounce: number;
}

const MOOD_ORDER: RoomMood[] = ['morning', 'sunset', 'night'];

export class PlayroomShelfScene implements Scene {
  id: SceneId = 'shelf';
  title = 'Phòng Đồ Chơi Gỗ';
  hideBackButton = true;

  private app!: GameApp;
  private mood: RoomMood = 'morning';
  private plantSway = 0;
  private duckBounce = 0;
  private boxBounce = 0;
  private familyCardOpen = false;
  private familyCardIndex = 0;
  private backdropCache = new StaticLayerCache();

  private toys: ShelfToyCard[] = [
    { id: 'marble', label: 'Máy Bi Gỗ', accent: POK_PALETTE.terracotta, x: 248, y: 196, w: 242, h: 184, bounce: 0 },
    { id: 'busyboard', label: 'Bảng Bận Rộn', accent: POK_PALETTE.ochreDark, x: 519, y: 196, w: 242, h: 184, bounce: 0 },
    { id: 'dinoisland', label: 'Đảo Khủng Long', accent: '#5D8E6D', x: 790, y: 196, w: 242, h: 184, bounce: 0 },
    { id: 'blobs', label: 'Đốm Nhạc Mềm', accent: POK_PALETTE.lavender, x: 248, y: 416, w: 242, h: 184, bounce: 0 },
    { id: 'tangram', label: 'Tranh Ghép Gỗ', accent: POK_PALETTE.sageDark, x: 519, y: 416, w: 242, h: 184, bounce: 0 },
    { id: 'blocks', label: 'Chữ & Số Gỗ', accent: POK_PALETTE.rose, x: 790, y: 416, w: 242, h: 184, bounce: 0 },
  ];

  enter(app: GameApp): void {
    this.app = app;
    this.familyCardOpen = false;
    if (!app.hasSeenScene('shelf')) {
      app.markSceneSeen('shelf');
      narration.speak(
        'Chào con đến phòng đồ chơi gỗ! Thích món nào, con chạm vô chơi tự nhiên nha!',
        { clipId: 'pok_shelf_welcome', priority: 'intro' }
      );
    }
  }

  exit(): void {
    this.familyCardOpen = false;
    this.backdropCache.clear();
  }

  onBack(): boolean {
    if (this.familyCardOpen) {
      this.familyCardOpen = false;
      return true;
    }
    return false;
  }

  getRepeatInstruction(): string {
    return 'Chào con đến phòng đồ chơi gỗ! Thích món nào, con chạm vô chơi tự nhiên nha!';
  }

  getRepeatClipId(): string {
    return 'pok_shelf_welcome';
  }

  update(dt: number): void {
    this.plantSway *= Math.exp(-3 * dt);
    this.duckBounce = Math.max(0, this.duckBounce - dt * 3.4);
    this.boxBounce = Math.max(0, this.boxBounce - dt * 3.4);
    for (const t of this.toys) {
      if (t.bounce > 0) t.bounce = Math.max(0, t.bounce - dt * 4);
    }
  }

  onPointerDown(ev: PointerEventData): void {
    if (this.familyCardOpen) {
      if (Math.hypot(ev.x - 954, ev.y - 166) <= 30) {
        this.familyCardOpen = false;
        soundEngine.playWoodClack(0.5, 1.2);
        return;
      }
      if (ev.x >= 352 && ev.x <= 548 && ev.y >= 492 && ev.y <= 552) {
        this.familyCardIndex = (this.familyCardIndex + 1) % BONDING_CARDS.length;
        soundEngine.playCardFlip();
        this.speakCurrentBondingCard();
        return;
      }
      if (ev.x >= 578 && ev.x <= 916 && ev.y >= 492 && ev.y <= 552) {
        store.incrementBonding();
        store.recordDiscovery('family', 1);
        soundEngine.playBellChime(4, 0.24);
        this.app.particles.burstHearts(746, 492, 10);
        this.familyCardIndex = (this.familyCardIndex + 1) % BONDING_CARDS.length;
        this.familyCardOpen = false;
        narration.celebrate(BONDING_CARDS[this.familyCardIndex].praise, 'hello_family');
        return;
      }
      if (ev.x < 310 || ev.x > 970 || ev.y < 140 || ev.y > 580) {
        this.familyCardOpen = false;
      }
      return;
    }

    // 1. Left sunny window -> cycle morning / sunset / night
    if (ev.x >= 36 && ev.x <= 186 && ev.y >= 118 && ev.y <= 376) {
      const idx = MOOD_ORDER.indexOf(this.mood);
      this.mood = MOOD_ORDER[(idx + 1) % MOOD_ORDER.length];
      soundEngine.playBellChime(this.mood === 'morning' ? 5 : this.mood === 'sunset' ? 2 : 0, 0.16);
      this.app.particles.emitChimeRing(112, 248, POK_PALETTE.ochre);
      return;
    }

    // 2. Right potted plant -> gentle rustle sway
    if (ev.x >= 1094 && ev.x <= 1252 && ev.y >= 260 && ev.y <= 596) {
      this.plantSway = 1.0;
      soundEngine.playBrushSand();
      return;
    }

    // 3. Wooden duck on top-left of shelf
    if (Math.hypot(ev.x - 296, ev.y - 122) <= 44) {
      this.duckBounce = 1;
      soundEngine.playSqueakDuck();
      this.app.particles.emitNote(312, 104, POK_PALETTE.ochre);
      return;
    }

    // 4. Family heart mail box on top-right of shelf
    if (ev.x >= 912 && ev.x <= 1034 && ev.y >= 88 && ev.y <= 162) {
      this.boxBounce = 1;
      this.familyCardOpen = true;
      soundEngine.playBellChime(3, 0.22);
      this.speakCurrentBondingCard();
      return;
    }

    // 5. Six wooden shelf toys
    for (const toy of this.toys) {
      if (ev.x >= toy.x && ev.x <= toy.x + toy.w && ev.y >= toy.y && ev.y <= toy.y + toy.h) {
        toy.bounce = 1;
        soundEngine.playWoodClack(0.7, 1.15);
        narration.triggerHaptic(10);
        this.app.switchScene(toy.id);
        return;
      }
    }
  }

  onPointerMove(): void {
    // Nothing dragged on shelf
  }

  onPointerUp(): void {
    // Nothing released on shelf
  }

  private speakCurrentBondingCard(): void {
    const card = BONDING_CARDS[this.familyCardIndex];
    narration.speak(card.prompt, {
      clipId: `bonding_${this.familyCardIndex}`,
      interrupt: true,
      priority: 'essential',
    });
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    const b = getVisibleWorldBounds();
    this.app.drawStaticLayer(ctx, this.backdropCache, this.mood, (octx) => {
      fillLinenBackdrop(octx, b, this.mood);

      // Subtle Montessori wainscoting wood paneling along lower wall
      const wainsY = 486;
      const floorY = 602;
      octx.save();
      octx.fillStyle = this.mood === 'night' ? '#363C4D' : '#EAE0CE';
      octx.fillRect(b.left, wainsY, b.width, floorY - wainsY);
      octx.strokeStyle = this.mood === 'night' ? 'rgba(18,20,28,0.45)' : 'rgba(130,98,66,0.16)';
      octx.lineWidth = 2;
      octx.beginPath();
      for (let x = Math.floor(b.left / 48) * 48; x < b.right; x += 48) {
        octx.moveTo(x, wainsY);
        octx.lineTo(x, floorY);
      }
      octx.stroke();
      // Wainscoting chair rail
      drawWoodPanel(octx, b.left, wainsY - 12, b.width, 16, 0, {
        fill: this.mood === 'night' ? '#584B40' : '#D9C3A3',
        shadowOffset: 3,
        depth: 2,
        borderWidth: 2,
      });
      octx.restore();

      // Warm oak floorboards
      const floorG = octx.createLinearGradient(0, floorY, 0, b.bottom);
      if (this.mood === 'night') {
        floorG.addColorStop(0, '#4A392C');
        floorG.addColorStop(1, '#31251C');
      } else {
        floorG.addColorStop(0, '#D4AD82');
        floorG.addColorStop(1, '#BC8F5F');
      }
      octx.fillStyle = floorG;
      octx.fillRect(b.left, floorY, b.width, b.bottom - floorY);
      octx.strokeStyle = this.mood === 'night' ? 'rgba(20,16,12,0.45)' : 'rgba(118,78,44,0.24)';
      octx.lineWidth = 2.2;
      octx.beginPath();
      octx.moveTo(b.left, floorY);
      octx.lineTo(b.right, floorY);
      for (let y = floorY + 34; y < b.bottom; y += 36) {
        octx.moveTo(b.left, y);
        octx.lineTo(b.right, y);
      }
      octx.stroke();

      // Multi-ring woven nursery rug beneath cabinet
      octx.save();
      drawContactShadow(octx, LOGICAL_W * 0.5, floorY + 46, 488, 48, 0.16);
      octx.fillStyle = this.mood === 'night' ? '#60554B' : '#E7DAC6';
      octx.strokeStyle = POK_PALETTE.ink;
      octx.lineWidth = 2.4;
      octx.beginPath();
      octx.ellipse(LOGICAL_W * 0.5, floorY + 40, 476, 44, 0, 0, Math.PI * 2);
      octx.fill();
      octx.stroke();
      octx.strokeStyle = 'rgba(220,117,88,0.48)';
      octx.lineWidth = 5;
      octx.beginPath();
      octx.ellipse(LOGICAL_W * 0.5, floorY + 40, 440, 34, 0, 0, Math.PI * 2);
      octx.stroke();
      octx.strokeStyle = 'rgba(124,174,149,0.5)';
      octx.lineWidth = 3;
      octx.setLineDash([8, 6]);
      octx.beginPath();
      octx.ellipse(LOGICAL_W * 0.5, floorY + 40, 416, 26, 0, 0, Math.PI * 2);
      octx.stroke();
      octx.restore();

      this.drawWallArt(octx);
      this.drawShelfTitleBanner(octx);
      this.drawShelfFrame(octx);
    });

    this.drawWindow(ctx, time);
    this.drawPlant(ctx, time);
    this.drawTopProps(ctx, time);

    for (const toy of this.toys) {
      this.drawToyCubby(ctx, toy, time);
    }

    if (this.familyCardOpen) {
      this.drawFamilyModal(ctx, time);
    }
  }

  private drawWallArt(ctx: CanvasRenderingContext2D): void {
    // Framed botanical print on right wall above plant
    const fx = 1126;
    const fy = 128;
    drawWoodPanel(ctx, fx, fy, 92, 114, 10, {
      fill: POK_PALETTE.woodLight,
      shadowOffset: 4,
      depth: 3,
      borderWidth: 2.4,
    });
    ctx.fillStyle = this.mood === 'night' ? '#4C566A' : POK_PALETTE.paper;
    roundRectPath(ctx, fx + 9, fy + 9, 74, 96, 4);
    ctx.fill();
    ctx.strokeStyle = POK_PALETTE.sageDark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(fx + 46, fy + 86);
    ctx.quadraticCurveTo(fx + 44, fy + 50, fx + 46, fy + 28);
    ctx.stroke();
    ctx.fillStyle = POK_PALETTE.sage;
    for (const [lx, ly, rot] of [[fx + 32, fy + 62, -0.6], [fx + 60, fy + 54, 0.6], [fx + 34, fy + 40, -0.45], [fx + 58, fy + 36, 0.45]]) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawWindow(ctx: CanvasRenderingContext2D, time: number): void {
    const wx = 40;
    const wy = 132;
    const ww = 144;
    const wh = 234;
    drawWoodPanel(ctx, wx, wy, ww, wh, 16, { fill: POK_PALETTE.woodLight, shadowOffset: 5, depth: 4 });

    const skyFill =
      this.mood === 'night' ? '#253559' : this.mood === 'sunset' ? '#EFA87B' : '#B9DCF0';
    ctx.save();
    ctx.fillStyle = skyFill;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    roundRectPath(ctx, wx + 12, wy + 12, ww - 24, wh - 24, 8);
    ctx.fill();
    ctx.stroke();

    if (this.mood === 'night') {
      ctx.fillStyle = '#FFF3C4';
      ctx.beginPath();
      ctx.arc(wx + 98, wy + 68, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = skyFill;
      ctx.beginPath();
      ctx.arc(wx + 106, wy + 62, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFDF7';
      for (const [sx, sy] of [[wx + 42, wy + 52], [wx + 66, wy + 112], [wx + 98, wy + 148]]) {
        ctx.beginPath();
        ctx.arc(sx, sy, 2.5 + Math.sin(time * 2 + sx) * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = this.mood === 'sunset' ? '#F7D06B' : '#FFE38A';
      ctx.beginPath();
      ctx.arc(wx + 96, this.mood === 'sunset' ? wy + 146 : wy + 72, 22, 0, Math.PI * 2);
      ctx.fill();
      const cx = wx + 54 + Math.sin(time * 0.35) * 10;
      ctx.fillStyle = 'rgba(255,253,247,0.88)';
      ctx.beginPath();
      ctx.arc(cx, wy + 96, 13, 0, Math.PI * 2);
      ctx.arc(cx + 15, wy + 92, 16, 0, Math.PI * 2);
      ctx.arc(cx + 30, wy + 98, 12, 0, Math.PI * 2);
      ctx.fill();
    }

    // Window crossbars
    ctx.strokeStyle = POK_PALETTE.woodLight;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(wx + ww * 0.5, wy + 12);
    ctx.lineTo(wx + ww * 0.5, wy + wh - 12);
    ctx.moveTo(wx + 12, wy + wh * 0.5);
    ctx.lineTo(wx + ww - 12, wy + wh * 0.5);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx + ww * 0.5 - 4, wy + 12);
    ctx.lineTo(wx + ww * 0.5 - 4, wy + wh - 12);
    ctx.moveTo(wx + ww * 0.5 + 4, wy + 12);
    ctx.lineTo(wx + ww * 0.5 + 4, wy + wh - 12);
    ctx.moveTo(wx + 12, wy + wh * 0.5 - 4);
    ctx.lineTo(wx + ww - 12, wy + wh * 0.5 - 4);
    ctx.moveTo(wx + 12, wy + wh * 0.5 + 4);
    ctx.lineTo(wx + ww - 12, wy + wh * 0.5 + 4);
    ctx.stroke();
    ctx.restore();

    // Window sill lip
    drawWoodPanel(ctx, wx - 10, wy + wh - 4, ww + 20, 14, 6, {
      fill: POK_PALETTE.woodMid,
      shadowOffset: 3,
      depth: 3,
      borderWidth: 2.2,
    });

    if (this.mood !== 'night') {
      const floorY = 602;
      ctx.save();
      ctx.fillStyle =
        this.mood === 'sunset' ? 'rgba(242,193,78,0.1)' : 'rgba(255,248,214,0.14)';
      ctx.beginPath();
      ctx.moveTo(wx + 14, wy + wh + 6);
      ctx.lineTo(wx + ww - 14, wy + wh + 6);
      ctx.lineTo(wx + ww + 120, floorY + 60);
      ctx.lineTo(wx + 40, floorY + 60);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  private drawPlant(ctx: CanvasRenderingContext2D, time: number): void {
    const px = 1172;
    const sway = Math.sin(time * 9) * this.plantSway * 0.14 + Math.sin(time * 1.1) * 0.02;

    drawContactShadow(ctx, px, 598, 46, 11, 0.22);

    ctx.save();
    const potG = ctx.createLinearGradient(px - 38, 492, px + 38, 492);
    potG.addColorStop(0, '#E89073');
    potG.addColorStop(0.55, POK_PALETTE.terracotta);
    potG.addColorStop(1, POK_PALETTE.terracottaDark);
    ctx.fillStyle = potG;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(px - 38, 492);
    ctx.lineTo(px + 38, 492);
    ctx.lineTo(px + 28, 594);
    ctx.lineTo(px - 28, 594);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawWoodPanel(ctx, px - 44, 478, 88, 18, 6, { fill: POK_PALETTE.terracotta, shadowOffset: 2, depth: 2 });

    ctx.translate(px, 480);
    ctx.rotate(sway);
    const leaves: Array<[number, number, number, number, string]> = [
      [-28, -42, -0.5, 44, POK_PALETTE.sageDark],
      [26, -38, 0.55, 42, POK_PALETTE.sageDark],
      [-10, -76, -0.18, 54, POK_PALETTE.sage],
      [14, -72, 0.22, 50, '#96C2AC'],
      [0, -96, 0.02, 52, POK_PALETTE.sage],
    ];
    for (const [lx, ly, rot, len, col] of leaves) {
      ctx.save();
      ctx.strokeStyle = POK_PALETTE.sageDark;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(lx * 0.4, ly * 0.5, lx, ly);
      ctx.stroke();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.fillStyle = col;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, -len * 0.35, 19, len * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawShelfTitleBanner(ctx: CanvasRenderingContext2D): void {
    const labelColor = this.mood === 'night' ? '#FBF7F0' : POK_PALETTE.ink;
    drawCrispText(ctx, 'Phòng Đồ Chơi Gỗ', LOGICAL_W * 0.5, 86, {
      size: 38,
      weight: 800,
      font: FONT_DISPLAY,
      color: labelColor,
      outlineColor: this.mood === 'night' ? POK_PALETTE.ink : 'rgba(255,253,247,0.9)',
      outlineWidth: 6,
    });
    drawCrispText(ctx, 'Chạm vào món đồ chơi con thích để khám phá nha', LOGICAL_W * 0.5, 124, {
      size: 15,
      weight: 700,
      font: FONT_BODY,
      color: this.mood === 'night' ? '#DED5C8' : POK_PALETTE.inkSoft,
    });
  }

  private drawShelfFrame(ctx: CanvasRenderingContext2D): void {
    // Ground contact shadow under entire cabinet
    drawContactShadow(ctx, LOGICAL_W * 0.5, 628, 446, 20, 0.24);

    // Outer thick walnut cabinet shell (6 balanced 2x3 Montessori cubbies)
    drawWoodPanel(ctx, 214, 158, 852, 474, 22, {
      fill: POK_PALETTE.walnut,
      grainColor: 'rgba(60, 38, 20, 0.22)',
      shadowOffset: 8,
      depth: 6,
      borderWidth: 3.4,
    });

    // Warm cream backboard inside cabinet
    drawWoodPanel(ctx, 236, 180, 808, 428, 12, {
      fill: this.mood === 'night' ? '#6D6257' : '#EFE3CE',
      grainColor: 'rgba(130, 98, 66, 0.08)',
      shadowOffset: 0,
      depth: 0,
      borderWidth: 2,
    });

    // REAL 2.5D vertical wooden dividers separating the 3 columns
    for (const dx of [496, 767]) {
      drawWoodPanel(ctx, dx, 180, 17, 428, 4, {
        fill: POK_PALETTE.walnutDeep,
        shadowOffset: 0,
        depth: 0,
        borderWidth: 2.2,
        verticalGrain: true,
      });
    }

    // Top row wooden shelf floor with slight depth shadow
    ctx.fillStyle = 'rgba(60, 40, 22, 0.12)';
    ctx.fillRect(236, 180, 808, 16);
    ctx.fillRect(236, 404, 808, 14);

    // Horizontal middle shelf divider plank
    drawWoodPanel(ctx, 222, 384, 836, 24, 7, {
      fill: POK_PALETTE.woodDark,
      shadowOffset: 3,
      depth: 5,
      borderWidth: 2.6,
    });

    // Bottom wooden plinth lip
    drawWoodPanel(ctx, 222, 600, 836, 24, 7, {
      fill: POK_PALETTE.woodDark,
      shadowOffset: 2,
      depth: 4,
      borderWidth: 2.6,
    });

    // Top wooden overhanging cap
    drawWoodPanel(ctx, 204, 146, 872, 24, 9, {
      fill: POK_PALETTE.woodMid,
      shadowOffset: 3,
      depth: 5,
      borderWidth: 3,
    });

    drawBrassScrew(ctx, 222, 158, 5);
    drawBrassScrew(ctx, 1058, 158, 5);
  }

  private drawTopProps(ctx: CanvasRenderingContext2D, time: number): void {
    // Left top wooden duck toy with contact shadow
    drawContactShadow(ctx, 296, 146, 28, 6, 0.22);
    const duckY = 122 - Math.abs(Math.sin(this.duckBounce * Math.PI)) * 18;
    ctx.save();
    ctx.translate(296, duckY);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.fillStyle = POK_PALETTE.ochre;
    ctx.beginPath();
    ctx.ellipse(0, 10, 22, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(12, -8, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = POK_PALETTE.terracotta;
    ctx.beginPath();
    ctx.ellipse(26, -6, 9, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(16, -11, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Right top Family Heart Mailbox
    drawContactShadow(ctx, 972, 148, 54, 7, 0.22);
    const bScale = 1 + Math.sin(this.boxBounce * Math.PI) * 0.12;
    ctx.save();
    ctx.translate(972, 120);
    ctx.scale(bScale, bScale);
    drawWoodPanel(ctx, -66, -28, 132, 54, 14, {
      fill: POK_PALETTE.feltRose,
      shadowOffset: 3,
      depth: 4,
      borderWidth: 2.6,
    });
    ctx.save();
    ctx.translate(-39, 0);
    ctx.scale(0.36, 0.36);
    ctx.fillStyle = POK_PALETTE.terracotta;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 26);
    ctx.bezierCurveTo(-36, 2, -34, -30, 0, -10);
    ctx.bezierCurveTo(34, -30, 36, 2, 0, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    drawCrispText(ctx, 'Thư Nhà', 16, Math.sin(time * 2.2) * 0.6, {
      size: 16,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });
    ctx.restore();
  }

  private drawToyCubby(ctx: CanvasRenderingContext2D, toy: ShelfToyCard, time: number): void {
    const cx = toy.x + toy.w * 0.5;
    const cy = toy.y + toy.h * 0.5;
    const sc = 1 + Math.sin(toy.bounce * Math.PI) * 0.055;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sc, sc);
    ctx.translate(-cx, -cy);

    // Inner recessed cubby wood floor plane
    const shelfFloorY = toy.y + toy.h - 40;
    ctx.fillStyle = this.mood === 'night' ? '#8A7866' : '#DFC39F';
    ctx.beginPath();
    ctx.moveTo(toy.x + 8, shelfFloorY - 12);
    ctx.lineTo(toy.x + toy.w - 8, shelfFloorY - 12);
    ctx.lineTo(toy.x + toy.w - 2, shelfFloorY + 6);
    ctx.lineTo(toy.x + 2, shelfFloorY + 6);
    ctx.closePath();
    ctx.fill();
    drawContactShadow(ctx, cx, shelfFloorY - 2, 76, 10, 0.16);

    // Soft pastel backdrop card inside cubby
    const bgG = ctx.createRadialGradient(cx, toy.y + 70, 12, cx, toy.y + 74, 110);
    bgG.addColorStop(0, '#FFFDF7');
    bgG.addColorStop(1, '#F3E8D5');
    ctx.fillStyle = bgG;
    roundRectPath(ctx, toy.x + 12, toy.y + 6, toy.w - 24, toy.h - 56, 14);
    ctx.fill();

    // Rich 2.5D animated miniature toy standing on shelf floor (auto-scaled cleanly to cubby width!)
    const px = cx;
    const py = toy.y + 76;
    const miniScale = Math.min(1, (toy.w - 22) / 218);
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(miniScale, miniScale);
    ctx.translate(-px, -py);
    switch (toy.id) {
      case 'dinoisland': {
        // Miniature turquoise ocean tray with lush island, smoking volcano, dotted path & tiny green dino
        drawWoodPanel(ctx, px - 82, py - 38, 164, 82, 14, {
          fill: '#6FAFC2',
          shadowOffset: 2,
          depth: 3,
          borderWidth: 2.4,
        });
        // Warm sand & sage island silhouette
        ctx.fillStyle = '#E8CE98';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(px - 6, py + 4, 62, 30, -0.05, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#84AD7E';
        ctx.beginPath();
        ctx.ellipse(px - 6, py + 3, 50, 22, -0.05, 0, Math.PI * 2);
        ctx.fill();
        // Tiny terracotta volcano with animated puff
        ctx.fillStyle = '#9E6E56';
        ctx.beginPath();
        ctx.ellipse(px - 34, py - 4, 18, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F28E3A';
        ctx.beginPath();
        ctx.ellipse(px - 34, py - 6, 8, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        const puffY = py - 18 - ((time * 14) % 14);
        ctx.fillStyle = 'rgba(255,253,247,0.75)';
        ctx.beginPath();
        ctx.arc(px - 32 + Math.sin(time * 2) * 3, puffY, 5, 0, Math.PI * 2);
        ctx.fill();
        // Dotted trace path curving across island
        ctx.strokeStyle = '#FFF5D6';
        ctx.lineWidth = 3.2;
        ctx.setLineDash([2, 8]);
        ctx.lineDashOffset = -time * 16;
        ctx.beginPath();
        ctx.moveTo(px - 10, py + 12);
        ctx.quadraticCurveTo(px + 12, py - 8, px + 34, py + 6);
        ctx.stroke();
        ctx.setLineDash([]);
        // Tiny gliding long-neck dino walking along the meadow
        const dx = Math.sin(time * 1.4) * 14;
        ctx.fillStyle = '#7CAE95';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(px + 14 + dx, py + 8, 12, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px + 26 + dx, py - 2, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Cute speckled dino egg in corner
        ctx.fillStyle = '#F6E4C8';
        ctx.beginPath();
        ctx.ellipse(px - 2, py - 8, 6, 8, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'marble': {
        drawWoodPanel(ctx, px - 64, py - 34, 128, 72, 10, { fill: POK_PALETTE.woodLight, shadowOffset: 2, depth: 3, borderWidth: 2.2 });
        ctx.save();
        ctx.translate(px - 12, py - 6);
        ctx.rotate(0.24);
        drawWoodPanel(ctx, -44, -6, 88, 12, 5, { fill: POK_PALETTE.walnut, shadowOffset: 0, depth: 2, borderWidth: 2 });
        ctx.restore();
        const prog = (time * 0.45) % 1;
        const mx = px - 42 + prog * 80;
        const my = py - 24 + prog * 24;
        drawGlossySphere(ctx, mx, my, 10.5, POK_PALETTE.terracotta, 'glass');
        drawGlossySphere(ctx, px + 34, py + 16, 15, POK_PALETTE.ochre, 'wood');
        break;
      }
      case 'busyboard': {
        drawWoodPanel(ctx, px - 68, py - 34, 136, 74, 12, { fill: POK_PALETTE.woodMid, shadowOffset: 2, depth: 4, borderWidth: 2.2, screws: true });
        ctx.save();
        ctx.translate(px - 28, py + 4);
        ctx.rotate(time * 0.9);
        ctx.fillStyle = POK_PALETTE.ochreDark;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.0;
        for (let i = 0; i < 8; i++) {
          ctx.rotate(Math.PI / 4);
          ctx.fillRect(-4.5, -26, 9, 12);
          ctx.strokeRect(-4.5, -26, 9, 12);
        }
        ctx.fillStyle = POK_PALETTE.ochre;
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = POK_PALETTE.woodLight;
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        drawGlossySphere(ctx, px + 30, py - 10, 14, Math.sin(time * 1.4) > 0 ? POK_PALETTE.ochre : '#D6CFC4', 'glass');
        drawWoodPanel(ctx, px + 14, py + 10, 32, 18, 9, { fill: POK_PALETTE.terracotta, shadowOffset: 0, depth: 2, borderWidth: 2 });
        drawGlossySphere(ctx, px + (Math.sin(time * 1.4) > 0 ? 36 : 24), py + 19, 6.5, POK_PALETTE.cream, 'rubber');
        break;
      }
      case 'blobs': {
        const palette = [POK_PALETTE.terracotta, POK_PALETTE.ochre, POK_PALETTE.sage, POK_PALETTE.slateBlue];
        palette.forEach((col, i) => {
          const bx = px - 52 + i * 35;
          const hop = Math.abs(Math.sin(time * 3 + i * 0.9)) * 10;
          const r = 18 - i * 1.1;
          drawContactShadow(ctx, bx, py + 31, r * 0.85, 4.5, 0.16);
          drawGlossySphere(ctx, bx, py + 12 - hop, r, col, 'rubber');
          // Tiny cozy musical beret hat
          ctx.fillStyle = POK_PALETTE.walnutDeep;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(bx - 1, py + 12 - hop - r * 0.92, r * 0.52, 4.5, -0.15, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = INK;
          ctx.beginPath();
          ctx.arc(bx - 4.5, py + 9 - hop, 2.3, 0, Math.PI * 2);
          ctx.arc(bx + 4.5, py + 9 - hop, 2.3, 0, Math.PI * 2);
          ctx.fill();
        });
        // Floating tiny music note
        const ny = py - 24 - ((time * 16) % 14);
        drawCrispText(ctx, '♪', px + 36, ny, { size: 17, weight: 800, color: POK_PALETTE.lavenderDark });
        break;
      }
      case 'tangram': {
        // Mini maple inlay board with colorful wooden tangram sailboat & floating diamond tile
        drawWoodPanel(ctx, px - 68, py - 34, 136, 72, 11, {
          fill: POK_PALETTE.woodLight,
          shadowOffset: 2,
          depth: 3,
          borderWidth: 2.2,
        });
        // Hull (trapezoid)
        ctx.fillStyle = POK_PALETTE.terracotta;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px - 44, py + 12);
        ctx.lineTo(px + 20, py + 12);
        ctx.lineTo(px + 10, py + 28);
        ctx.lineTo(px - 34, py + 28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Main sail (triangle)
        ctx.fillStyle = POK_PALETTE.ochre;
        ctx.beginPath();
        ctx.moveTo(px - 14, py - 24);
        ctx.lineTo(px + 14, py + 8);
        ctx.lineTo(px - 42, py + 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Front sail (triangle)
        ctx.fillStyle = POK_PALETTE.slateBlue;
        ctx.beginPath();
        ctx.moveTo(px + 4, py - 14);
        ctx.lineTo(px + 22, py + 8);
        ctx.lineTo(px - 6, py + 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Gently rotating wooden diamond tile on the right
        ctx.save();
        ctx.translate(px + 42, py - 8);
        ctx.rotate(time * 0.65);
        ctx.fillStyle = POK_PALETTE.sage;
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(12, 0);
        ctx.lineTo(0, 14);
        ctx.lineTo(-12, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        break;
      }
      case 'blocks': {
        drawWoodBlockShape(ctx, 'arch', px - 26, py + 12, 54, 42, POK_PALETTE.sage);
        drawWoodBlockShape(ctx, 'rect', px + 26, py + 14, 42, 38, POK_PALETTE.terracotta);
        drawWoodBlockShape(ctx, 'triangle', px + 26, py - 14, 44, 34, POK_PALETTE.ochre);
        drawCrispText(ctx, 'A', px + 26, py + 15, { size: 17, weight: 800, color: '#FFFDF7' });
        drawGlossySphere(ctx, px - 26, py + 24, 9, POK_PALETTE.rose, 'glass');
        break;
      }
    }
    ctx.restore();

    // Wooden nameplate mounted neatly on shelf front lip
    drawWoodPanel(ctx, px - 86, toy.y + toy.h - 32, 172, 30, 12, {
      fill: toy.accent,
      shadowOffset: 2,
      depth: 3,
      borderWidth: 2.3,
    });
    drawCrispText(ctx, toy.label, px, toy.y + toy.h - 16, {
      size: 16,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#FFFDF7',
    });

    ctx.restore();
  }

  private drawFamilyModal(ctx: CanvasRenderingContext2D, time: number): void {
    const b = getVisibleWorldBounds();
    ctx.save();
    ctx.fillStyle = 'rgba(45, 36, 30, 0.45)';
    ctx.fillRect(b.left, b.top, b.width, b.height);
    ctx.restore();

    drawWoodPanel(ctx, 316, 146, 648, 428, 28, {
      fill: POK_PALETTE.paper,
      shadowOffset: 8,
      depth: 6,
      borderWidth: 3.4,
      screws: true,
    });

    drawWoodPanel(ctx, 926, 140, 54, 52, 26, {
      fill: POK_PALETTE.feltRose,
      shadowOffset: 3,
      depth: 3,
      borderWidth: 2.6,
    });
    drawCrispText(ctx, '✕', 953, 167, { size: 22, weight: 800, color: INK });

    const card = BONDING_CARDS[this.familyCardIndex];
    drawMontessoriCharacter(ctx, 'bibo', 640, 250, 96, { time, happy: true });
    drawCrispText(ctx, card.title, 640, 326, {
      size: 28,
      weight: 800,
      font: FONT_DISPLAY,
      color: POK_PALETTE.terracotta,
    });

    const prompt = store.formatPrompt(card.prompt);
    this.drawWrappedText(ctx, prompt, 640, 386, 540, 28, 21);

    drawRoundedCard(ctx, 352, 492, 196, 58, 18, POK_PALETTE.feltYellow, INK, 4);
    drawCrispText(ctx, 'Thẻ khác', 450, 521, { size: 20, weight: 800, font: FONT_DISPLAY, color: INK });

    drawRoundedCard(ctx, 578, 492, 338, 58, 18, POK_PALETTE.sage, INK, 4);
    drawCrispText(ctx, 'Đã làm cùng Ba Má ♥', 747, 521, {
      size: 20,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#FFFDF7',
    });
  }

  private drawWrappedText(
    ctx: CanvasRenderingContext2D,
    text: string,
    cx: number,
    startY: number,
    maxW: number,
    lineH: number,
    size: number
  ): void {
    ctx.save();
    ctx.font = `700 ${size}px ${FONT_BODY}`;
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const words = text.split(' ');
    const lines: string[] = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    lines.slice(0, 3).forEach((ln, i) => {
      ctx.fillText(ln, cx, startY + i * lineH);
    });
    ctx.restore();
  }
}

export { LOGICAL_H };
