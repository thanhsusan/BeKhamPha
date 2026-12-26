import { GameApp, PointerEventData, Scene, SceneId, getVisibleWorldBounds } from '../engine/appShell';
import { narration } from '../audio/narration';
import { soundEngine } from '../audio/soundEngine';
import { store } from '../state/store';
import { FONT_DISPLAY, INK, drawCrispText, roundRectPath } from '../graphics/uiKit';
import {
  POK_PALETTE,
  drawContactShadow,
  drawDetailedFood,
  drawFeltPatch,
  drawGlossySphere,
  drawMontessoriCharacter,
  drawWoodPanel,
  fillLinenBackdrop,
} from '../graphics/pokArt';
import { StaticLayerCache } from '../graphics/spriteCache';
import {
  DINERS,
  INGREDIENTS,
  IngredientId,
  KitchenState,
  addIngredientToPot,
  chopBoardItem,
  computeSoupColor,
  createKitchenState,
  feedDiner,
  getIngredientSpec,
  placeOnBoard,
  scoopSoupToBowl,
  stepKitchenState,
  washBowlWithFaucet,
} from '../toys/cozyKitchenLogic';

export class CozyKitchenScene implements Scene {
  id: SceneId = 'kitchen';
  title = 'Căn Bếp Ấm Áp';

  private app!: GameApp;
  private state: KitchenState = createKitchenState();
  private dragItem:
    | { kind: 'ingredient'; id: IngredientId; x: number; y: number }
    | { kind: 'ladle'; x: number; y: number }
    | { kind: 'bowl'; x: number; y: number }
    | null = null;
  private steamTimer = 0;
  private knifeAnim = 0;
  private backdropCache = new StaticLayerCache();

  enter(app: GameApp): void {
    this.app = app;
    store.recordDiscovery('math', 1);
    if (!app.hasSeenScene('kitchen')) {
      app.markSceneSeen('kitchen');
      narration.speak(
        'Căn bếp ấm áp! Con thái rau củ, nấu súp thơm rồi đút cho bạn ăn nha!',
        { clipId: 'pok_toy_kitchen', priority: 'intro' }
      );
    }
  }

  exit(): void {
    this.dragItem = null;
    this.backdropCache.clear();
  }

  getRepeatInstruction(): string {
    return 'Căn bếp ấm áp! Con thái rau củ, nấu súp thơm rồi đút cho bạn ăn nha!';
  }

  getRepeatClipId(): string {
    return 'pok_toy_kitchen';
  }

  update(dt: number): void {
    stepKitchenState(this.state, dt);
    if (this.knifeAnim > 0) this.knifeAnim = Math.max(0, this.knifeAnim - dt * 5);

    if (this.state.simmerLevel > 0.35 && this.state.potItems.length > 0) {
      this.steamTimer += dt;
      if (this.steamTimer > 0.3) {
        this.steamTimer = 0;
        this.app.particles.emitSteam(608 + (Math.random() - 0.5) * 70, 412, 1);
      }
    }

    if (this.dragItem && (this.dragItem.kind === 'ingredient' || this.dragItem.kind === 'bowl')) {
      const dist = Math.hypot(this.dragItem.x - 1020, this.dragItem.y - 310);
      const targetOpen = dist < 175 ? Math.max(0.25, 1 - dist / 175) : 0;
      this.state.mouthOpen += (targetOpen - this.state.mouthOpen) * Math.min(1, dt * 10);
    } else {
      this.state.mouthOpen *= Math.exp(-8 * dt);
    }
  }

  onPointerDown(ev: PointerEventData): void {
    // 1. Top Ingredient Shelf (8 fresh foods)
    for (let i = 0; i < INGREDIENTS.length; i++) {
      const ix = 166 + i * 126;
      if (Math.hypot(ev.x - ix, ev.y - 168) <= 50) {
        const spec = INGREDIENTS[i];
        this.dragItem = { kind: 'ingredient', id: spec.id, x: ev.x, y: ev.y };
        soundEngine.playPop(1.1);
        narration.speak(spec.label, {
          clipId: spec.clipId,
          interrupt: true,
          priority: 'essential',
        });
        return;
      }
    }

    // 2. Cutting board -> wooden knife chop with colored juice droplets!
    if (this.state.boardItem && ev.x >= 134 && ev.x <= 426 && ev.y >= 398 && ev.y <= 562) {
      const spec = getIngredientSpec(this.state.boardItem);
      const res = chopBoardItem(this.state);
      if (res.chopped) {
        this.knifeAnim = 1;
        if (res.isEgg) soundEngine.playEggCrack();
        else soundEngine.playChopper();
        this.app.particles.emitJuice(280, 466, res.isEgg ? '#F7D06B' : spec.color, 6);
      } else if (res.finished) {
        this.dragItem = { kind: 'ingredient', id: this.state.boardItem, x: ev.x, y: ev.y };
        soundEngine.playPop(1.15);
      }
      return;
    }

    // 3. Stove burner knob toggle
    if (Math.hypot(ev.x - 608, ev.y - 568) <= 34) {
      this.state.burnerOn = !this.state.burnerOn;
      soundEngine.playToggleClick(this.state.burnerOn);
      if (this.state.burnerOn) soundEngine.playSizzle();
      return;
    }

    // 4. Soup pot -> stir & scoop ladle directly into bowl!
    if (Math.hypot(ev.x - 608, ev.y - 456) <= 108) {
      this.state.soupStirred = 1;
      soundEngine.playStirSplash();
      if (scoopSoupToBowl(this.state)) {
        this.app.particles.emitChimeRing(814, 502, this.state.bowlColor);
      }
      return;
    }

    // 5. Bowl -> drag to diner to feed OR to faucet to wash!
    if (Math.hypot(ev.x - 814, ev.y - 510) <= 64) {
      if (this.state.bowlFilled || this.state.bowlDirty) {
        this.dragItem = { kind: 'bowl', x: ev.x, y: ev.y };
        soundEngine.playPop(1.05);
      }
      return;
    }

    // 6. Sink faucet toggle
    if (Math.hypot(ev.x - 996, ev.y - 548) <= 64) {
      this.state.faucetOn = !this.state.faucetOn;
      if (this.state.faucetOn) {
        soundEngine.playSplash();
        this.app.particles.emitFoam(986, 548, 6);
        if (washBowlWithFaucet(this.state)) {
          soundEngine.playWashFoam();
        }
      } else {
        soundEngine.playToggleClick(false);
      }
      return;
    }

    // 7. Diner character tap -> cycle Bibo / Bear / Cat
    if (Math.hypot(ev.x - 1020, ev.y - 310) <= 108) {
      const idx = DINERS.indexOf(this.state.diner);
      this.state.diner = DINERS[(idx + 1) % DINERS.length];
      soundEngine.playGiggle();
    }
  }

  onPointerMove(ev: PointerEventData): void {
    if (this.dragItem) {
      this.dragItem.x = ev.x;
      this.dragItem.y = ev.y;
    }
  }

  onPointerUp(ev: PointerEventData): void {
    if (!this.dragItem) return;
    const item = this.dragItem;
    this.dragItem = null;

    if (item.kind === 'ingredient') {
      if (ev.x >= 134 && ev.x <= 426 && ev.y >= 398 && ev.y <= 562) {
        placeOnBoard(this.state, item.id);
        soundEngine.playWoodClack(0.65, 1.1);
        return;
      }
      if (Math.hypot(ev.x - 608, ev.y - 456) <= 118) {
        addIngredientToPot(this.state, item.id);
        soundEngine.playBubble();
        soundEngine.playSizzle();
        this.app.particles.emitSteam(608, 424, 3);
        return;
      }
      if (Math.hypot(ev.x - 1020, ev.y - 310) <= 128) {
        this.triggerFeed();
      }
    } else if (item.kind === 'bowl') {
      if (this.state.bowlFilled && Math.hypot(ev.x - 1020, ev.y - 310) <= 132) {
        this.triggerFeed();
      } else if (this.state.bowlDirty && Math.hypot(ev.x - 996, ev.y - 548) <= 92) {
        this.state.faucetOn = true;
        washBowlWithFaucet(this.state);
        soundEngine.playWashFoam();
        this.app.particles.emitFoam(986, 548, 8);
      }
    }
  }

  private triggerFeed(): void {
    const res = feedDiner(this.state);
    soundEngine.playCrunch();
    this.app.particles.burstHearts(1020, 250, 5);
    if (res.burped) {
      window.setTimeout(() => soundEngine.playBurp(), 420);
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    const b = getVisibleWorldBounds();
    const stateKey = this.state.boardItem ? 'chop' : 'empty';
    this.app.drawStaticLayer(ctx, this.backdropCache, stateKey, (octx) => {
      fillLinenBackdrop(octx, b, 'morning');

      // Warm ceramic tile backsplash (batched into 1 stroke!)
      octx.save();
      octx.strokeStyle = 'rgba(130,98,66,0.12)';
      octx.lineWidth = 2;
      octx.beginPath();
      for (let y = 232; y < 456; y += 36) {
        octx.moveTo(b.left, y);
        octx.lineTo(b.right, y);
        const rowOff = (Math.floor(y / 36) % 2) * 32;
        for (let x = Math.floor(b.left / 64) * 64 + rowOff; x < b.right; x += 64) {
          octx.moveTo(x, y);
          octx.lineTo(x, y + 36);
        }
      }
      octx.stroke();
      octx.restore();

      // Warm solid-oak kitchen counter
      drawWoodPanel(octx, b.left, 452, b.width, b.bottom - 452, 0, {
        fill: POK_PALETTE.woodMid,
        shadowOffset: 0,
        depth: 0,
        borderWidth: 3,
      });
      octx.fillStyle = POK_PALETTE.woodDark;
      octx.fillRect(b.left, 452, b.width, 10);

      // Top oak ingredient shelf
      drawWoodPanel(octx, 96, 112, 1088, 112, 20, {
        fill: POK_PALETTE.woodLight,
        shadowOffset: 5,
        depth: 5,
        borderWidth: 3,
      });
      INGREDIENTS.forEach((ing, i) => {
        const ix = 166 + i * 126;
        drawDetailedFood(octx, ing.id, ix, 160, 0.94, 0);
        drawCrispText(octx, ing.label, ix, 202, { size: 12, weight: 800, color: INK });
      });

      // Cutting board
      drawWoodPanel(octx, 134, 412, 292, 152, 22, {
        fill: POK_PALETTE.woodLight,
        shadowOffset: 5,
        depth: 6,
        borderWidth: 3,
      });
      drawCrispText(octx, this.state.boardItem ? 'Chạm để thái!' : 'Thớt gỗ', 280, 540, {
        size: 14,
        weight: 800,
        color: POK_PALETTE.inkSoft,
      });

      // Stove felt pad & pot hint
      drawFeltPatch(octx, 474, 496, 268, 108, 18, '#544B45');
      drawCrispText(octx, 'Chạm khuấy & múc súp', 608, 344, {
        size: 13,
        weight: 800,
        color: POK_PALETTE.inkSoft,
      });

      // Ceramic sink basin & brass faucet
      octx.save();
      drawWoodPanel(octx, 926, 514, 140, 82, 22, { fill: '#E8F0F4', shadowOffset: 3, depth: 4, borderWidth: 2.8 });
      octx.fillStyle = '#9BC2DA';
      octx.strokeStyle = INK;
      octx.lineWidth = 2;
      octx.beginPath();
      octx.ellipse(996, 558, 56, 22, 0, 0, Math.PI * 2);
      octx.fill();
      octx.stroke();
      octx.strokeStyle = POK_PALETTE.brassDark;
      octx.lineWidth = 10;
      octx.lineCap = 'round';
      octx.beginPath();
      octx.moveTo(1038, 520);
      octx.lineTo(1038, 476);
      octx.quadraticCurveTo(1038, 466, 996, 468);
      octx.lineTo(996, 482);
      octx.stroke();
      octx.fillStyle = POK_PALETTE.brass;
      octx.strokeStyle = INK;
      octx.lineWidth = 2;
      roundRectPath(octx, 1024, 462, 28, 8, 4);
      octx.fill();
      octx.stroke();
      roundRectPath(octx, 988, 480, 16, 7, 3);
      octx.fill();
      octx.stroke();
      octx.restore();
      drawCrispText(octx, 'Vòi nước rửa bát', 996, 616, { size: 12, weight: 800, color: INK });

      // Diner portrait card backdrop
      drawContactShadow(octx, 1020, 444, 114, 10, 0.16);
      drawFeltPatch(octx, 902, 232, 236, 206, 24, POK_PALETTE.paper);
    });

    if (this.state.boardItem) {
      drawDetailedFood(ctx, this.state.boardItem, 280, 470, 1.32, this.state.boardCuts);
      if (this.knifeAnim > 0.05) {
        ctx.save();
        ctx.translate(318, 438 + (1 - this.knifeAnim) * 28);
        ctx.rotate(-0.45 + this.knifeAnim * 0.35);
        drawWoodPanel(ctx, -38, -10, 56, 20, 4, { fill: '#D9E0E6', shadowOffset: 0, depth: 0, borderWidth: 2 });
        drawWoodPanel(ctx, 16, -6, 32, 12, 5, { fill: POK_PALETTE.walnut, shadowOffset: 0, depth: 0, borderWidth: 2 });
        ctx.restore();
      }
    }

    // Burner glow drawn BEFORE pot so pot sits directly over flame
    if (this.state.burnerOn) {
      ctx.fillStyle = 'rgba(224, 122, 95, 0.78)';
      ctx.beginPath();
      ctx.ellipse(608, 514, 72 + Math.sin(time * 12) * 5, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const soupColor = computeSoupColor(this.state.potItems);
    // Side handles
    drawWoodPanel(ctx, 492, 444, 34, 24, 10, { fill: POK_PALETTE.terracottaDark, shadowOffset: 0, depth: 0, borderWidth: 2.6 });
    drawWoodPanel(ctx, 690, 444, 34, 24, 10, { fill: POK_PALETTE.terracottaDark, shadowOffset: 0, depth: 0, borderWidth: 2.6 });
    drawWoodPanel(ctx, 512, 422, 192, 94, 24, { fill: POK_PALETTE.terracotta, shadowOffset: 3, depth: 4, borderWidth: 3 });

    ctx.save();
    ctx.fillStyle = soupColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(608, 434, 84, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Floating ingredients swirling gently inside pot!
    this.state.potItems.forEach((id, i) => {
      const a = time * (this.state.soupStirred > 0.1 ? 3.5 : 0.6) + (i * Math.PI * 2) / Math.max(1, this.state.potItems.length);
      const px = 608 + Math.cos(a) * 44;
      const py = 434 + Math.sin(a) * 10;
      ctx.fillStyle = getIngredientSpec(id).color;
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
    // Ladle
    ctx.strokeStyle = POK_PALETTE.walnutDeep;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(618 + Math.sin(this.state.soupStirred * Math.PI * 4) * 22, 436);
    ctx.lineTo(668, 358);
    ctx.stroke();
    ctx.restore();

    // Burner knob
    ctx.save();
    ctx.translate(608, 568);
    ctx.rotate(this.state.burnerOn ? 0.9 : 0);
    drawGlossySphere(ctx, 0, 0, 22, this.state.burnerOn ? POK_PALETTE.terracotta : POK_PALETTE.cream, 'wood');
    ctx.fillStyle = INK;
    ctx.fillRect(-3, -15, 6, 11);
    ctx.restore();

    // Wooden soup bowl
    this.drawBowl(ctx, 814, 510, 1);

    // Confined clean stream ending precisely at water surface (y=556)
    if (this.state.faucetOn) {
      ctx.save();
      ctx.strokeStyle = 'rgba(103, 152, 193, 0.85)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(996, 486);
      ctx.lineTo(996, 556);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,253,247,0.8)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(996, 556, 18 + Math.sin(time * 16) * 5, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    drawMontessoriCharacter(ctx, this.state.diner, 1020, 326, 146, {
      time,
      mouthOpen: this.state.mouthOpen,
      chewPhase: this.state.chewTimer > 0 ? time : 0,
      happy: this.state.happyTimer > 0,
    });
    drawCrispText(ctx, this.state.burpTimer > 0 ? 'Ợ! Ngon quá!' : 'Chạm đổi bạn ăn', 1020, 418, {
      size: 13,
      weight: 800,
      color: POK_PALETTE.terracotta,
    });

    if (this.dragItem) {
      if (this.dragItem.kind === 'ingredient') {
        drawDetailedFood(ctx, this.dragItem.id, this.dragItem.x, this.dragItem.y, 1.25, 0);
      } else if (this.dragItem.kind === 'bowl') {
        this.drawBowl(ctx, this.dragItem.x, this.dragItem.y, 0.92);
      }
    }
  }

  private drawBowl(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    drawContactShadow(ctx, 0, 50, 42, 8, 0.18);
    ctx.fillStyle = this.state.bowlDirty ? '#B8A89A' : POK_PALETTE.cream;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, 4, 48, 0, Math.PI, false);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = this.state.bowlFilled ? this.state.bowlColor : this.state.bowlDirty ? '#A39181' : '#EFE7DA';
    ctx.beginPath();
    ctx.ellipse(0, 4, 46, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
