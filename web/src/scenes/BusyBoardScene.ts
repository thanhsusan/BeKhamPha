import { GameApp, PointerEventData, Scene, SceneId, getVisibleWorldBounds } from '../engine/appShell';
import { narration } from '../audio/narration';
import { soundEngine } from '../audio/soundEngine';
import { store } from '../state/store';
import { FONT_DISPLAY, INK, drawCrispText, roundRectPath } from '../graphics/uiKit';
import {
  POK_PALETTE,
  drawBrassScrew,
  drawFeltPatch,
  drawMontessoriCharacter,
  drawVocabIllustration,
  drawWoodPanel,
  fillLinenBackdrop,
} from '../graphics/pokArt';
import {
  BusyBoardState,
  createBusyBoardState,
  getAbacusTotal,
  getBlendedBulbColor,
  getCurrentSurprise,
  getDoorFriend,
  rotateBusyGears,
  setAbacusRow,
  setDialStep,
  setZipperProgress,
  stepBusyBoard,
  toggleBusySwitch,
  toggleDoorLatch,
  toggleSecretDoor,
} from '../toys/busyBoardLogic';

const XYLOPHONE_COLORS = [
  POK_PALETTE.terracotta,
  POK_PALETTE.ochre,
  POK_PALETTE.sage,
  POK_PALETTE.slateBlue,
  POK_PALETTE.lavender,
];

export class BusyBoardScene implements Scene {
  id: SceneId = 'busyboard';
  title = 'Bảng Bận Rộn Tinh Nghịch';

  private app!: GameApp;
  private state: BusyBoardState = createBusyBoardState();
  private activeDrag: 'crank' | 'zipper' | 'dial' | 'slider' | 'xylo' | 'abacus1' | 'abacus2' | null = null;
  private lastDragAngle = 0;

  enter(app: GameApp): void {
    this.app = app;
    store.recordDiscovery('dino', 1);
    if (!app.hasSeenScene('busyboard')) {
      app.markSceneSeen('busyboard');
      narration.speak(
        'Bảng bận rộn nè! Con bật công tắc, quay bánh răng, kéo khóa khám phá nha!',
        { clipId: 'pok_toy_busy', priority: 'intro' }
      );
    }
  }

  exit(): void {
    this.activeDrag = null;
  }

  getRepeatInstruction(): string {
    return 'Bảng bận rộn nè! Con bật công tắc, quay bánh răng, kéo khóa khám phá nha!';
  }

  getRepeatClipId(): string {
    return 'pok_toy_busy';
  }

  update(dt: number): void {
    stepBusyBoard(this.state, dt);
  }

  onPointerDown(ev: PointerEventData): void {
    // 1. 3 Toggle Switches (top-left panel)
    for (let i = 0; i < 3; i++) {
      const sx = 188 + i * 74;
      if (ev.x >= sx - 28 && ev.x <= sx + 28 && ev.y >= 242 && ev.y <= 326) {
        const on = toggleBusySwitch(this.state, i as 0 | 1 | 2);
        soundEngine.playToggleClick(on);
        narration.triggerHaptic(10);
        return;
      }
    }

    // 2. 3 Linked Gears + Crank (center-top)
    if (Math.hypot(ev.x - 538, ev.y - 228) <= 78 || Math.hypot(ev.x - 636, ev.y - 262) <= 58) {
      this.activeDrag = 'crank';
      this.lastDragAngle = Math.atan2(ev.y - 228, ev.x - 538);
      return;
    }

    // 3. Abacus beads (top-right panel)
    if (ev.x >= 780 && ev.x <= 1126 && ev.y >= 170 && ev.y <= 236) {
      this.activeDrag = 'abacus1';
      this.updateAbacusFromX(1, ev.x);
      return;
    }
    if (ev.x >= 780 && ev.x <= 1126 && ev.y >= 246 && ev.y <= 312) {
      this.activeDrag = 'abacus2';
      this.updateAbacusFromX(2, ev.x);
      return;
    }

    // 4. Felt Zipper Pocket (bottom-left)
    if (ev.x >= 136 && ev.x <= 346 && ev.y >= 384 && ev.y <= 606) {
      if (this.state.zipperProgress > 0.65 && Math.hypot(ev.x - 241, ev.y - 510) <= 50) {
        soundEngine.playGiggle();
        this.app.particles.emitRipple(241, 510, '#F2C14E');
        return;
      }
      this.activeDrag = 'zipper';
      this.updateZipperFromY(ev.y);
      return;
    }

    // 5. Brass Latch & Secret Door (bottom-center-left)
    if (ev.x >= 382 && ev.x <= 574 && ev.y >= 364 && ev.y <= 414) {
      const open = toggleDoorLatch(this.state);
      soundEngine.playToggleClick(open);
      return;
    }
    if (ev.x >= 386 && ev.x <= 568 && ev.y >= 418 && ev.y <= 596) {
      const ok = toggleSecretDoor(this.state);
      if (ok) {
        soundEngine.playWoodClack(0.75, this.state.doorTargetOpen ? 1.25 : 0.9);
        if (this.state.doorTargetOpen) {
          this.app.particles.emitRipple(477, 506, '#81B29A');
        }
      } else {
        // Gentle reminder wobble sound: slide the latch first
        soundEngine.playGentleTryAgain();
      }
      return;
    }

    // 6. Brass Desk Bell center inside 12-step Safe Dial
    if (Math.hypot(ev.x - 696, ev.y - 492) <= 34) {
      this.state.bellRing = 1;
      soundEngine.playBellChime(4, 0.28);
      this.app.particles.emitRipple(696, 492, '#F2C14E');
      return;
    }
    if (Math.hypot(ev.x - 696, ev.y - 492) <= 84) {
      this.activeDrag = 'dial';
      this.updateDialFromPos(ev.x, ev.y);
      return;
    }

    // 7. Rocket Zig-Zag Slider Track (right-middle)
    if (ev.x >= 826 && ev.x <= 1138 && ev.y >= 352 && ev.y <= 446) {
      this.activeDrag = 'slider';
      this.updateSliderFromX(ev.x);
      return;
    }

    // 8. 5-bar Wooden Xylophone (bottom-right)
    if (ev.x >= 824 && ev.x <= 1134 && ev.y >= 468 && ev.y <= 604) {
      this.activeDrag = 'xylo';
      this.playXyloAt(ev.x);
    }
  }

  onPointerMove(ev: PointerEventData): void {
    if (!this.activeDrag) return;
    switch (this.activeDrag) {
      case 'crank': {
        const angle = Math.atan2(ev.y - 228, ev.x - 538);
        let delta = angle - this.lastDragAngle;
        if (delta > Math.PI) delta -= Math.PI * 2;
        if (delta < -Math.PI) delta += Math.PI * 2;
        this.lastDragAngle = angle;
        const chirped = rotateBusyGears(this.state, delta);
        if (Math.abs(delta) > 0.04) soundEngine.playDialDetent(Math.round(this.state.crankAngle * 4));
        if (chirped) {
          soundEngine.playBellChime(6, 0.22);
          this.app.particles.emitRipple(692, 174, '#F2C14E');
        }
        break;
      }
      case 'zipper':
        this.updateZipperFromY(ev.y);
        break;
      case 'dial':
        this.updateDialFromPos(ev.x, ev.y);
        break;
      case 'slider':
        this.updateSliderFromX(ev.x);
        break;
      case 'abacus1':
        this.updateAbacusFromX(1, ev.x);
        break;
      case 'abacus2':
        this.updateAbacusFromX(2, ev.x);
        break;
      case 'xylo':
        this.playXyloAt(ev.x);
        break;
    }
  }

  onPointerUp(): void {
    this.activeDrag = null;
    this.state.lastXylophoneBar = -1;
  }

  private updateZipperFromY(y: number): void {
    const prog = (y - 406) / 172;
    const res = setZipperProgress(this.state, prog);
    if (res.changedTooth) {
      soundEngine.playZipperTick(this.state.zipperProgress);
    }
  }

  private updateDialFromPos(x: number, y: number): void {
    const a = Math.atan2(y - 492, x - 696);
    const step = Math.round(((a + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2 / 12));
    if (setDialStep(this.state, step)) {
      soundEngine.playDialDetent(this.state.dialStep);
    }
  }

  private updateSliderFromX(x: number): void {
    const prev = this.state.sliderProgress;
    this.state.sliderProgress = Math.max(0, Math.min(1, (x - 848) / 266));
    if (Math.abs(this.state.sliderProgress - prev) > 0.06) {
      soundEngine.playWoodRoll(1.0);
    }
  }

  private updateAbacusFromX(row: 1 | 2, x: number): void {
    const prevTotal = getAbacusTotal(this.state);
    const frac = 1 - Math.max(0, Math.min(1, (x - 806) / 280));
    const nextTotal = setAbacusRow(this.state, row, Math.round(frac * 5));
    if (nextTotal !== prevTotal) {
      soundEngine.playWoodClack(0.65, 1.0 + nextTotal * 0.05);
      narration.speak(String(nextTotal), {
        clipId: `num_${nextTotal}`,
        interrupt: true,
        priority: 'essential',
      });
    }
  }

  private playXyloAt(x: number): void {
    const idx = Math.max(0, Math.min(4, Math.floor((x - 828) / 60)));
    if (idx === this.state.lastXylophoneBar) return;
    this.state.lastXylophoneBar = idx;
    soundEngine.playMarimba(idx, 0.28);
    this.app.particles.emitRipple(858 + idx * 60, 536, XYLOPHONE_COLORS[idx]);
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    const b = getVisibleWorldBounds();
    fillLinenBackdrop(ctx, b, 'morning');

    // Main heavy Montessori activity board
    drawWoodPanel(ctx, 102, 102, 1076, 536, 28, {
      fill: POK_PALETTE.woodMid,
      shadowOffset: 8,
      borderWidth: 3.6,
      screws: true,
    });

    this.drawSwitchesPanel(ctx);
    this.drawGearsPanel(ctx, time);
    this.drawAbacusPanel(ctx);
    this.drawZipperPocket(ctx, time);
    this.drawSecretDoor(ctx, time);
    this.drawSafeDial(ctx);
    this.drawRocketSlider(ctx, time);
    this.drawXylophone(ctx);
  }

  private drawSwitchesPanel(ctx: CanvasRenderingContext2D): void {
    drawFeltPatch(ctx, 134, 132, 256, 210, 18, POK_PALETTE.paper);
    const bulb = getBlendedBulbColor(this.state.switches);

    // Blended warm glass dome bulb
    ctx.save();
    if (bulb.lit) {
      ctx.fillStyle = bulb.hex;
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.arc(262, 186, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = bulb.hex;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(262, 186, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawCrispText(ctx, bulb.label, 262, 232, { size: 13, weight: 800, color: POK_PALETTE.inkSoft });
    ctx.restore();

    const cols = [POK_PALETTE.terracotta, POK_PALETTE.ochre, POK_PALETTE.slateBlue];
    for (let i = 0; i < 3; i++) {
      const sx = 188 + i * 74;
      const on = this.state.switches[i];
      ctx.save();
      ctx.fillStyle = on ? cols[i] : '#DDD5C7';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      roundRectPath(ctx, sx - 20, 254, 40, 68, 20);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = POK_PALETTE.cream;
      ctx.beginPath();
      ctx.arc(sx, on ? 274 : 302, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawGearsPanel(ctx: CanvasRenderingContext2D, _time: number): void {
    drawFeltPatch(ctx, 412, 132, 336, 210, 18, POK_PALETTE.paper);

    // Pop-up wooden bird
    const birdY = 182 - this.state.birdPop * 42;
    if (this.state.birdPop > 0.05) {
      ctx.save();
      ctx.translate(692, birdY);
      ctx.fillStyle = POK_PALETTE.ochre;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = POK_PALETTE.terracotta;
      ctx.beginPath();
      ctx.moveTo(16, -4);
      ctx.lineTo(28, 2);
      ctx.lineTo(16, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(6, -5, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    this.drawGearWheel(ctx, 538, 228, 56, 8, this.state.gearAngles[0], POK_PALETTE.sage, true);
    this.drawGearWheel(ctx, 636, 260, 42, 7, this.state.gearAngles[1], POK_PALETTE.ochre, false);
    this.drawGearWheel(ctx, 462, 290, 34, 6, this.state.gearAngles[2], POK_PALETTE.slateBlue, false);
    drawCrispText(ctx, 'Quay bánh răng', 650, 324, { size: 13, weight: 800, color: POK_PALETTE.inkSoft });
  }

  private drawGearWheel(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    teeth: number,
    angle: number,
    color: string,
    hasHandle: boolean
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    for (let i = 0; i < teeth; i++) {
      ctx.save();
      ctx.rotate((Math.PI * 2 * i) / teeth);
      roundRectPath(ctx, -8, -r - 12, 16, 22, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawBrassScrew(ctx, 0, 0, 7);
    if (hasHandle) {
      ctx.fillStyle = POK_PALETTE.terracotta;
      ctx.beginPath();
      ctx.arc(r * 0.56, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawAbacusPanel(ctx: CanvasRenderingContext2D): void {
    drawFeltPatch(ctx, 770, 132, 376, 210, 18, POK_PALETTE.paper);
    const total = getAbacusTotal(this.state);
    drawCrispText(ctx, `Bàn tính: ${total}`, 958, 158, {
      size: 18,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });

    const rows: Array<{ y: number; rightCount: number; color: string }> = [
      { y: 214, rightCount: this.state.abacusRow1Right, color: POK_PALETTE.terracotta },
      { y: 282, rightCount: this.state.abacusRow2Right, color: POK_PALETTE.slateBlue },
    ];
    for (const row of rows) {
      ctx.strokeStyle = POK_PALETTE.brassDark;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(800, row.y);
      ctx.lineTo(1116, row.y);
      ctx.stroke();
      for (let i = 0; i < 5; i++) {
        const isRight = i >= 5 - row.rightCount;
        const bx = isRight ? 968 + (i - (5 - row.rightCount)) * 34 : 822 + i * 34;
        ctx.fillStyle = row.color;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(bx, row.y, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  private drawZipperPocket(ctx: CanvasRenderingContext2D, time: number): void {
    drawFeltPatch(ctx, 134, 366, 218, 244, 18, POK_PALETTE.feltBlue, 'rgba(60,49,43,0.32)');
    const open = this.state.zipperProgress;
    const gapW = open * 92;

    // Hidden pocket interior with surprise wooden toy
    ctx.fillStyle = '#3B4856';
    roundRectPath(ctx, 243 - gapW * 0.5 - 6, 408, gapW + 12, 174, 12);
    ctx.fill();
    if (open > 0.25) {
      const surprise = getCurrentSurprise(this.state);
      ctx.save();
      ctx.globalAlpha = Math.min(1, (open - 0.2) * 1.6);
      drawVocabIllustration(ctx, surprise === 'duck' ? 'chicken' : surprise === 'bear' ? 'teddy' : surprise, 243, 502, 74, time);
      ctx.restore();
    }

    // Zipper metal teeth
    const toothCount = 12;
    for (let i = 0; i < toothCount; i++) {
      const ty = 412 + i * 14;
      const spread = ty < 408 + open * 168 ? open * 42 * (1 - i / (toothCount + 2)) : 0;
      ctx.fillStyle = POK_PALETTE.brass;
      ctx.fillRect(239 - spread, ty, 8, 6);
      ctx.fillRect(241 + spread, ty + 3, 8, 6);
    }

    // Zipper pull handle
    const py = 408 + open * 166;
    drawWoodPanel(ctx, 225, py - 10, 36, 26, 8, {
      fill: POK_PALETTE.ochre,
      shadowOffset: 2,
      borderWidth: 2.4,
    });
  }

  private drawSecretDoor(ctx: CanvasRenderingContext2D, time: number): void {
    // Dark recessed doorway behind door
    drawWoodPanel(ctx, 378, 366, 200, 244, 18, { fill: POK_PALETTE.walnutDeep, shadowOffset: 0, borderWidth: 3 });

    // Friend waving inside when door swings open
    if (this.state.doorOpen > 0.08) {
      drawMontessoriCharacter(ctx, getDoorFriend(this.state), 478, 514, 108, {
        time,
        happy: true,
      });
    }

    // Sliding wooden door leaf shrinks horizontally to simulate hinged swing (NO clip!)
    const closedFrac = Math.max(0.14, 1 - this.state.doorOpen * 0.86);
    const dw = 184 * closedFrac;
    drawWoodPanel(ctx, 386, 418, dw, 180, 12, {
      fill: POK_PALETTE.woodLight,
      shadowOffset: 3,
      borderWidth: 2.8,
      verticalGrain: true,
    });
    if (closedFrac > 0.4) {
      ctx.fillStyle = POK_PALETTE.brass;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(386 + dw - 24, 510, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Brass sliding latch above door
    drawWoodPanel(ctx, 386, 374, 184, 34, 10, { fill: POK_PALETTE.woodDark, shadowOffset: 1, borderWidth: 2.2 });
    const latchX = this.state.latchOpen ? 488 : 400;
    drawWoodPanel(ctx, latchX, 379, 70, 24, 8, {
      fill: this.state.latchOpen ? POK_PALETTE.sage : POK_PALETTE.brass,
      shadowOffset: 1,
      borderWidth: 2.2,
    });
  }

  private drawSafeDial(ctx: CanvasRenderingContext2D): void {
    drawFeltPatch(ctx, 600, 366, 192, 244, 18, POK_PALETTE.paper);
    const cx = 696;
    const cy = 492;
    const angle = (this.state.dialStep / 12) * Math.PI * 2;

    // 12 tick dots
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.fillStyle = i === this.state.dialStep ? POK_PALETTE.terracotta : '#B5A89A';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 76, cy + Math.sin(a) * 76, i === this.state.dialStep ? 6 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = POK_PALETTE.woodDark;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = POK_PALETTE.terracotta;
    ctx.beginPath();
    ctx.arc(0, -44, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Center brass desk bell
    const bellSc = 1 + this.state.bellRing * 0.14;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(bellSc, bellSc);
    ctx.fillStyle = POK_PALETTE.ochre;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawCrispText(ctx, 'Chuông & Núm xoay', cx, 586, { size: 12, weight: 800, color: POK_PALETTE.inkSoft });
  }

  private drawRocketSlider(ctx: CanvasRenderingContext2D, _time: number): void {
    drawFeltPatch(ctx, 814, 366, 332, 86, 16, POK_PALETTE.feltYellow);
    ctx.save();
    ctx.strokeStyle = POK_PALETTE.walnutDeep;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(848, 412);
    ctx.lineTo(920, 392);
    ctx.lineTo(1000, 424);
    ctx.lineTo(1114, 396);
    ctx.stroke();

    const p = this.state.sliderProgress;
    let rx = 848 + p * 266;
    let ry = 412;
    if (p < 0.27) {
      const k = p / 0.27;
      ry = 412 + (392 - 412) * k;
    } else if (p < 0.57) {
      const k = (p - 0.27) / 0.3;
      ry = 392 + (424 - 392) * k;
    } else {
      const k = (p - 0.57) / 0.43;
      ry = 424 + (396 - 424) * k;
    }
    drawVocabIllustration(ctx, 'rocket', rx, ry - 4, 42);
    ctx.restore();
  }

  private drawXylophone(ctx: CanvasRenderingContext2D): void {
    drawFeltPatch(ctx, 814, 466, 332, 144, 16, POK_PALETTE.paper);
    for (let i = 0; i < 5; i++) {
      const bx = 834 + i * 60;
      const bh = 112 - i * 10;
      const by = 482 + i * 5;
      const active = this.state.lastXylophoneBar === i;
      drawWoodPanel(ctx, bx, by + (active ? 3 : 0), 50, bh, 10, {
        fill: XYLOPHONE_COLORS[i],
        shadowOffset: active ? 1 : 4,
        borderWidth: 2.6,
        verticalGrain: true,
      });
      drawBrassScrew(ctx, bx + 25, by + 16, 4.5);
      drawBrassScrew(ctx, bx + 25, by + bh - 16, 4.5);
    }
  }
}
