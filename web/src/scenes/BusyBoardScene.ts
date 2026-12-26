import { GameApp, PointerEventData, Scene, SceneId, getVisibleWorldBounds } from '../engine/appShell';
import { narration } from '../audio/narration';
import { soundEngine } from '../audio/soundEngine';
import { store } from '../state/store';
import { FONT_DISPLAY, INK, drawCrispText, roundRectPath } from '../graphics/uiKit';
import {
  POK_PALETTE,
  drawBrassScrew,
  drawFeltPatch,
  drawGlossySphere,
  drawMontessoriCharacter,
  drawVocabIllustration,
  drawWoodPanel,
  fillLinenBackdrop,
} from '../graphics/pokArt';
import { StaticLayerCache, sharedSpriteCache } from '../graphics/spriteCache';
import {
  BusyBoardState,
  createBusyBoardState,
  dragAbacusBead,
  getAbacusTotal,
  getBlendedBulbColor,
  getCurrentSurprise,
  getDoorFriend,
  rotateBusyGears,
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

const ABACUS_RAIL_LEFT = 804;
const ABACUS_RAIL_RIGHT = 1112;
const ABACUS_RAIL_W = ABACUS_RAIL_RIGHT - ABACUS_RAIL_LEFT;

export class BusyBoardScene implements Scene {
  id: SceneId = 'busyboard';
  title = 'Bảng Bận Rộn Tinh Nghịch';

  private app!: GameApp;
  private state: BusyBoardState = createBusyBoardState();
  private activeDrag:
    | { kind: 'crank' | 'zipper' | 'dial' | 'slider' | 'xylo' | 'latch' }
    | { kind: 'abacus'; row: 1 | 2; beadIndex: number }
    | null = null;
  private lastDragAngle = 0;
  private lastXyloPlayed = -1;
  private backdropCache = new StaticLayerCache();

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
    this.backdropCache.clear();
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
      if (ev.x >= sx - 28 && ev.x <= sx + 28 && ev.y >= 242 && ev.y <= 328) {
        const on = toggleBusySwitch(this.state, i as 0 | 1 | 2);
        soundEngine.playToggleClick(on);
        narration.triggerHaptic(10);
        return;
      }
    }

    // 2. 3 Properly Meshing Gears + Crank
    if (
      Math.hypot(ev.x - 542, ev.y - 224) <= 72 ||
      Math.hypot(ev.x - 636, ev.y - 254) <= 52 ||
      Math.hypot(ev.x - 458, ev.y - 272) <= 46
    ) {
      this.activeDrag = { kind: 'crank' };
      this.lastDragAngle = Math.atan2(ev.y - 224, ev.x - 542);
      this.state.crankVel = 0;
      return;
    }

    // 3. Physical push-along Abacus beads (left -> right matches finger!)
    for (const row of [1, 2] as const) {
      const ry = row === 1 ? 214 : 282;
      if (ev.x >= ABACUS_RAIL_LEFT - 24 && ev.x <= ABACUS_RAIL_RIGHT + 24 && Math.abs(ev.y - ry) <= 32) {
        const arr = this.state.abacusBeadX[row === 1 ? 0 : 1];
        const normX = (ev.x - ABACUS_RAIL_LEFT) / ABACUS_RAIL_W;
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let i = 0; i < 5; i++) {
          const d = Math.abs(arr[i] - normX);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        }
        this.activeDrag = { kind: 'abacus', row, beadIndex: bestIdx };
        this.applyAbacusDrag(row, bestIdx, ev.x);
        return;
      }
    }

    // 4. Felt Zipper Pocket
    if (ev.x >= 134 && ev.x <= 352 && ev.y >= 366 && ev.y <= 610) {
      if (this.state.zipperProgress > 0.65 && Math.hypot(ev.x - 243, ev.y - 504) <= 48) {
        soundEngine.playGiggle();
        this.app.particles.emitNote(243, 466, POK_PALETTE.terracotta);
        return;
      }
      this.activeDrag = { kind: 'zipper' };
      this.updateZipperFromY(ev.y);
      return;
    }

    // 5. Brass Latch & Secret Door
    if (ev.x >= 382 && ev.x <= 574 && ev.y >= 364 && ev.y <= 414) {
      const open = toggleDoorLatch(this.state);
      soundEngine.playToggleClick(open);
      return;
    }
    if (ev.x >= 386 && ev.x <= 568 && ev.y >= 418 && ev.y <= 596) {
      const ok = toggleSecretDoor(this.state);
      if (ok) {
        soundEngine.playWoodClack(0.75, this.state.doorTargetOpen ? 1.25 : 0.9);
      } else {
        soundEngine.playGentleTryAgain();
      }
      return;
    }

    // 6. Brass Desk Bell center inside 12-step Safe Dial
    if (Math.hypot(ev.x - 696, ev.y - 492) <= 34) {
      this.state.bellRing = 1;
      soundEngine.playBellChime(4, 0.28);
      this.app.particles.emitChimeRing(696, 492, POK_PALETTE.ochre);
      this.app.particles.emitNote(696, 456, POK_PALETTE.ochreDark);
      return;
    }
    if (Math.hypot(ev.x - 696, ev.y - 492) <= 86) {
      this.activeDrag = { kind: 'dial' };
      this.updateDialFromPos(ev.x, ev.y);
      return;
    }

    // 7. Rocket Zig-Zag Slider Track
    if (ev.x >= 816 && ev.x <= 1144 && ev.y >= 360 && ev.y <= 452) {
      this.activeDrag = { kind: 'slider' };
      this.updateSliderFromX(ev.x);
      return;
    }

    // 8. 5-bar Wooden Xylophone
    if (ev.x >= 820 && ev.x <= 1140 && ev.y >= 468 && ev.y <= 608) {
      this.activeDrag = { kind: 'xylo' };
      this.playXyloAt(ev.x);
    }
  }

  onPointerMove(ev: PointerEventData): void {
    if (!this.activeDrag) return;
    if (this.activeDrag.kind === 'abacus') {
      this.applyAbacusDrag(this.activeDrag.row, this.activeDrag.beadIndex, ev.x);
      return;
    }
    switch (this.activeDrag.kind) {
      case 'crank': {
        const angle = Math.atan2(ev.y - 224, ev.x - 542);
        let delta = angle - this.lastDragAngle;
        if (delta > Math.PI) delta -= Math.PI * 2;
        if (delta < -Math.PI) delta += Math.PI * 2;
        this.lastDragAngle = angle;
        this.state.crankVel = Math.max(-10, Math.min(10, delta * 24));
        const chirped = rotateBusyGears(this.state, delta);
        if (Math.abs(delta) > 0.045) {
          soundEngine.playDialDetent(Math.round(this.state.crankAngle * 4));
        }
        if (chirped) {
          soundEngine.playBellChime(6, 0.22);
          this.app.particles.emitNote(692, 152, POK_PALETTE.ochreDark);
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
      case 'xylo':
        this.playXyloAt(ev.x);
        break;
    }
  }

  onPointerUp(): void {
    this.activeDrag = null;
    this.state.lastXylophoneBar = -1;
    this.lastXyloPlayed = -1;
  }

  private applyAbacusDrag(row: 1 | 2, beadIndex: number, x: number): void {
    const prevTotal = getAbacusTotal(this.state);
    const normX = (x - ABACUS_RAIL_LEFT) / ABACUS_RAIL_W;
    const nextTotal = dragAbacusBead(this.state, row, beadIndex, normX);
    if (nextTotal !== prevTotal) {
      soundEngine.playWoodClack(0.65, 1.0 + nextTotal * 0.05);
      narration.speak(String(nextTotal), {
        clipId: `num_${nextTotal}`,
        interrupt: true,
        priority: 'essential',
      });
    }
  }

  private updateZipperFromY(y: number): void {
    const prog = (y - 404) / 172;
    const res = setZipperProgress(this.state, prog);
    if (res.changedTooth) {
      soundEngine.playZipperTick(this.state.zipperProgress);
    }
  }

  private updateDialFromPos(x: number, y: number): void {
    const a = Math.atan2(y - 492, x - 696);
    const step = Math.round(((a + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2)) / ((Math.PI * 2) / 12));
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

  private playXyloAt(x: number): void {
    const idx = Math.max(0, Math.min(4, Math.floor((x - 828) / 60)));
    if (idx === this.lastXyloPlayed) return;
    this.lastXyloPlayed = idx;
    this.state.lastXylophoneBar = idx;
    this.state.malletTimer = 1;
    soundEngine.playMarimba(idx, 0.28);
    this.app.particles.emitNote(858 + idx * 60, 496, XYLOPHONE_COLORS[idx]);
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    const b = getVisibleWorldBounds();
    this.app.drawStaticLayer(ctx, this.backdropCache, 'base', (octx) => {
      fillLinenBackdrop(octx, b, 'morning');

      drawWoodPanel(octx, 102, 96, 1076, 544, 28, {
        fill: POK_PALETTE.woodMid,
        shadowOffset: 8,
        depth: 7,
        borderWidth: 3.4,
        screws: true,
      });

      // All 8 felt panel pads baked once (eliminates 8 per-frame dashed rounded rects!)
      drawFeltPatch(octx, 134, 130, 256, 214, 18, POK_PALETTE.paper);
      drawFeltPatch(octx, 412, 130, 336, 214, 18, POK_PALETTE.paper);
      drawCrispText(octx, 'Xoay tay quay gỗ', 648, 326, { size: 12, weight: 800, color: POK_PALETTE.inkSoft });

      drawFeltPatch(octx, 770, 130, 376, 214, 18, POK_PALETTE.paper);
      octx.save();
      octx.strokeStyle = 'rgba(130,98,66,0.22)';
      octx.lineWidth = 2;
      octx.setLineDash([4, 4]);
      octx.beginPath();
      octx.moveTo((ABACUS_RAIL_LEFT + ABACUS_RAIL_RIGHT) * 0.5, 186);
      octx.lineTo((ABACUS_RAIL_LEFT + ABACUS_RAIL_RIGHT) * 0.5, 314);
      octx.stroke();
      octx.restore();
      for (const ry of [214, 282]) {
        octx.strokeStyle = POK_PALETTE.brassDark;
        octx.lineWidth = 7;
        octx.lineCap = 'round';
        octx.beginPath();
        octx.moveTo(ABACUS_RAIL_LEFT - 8, ry);
        octx.lineTo(ABACUS_RAIL_RIGHT + 8, ry);
        octx.stroke();
      }
      drawCrispText(octx, 'Kéo hạt sang phải để đếm', 958, 326, {
        size: 12,
        weight: 800,
        color: POK_PALETTE.inkSoft,
      });

      drawFeltPatch(octx, 134, 366, 218, 244, 18, POK_PALETTE.feltBlue, 'rgba(60,49,43,0.32)');

      // Secret doorway alcove behind door
      drawWoodPanel(octx, 378, 366, 200, 244, 18, {
        fill: POK_PALETTE.walnutDeep,
        shadowOffset: 0,
        depth: 0,
        borderWidth: 3,
      });
      drawFeltPatch(octx, 394, 424, 168, 168, 10, '#F6ECD9', 'rgba(130,98,66,0.16)');
      drawWoodPanel(octx, 386, 374, 184, 34, 10, { fill: POK_PALETTE.woodDark, shadowOffset: 1, depth: 2, borderWidth: 2.2 });

      // Safe dial felt + base dots
      drawFeltPatch(octx, 600, 366, 192, 244, 18, POK_PALETTE.paper);
      octx.fillStyle = '#B5A89A';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
        octx.beginPath();
        octx.arc(696 + Math.cos(a) * 76, 492 + Math.sin(a) * 76, 3.5, 0, Math.PI * 2);
        octx.fill();
      }
      drawCrispText(octx, 'Chuông & Núm xoay', 696, 588, { size: 12, weight: 800, color: POK_PALETTE.inkSoft });

      // Rocket slider track groove
      drawFeltPatch(octx, 814, 366, 332, 86, 16, POK_PALETTE.feltYellow);
      octx.save();
      octx.strokeStyle = POK_PALETTE.walnutDeep;
      octx.lineWidth = 10;
      octx.lineCap = 'round';
      octx.beginPath();
      octx.moveTo(848, 412);
      octx.lineTo(920, 392);
      octx.lineTo(1000, 424);
      octx.lineTo(1114, 396);
      octx.stroke();
      octx.restore();

      // Xylophone felt base
      drawFeltPatch(octx, 814, 466, 332, 144, 16, POK_PALETTE.paper);
    });

    this.drawSwitchesPanel(ctx);
    this.drawGearsPanel(ctx);
    this.drawAbacusPanel(ctx);
    this.drawZipperPocket(ctx, time);
    this.drawSecretDoor(ctx, time);
    this.drawSafeDial(ctx);
    this.drawRocketSlider(ctx);
    this.drawXylophone(ctx);
  }

  private drawSwitchesPanel(ctx: CanvasRenderingContext2D): void {
    const bulb = getBlendedBulbColor(this.state.switches);

    // Warm glass dome lamp with soft radial bloom + filament
    ctx.save();
    if (bulb.lit) {
      const bloom = ctx.createRadialGradient(262, 186, 8, 262, 186, 62);
      bloom.addColorStop(0, bulb.hex);
      bloom.addColorStop(1, 'rgba(255,253,247,0)');
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = bloom;
      ctx.beginPath();
      ctx.arc(262, 186, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    drawGlossySphere(ctx, 262, 186, 32, bulb.hex, 'glass');
    drawWoodPanel(ctx, 244, 214, 36, 12, 4, { fill: POK_PALETTE.brassDark, shadowOffset: 0, depth: 0, borderWidth: 2 });
    drawCrispText(ctx, bulb.label, 262, 238, { size: 12, weight: 800, color: POK_PALETTE.inkSoft });
    ctx.restore();

    const cols = [POK_PALETTE.terracotta, POK_PALETTE.ochre, POK_PALETTE.slateBlue];
    for (let i = 0; i < 3; i++) {
      const sx = 188 + i * 74;
      const on = this.state.switches[i];
      drawWoodPanel(ctx, sx - 20, 254, 40, 68, 20, {
        fill: on ? cols[i] : '#DDD5C7',
        shadowOffset: 2,
        depth: 2,
        borderWidth: 2.4,
      });
      drawGlossySphere(ctx, sx, on ? 274 : 302, 14, POK_PALETTE.cream, 'rubber');
    }
  }

  private drawGearsPanel(ctx: CanvasRenderingContext2D): void {
    // Pop-up wooden cuckoo bird
    if (this.state.birdPop > 0.04) {
      const birdY = 188 - this.state.birdPop * 42;
      ctx.save();
      ctx.translate(692, birdY);
      drawGlossySphere(ctx, 0, 0, 17, POK_PALETTE.ochre, 'wood');
      ctx.fillStyle = POK_PALETTE.terracotta;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(15, -4);
      ctx.lineTo(27, 2);
      ctx.lineTo(15, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(6, -5, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Exact tangent pitch-circle positions:
    // dist(0,1) = hypot(94,30) ≈ 98.7 ≈ R0(52) + R1(39) + tooth half (~8)
    // dist(0,2) = hypot(-84,48) ≈ 96.7 ≈ R0(52) + R2(34.7) + tooth half (~10)
    this.drawGearWheel(ctx, 542, 224, 52, 12, this.state.gearAngles[0], POK_PALETTE.sage, true);
    this.drawGearWheel(ctx, 636, 254, 39, 9, this.state.gearAngles[1], POK_PALETTE.ochre, false);
    this.drawGearWheel(ctx, 458, 272, 34.7, 8, this.state.gearAngles[2], POK_PALETTE.slateBlue, false);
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
    const half = Math.ceil(r + 12);
    const size = half * 2;
    const key = `gear_${r.toFixed(1)}_${teeth}_${color}_${hasHandle ? 1 : 0}`;
    const sprite = sharedSpriteCache.getOrBake(key, size, size, 2, (octx) => {
      octx.save();
      octx.translate(half, half);
      octx.fillStyle = color;
      octx.strokeStyle = INK;
      octx.lineWidth = 2.2;
      const toothW = Math.max(8, (Math.PI * r) / (teeth * 1.45));
      for (let i = 0; i < teeth; i++) {
        octx.save();
        octx.rotate((Math.PI * 2 * i) / teeth);
        roundRectPath(octx, -toothW * 0.5, -r - 8, toothW, 14, 3);
        octx.fill();
        octx.stroke();
        octx.restore();
      }
      octx.beginPath();
      octx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
      octx.fill();
      octx.stroke();
      octx.fillStyle = 'rgba(255,253,247,0.22)';
      octx.beginPath();
      octx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
      octx.fill();
      drawBrassScrew(octx, 0, 0, 7);
      if (hasHandle) {
        drawGlossySphere(octx, r * 0.54, 0, 12, POK_PALETTE.terracotta, 'wood');
      }
      octx.restore();
    });
    if (sprite) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.drawImage(sprite, -half, -half, size, size);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    const toothW = Math.max(8, (Math.PI * r) / (teeth * 1.45));
    for (let i = 0; i < teeth; i++) {
      ctx.save();
      ctx.rotate((Math.PI * 2 * i) / teeth);
      roundRectPath(ctx, -toothW * 0.5, -r - 8, toothW, 14, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawBrassScrew(ctx, 0, 0, 7);
    if (hasHandle) {
      drawGlossySphere(ctx, r * 0.54, 0, 12, POK_PALETTE.terracotta, 'wood');
    }
    ctx.restore();
  }

  private drawAbacusPanel(ctx: CanvasRenderingContext2D): void {
    const total = getAbacusTotal(this.state);
    drawCrispText(ctx, `Bàn tính: ${total}`, 958, 158, {
      size: 19,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });

    const rows: Array<{ idx: 0 | 1; y: number; color: string }> = [
      { idx: 0, y: 214, color: POK_PALETTE.terracotta },
      { idx: 1, y: 282, color: POK_PALETTE.slateBlue },
    ];
    for (const row of rows) {
      for (let i = 0; i < 5; i++) {
        const bx = ABACUS_RAIL_LEFT + this.state.abacusBeadX[row.idx][i] * ABACUS_RAIL_W;
        drawGlossySphere(ctx, bx, row.y, 16, row.color, 'wood');
      }
    }
  }

  private drawZipperPocket(ctx: CanvasRenderingContext2D, time: number): void {
    const open = this.state.zipperProgress;
    const topY = 404;
    const botY = 578;

    // Draw interior lining ONLY when unzipped (ZERO gap when closed!)
    if (open > 0.04) {
      const gapW = open * 96;
      const openBottomY = topY + open * (botY - topY);
      ctx.save();
      ctx.fillStyle = '#384654';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(243 - gapW * 0.5, topY);
      ctx.lineTo(243 + gapW * 0.5, topY);
      ctx.quadraticCurveTo(243 + gapW * 0.14, openBottomY, 243, openBottomY);
      ctx.quadraticCurveTo(243 - gapW * 0.14, openBottomY, 243 - gapW * 0.5, topY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      if (open > 0.28) {
        const surprise = getCurrentSurprise(this.state);
        ctx.save();
        ctx.globalAlpha = Math.min(1, (open - 0.24) * 1.6);
        drawVocabIllustration(
          ctx,
          surprise === 'duck' ? 'chicken' : surprise === 'bear' ? 'teddy' : surprise,
          243,
          492,
          72,
          time
        );
        ctx.restore();
      }
    } else {
      // Closed seam line
      ctx.strokeStyle = 'rgba(60,49,43,0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(243, topY);
      ctx.lineTo(243, botY);
      ctx.stroke();
    }

    // Brass zipper teeth parting cleanly along the V curve
    const toothCount = 13;
    const pullY = topY + open * (botY - topY - 12);
    for (let i = 0; i < toothCount; i++) {
      const ty = topY + 6 + i * 13;
      const ratio = Math.max(0, (pullY - ty) / Math.max(1, pullY - topY));
      const spread = ty < pullY ? open * 46 * Math.pow(ratio, 0.85) : 0;
      ctx.fillStyle = POK_PALETTE.brass;
      ctx.fillRect(237 - spread, ty, 6, 6);
      ctx.fillRect(243 + spread, ty + 3, 6, 6);
    }

    // Pull tab
    drawWoodPanel(ctx, 226, pullY - 10, 34, 24, 8, {
      fill: POK_PALETTE.ochre,
      shadowOffset: 2,
      depth: 3,
      borderWidth: 2.3,
    });
  }

  private drawSecretDoor(ctx: CanvasRenderingContext2D, time: number): void {
    if (this.state.doorOpen > 0.08) {
      drawMontessoriCharacter(ctx, getDoorFriend(this.state), 478, 514, 104, {
        time,
        happy: true,
      });
    }

    // 2.5D hinged perspective door polygon swinging open toward the left
    const open = this.state.doorOpen;
    const hingeX = 386;
    const topY = 418;
    const botY = 598;
    const doorW = Math.max(26, 184 * (1 - open * 0.82));
    const skew = open * 24;

    ctx.save();
    ctx.fillStyle = POK_PALETTE.woodLight;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(hingeX, topY);
    ctx.lineTo(hingeX + doorW, topY - skew * 0.5);
    ctx.lineTo(hingeX + doorW, botY + skew * 0.5);
    ctx.lineTo(hingeX, botY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Brass doorknob
    if (open < 0.72) {
      drawGlossySphere(ctx, hingeX + doorW - 22, (topY + botY) * 0.5, 9, POK_PALETTE.brass, 'wood');
    }
    // Two brass hinges along left edge
    drawWoodPanel(ctx, hingeX - 4, topY + 24, 10, 26, 3, { fill: POK_PALETTE.brassDark, shadowOffset: 0, depth: 0, borderWidth: 1.8 });
    drawWoodPanel(ctx, hingeX - 4, botY - 50, 10, 26, 3, { fill: POK_PALETTE.brassDark, shadowOffset: 0, depth: 0, borderWidth: 1.8 });
    ctx.restore();

    // Brass sliding latch above door (shakes if locked when child taps door!)
    const shake = Math.sin(this.state.latchShake * Math.PI * 6) * this.state.latchShake * 8;
    const latchX = (this.state.latchOpen ? 488 : 400) + shake;
    drawWoodPanel(ctx, latchX, 379, 70, 24, 8, {
      fill: this.state.latchOpen ? POK_PALETTE.sage : POK_PALETTE.brass,
      shadowOffset: 1,
      depth: 2,
      borderWidth: 2.2,
    });
    drawCrispText(ctx, this.state.latchOpen ? 'Mở' : 'Chốt', latchX + 35, 391, {
      size: 12,
      weight: 800,
      color: this.state.latchOpen ? '#FFFDF7' : INK,
    });
  }

  private drawSafeDial(ctx: CanvasRenderingContext2D): void {
    const cx = 696;
    const cy = 492;
    const angle = (this.state.dialStep / 12) * Math.PI * 2;

    const activeA = (this.state.dialStep / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.fillStyle = POK_PALETTE.terracotta;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(activeA) * 76, cy + Math.sin(activeA) * 76, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    drawGlossySphere(ctx, 0, 0, 62, POK_PALETTE.woodDark, 'wood');
    drawGlossySphere(ctx, 0, -44, 9, POK_PALETTE.terracotta, 'wood');
    ctx.restore();

    const bellSc = 1 + this.state.bellRing * 0.14;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(bellSc, bellSc);
    drawGlossySphere(ctx, 0, 0, 30, POK_PALETTE.ochre, 'glass');
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawRocketSlider(ctx: CanvasRenderingContext2D): void {
    const p = this.state.sliderProgress;
    const rx = 848 + p * 266;
    let ry = 412;
    if (p < 0.27) ry = 412 + (392 - 412) * (p / 0.27);
    else if (p < 0.57) ry = 392 + (424 - 392) * ((p - 0.27) / 0.3);
    else ry = 424 + (396 - 424) * ((p - 0.57) / 0.43);
    drawVocabIllustration(ctx, 'rocket', rx, ry - 4, 42);
  }

  private drawXylophone(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < 5; i++) {
      const bx = 834 + i * 60;
      const bh = 112 - i * 10;
      const by = 482 + i * 5;
      const active = this.state.lastXylophoneBar === i;
      drawWoodPanel(ctx, bx, by + (active ? 3 : 0), 50, bh, 10, {
        fill: XYLOPHONE_COLORS[i],
        shadowOffset: active ? 1 : 4,
        depth: active ? 2 : 4,
        borderWidth: 2.5,
        verticalGrain: true,
      });
      drawBrassScrew(ctx, bx + 25, by + 16, 4.5);
      drawBrassScrew(ctx, bx + 25, by + bh - 16, 4.5);
    }
  }
}
