import { GameApp, PointerEventData, Scene, SceneId, getVisibleWorldBounds } from '../engine/appShell';
import { narration } from '../audio/narration';
import { soundEngine } from '../audio/soundEngine';
import { store } from '../state/store';
import { FONT_DISPLAY, INK, drawCrispText, roundRectPath } from '../graphics/uiKit';
import {
  POK_PALETTE,
  drawFeltPatch,
  drawMontessoriCharacter,
  drawWoodPanel,
  fillLinenBackdrop,
} from '../graphics/pokArt';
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
    | { kind: 'spoon'; x: number; y: number }
    | { kind: 'bowl'; x: number; y: number }
    | null = null;
  private steamTimer = 0;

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
  }

  getRepeatInstruction(): string {
    return 'Căn bếp ấm áp! Con thái rau củ, nấu súp thơm rồi đút cho bạn ăn nha!';
  }

  getRepeatClipId(): string {
    return 'pok_toy_kitchen';
  }

  update(dt: number): void {
    stepKitchenState(this.state, dt);
    if (this.state.simmerLevel > 0.35 && this.state.potItems.length > 0) {
      this.steamTimer += dt;
      if (this.steamTimer > 0.32) {
        this.steamTimer = 0;
        this.app.particles.emitSmoke(608 + (Math.random() - 0.5) * 60, 412);
      }
    }

    // Diner opens mouth excitedly when dragged food or filled bowl approaches!
    if (this.dragItem && (this.dragItem.kind === 'ingredient' || this.dragItem.kind === 'bowl')) {
      const dist = Math.hypot(this.dragItem.x - 1020, this.dragItem.y - 310);
      const targetOpen = dist < 170 ? Math.max(0.25, 1 - dist / 170) : 0;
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

    // 2. Cutting board -> tap to chop current food item
    if (this.state.boardItem && ev.x >= 134 && ev.x <= 426 && ev.y >= 398 && ev.y <= 562) {
      const res = chopBoardItem(this.state);
      if (res.chopped) {
        if (res.isEgg) soundEngine.playEggCrack();
        else soundEngine.playChopper();
        this.app.particles.puffDust(280, 466, 3);
      } else if (res.finished) {
        // Pick up chopped food to drop into pot or feed diner
        this.dragItem = { kind: 'ingredient', id: this.state.boardItem, x: ev.x, y: ev.y };
        soundEngine.playPop(1.15);
      }
      return;
    }

    // 3. Stove burner knob toggle
    if (Math.hypot(ev.x - 608, ev.y - 566) <= 34) {
      this.state.burnerOn = !this.state.burnerOn;
      soundEngine.playToggleClick(this.state.burnerOn);
      if (this.state.burnerOn) soundEngine.playSizzle();
      return;
    }

    // 4. Soup pot -> tap to stir & scoop soup into bowl!
    if (Math.hypot(ev.x - 608, ev.y - 456) <= 106) {
      this.state.soupStirred = 1;
      soundEngine.playStirSplash();
      if (scoopSoupToBowl(this.state)) {
        this.app.particles.emitRipple(608, 434, this.state.bowlColor);
      }
      return;
    }

    // 5. Bowl -> drag to diner to feed or to faucet to wash!
    if (Math.hypot(ev.x - 814, ev.y - 510) <= 64) {
      if (this.state.bowlFilled) {
        this.dragItem = { kind: 'bowl', x: ev.x, y: ev.y };
        soundEngine.playPop(1.05);
      } else if (this.state.bowlDirty) {
        this.dragItem = { kind: 'bowl', x: ev.x, y: ev.y };
      }
      return;
    }

    // 6. Sink faucet toggle
    if (Math.hypot(ev.x - 994, ev.y - 548) <= 62) {
      this.state.faucetOn = !this.state.faucetOn;
      if (this.state.faucetOn) {
        soundEngine.playSplash();
        if (washBowlWithFaucet(this.state)) {
          soundEngine.playWashFoam();
          this.app.particles.emitRipple(994, 578, '#6D9DC5');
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
      this.app.particles.emitRipple(1020, 310, '#EBC2C4');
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
      // Dropped on cutting board
      if (ev.x >= 134 && ev.x <= 426 && ev.y >= 398 && ev.y <= 562) {
        placeOnBoard(this.state, item.id);
        soundEngine.playWoodClack(0.65, 1.1);
        return;
      }
      // Dropped into simmering soup pot
      if (Math.hypot(ev.x - 608, ev.y - 456) <= 118) {
        addIngredientToPot(this.state, item.id);
        soundEngine.playBubble();
        soundEngine.playSizzle();
        this.app.particles.emitRipple(608, 434, computeSoupColor(this.state.potItems));
        return;
      }
      // Dropped near diner mouth!
      if (Math.hypot(ev.x - 1020, ev.y - 310) <= 128) {
        this.triggerFeed();
      }
    } else if (item.kind === 'bowl') {
      if (this.state.bowlFilled && Math.hypot(ev.x - 1020, ev.y - 310) <= 132) {
        this.triggerFeed();
      } else if (this.state.bowlDirty && Math.hypot(ev.x - 994, ev.y - 548) <= 90) {
        this.state.faucetOn = true;
        washBowlWithFaucet(this.state);
        soundEngine.playWashFoam();
        this.app.particles.emitRipple(994, 578, '#6D9DC5');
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
    fillLinenBackdrop(ctx, b, 'morning');

    // Warm kitchen counter across bottom
    drawWoodPanel(ctx, b.left, 456, b.width, b.bottom - 456, 0, {
      fill: POK_PALETTE.woodMid,
      shadowOffset: 0,
      borderWidth: 3,
    });

    // Top ingredient shelf
    drawWoodPanel(ctx, 96, 114, 1088, 108, 20, {
      fill: POK_PALETTE.woodLight,
      shadowOffset: 5,
      borderWidth: 3,
    });
    INGREDIENTS.forEach((ing, i) => {
      const ix = 166 + i * 126;
      this.drawFoodIcon(ctx, ing.id, ix, 160, 0.92, 0);
      drawCrispText(ctx, ing.label, ix, 202, { size: 12, weight: 800, color: INK });
    });

    // Cutting board (left)
    drawWoodPanel(ctx, 134, 412, 292, 148, 22, {
      fill: POK_PALETTE.woodLight,
      shadowOffset: 5,
      borderWidth: 3,
    });
    drawCrispText(ctx, this.state.boardItem ? 'Chạm để thái!' : 'Thớt gỗ', 280, 536, {
      size: 14,
      weight: 800,
      color: POK_PALETTE.inkSoft,
    });
    if (this.state.boardItem) {
      this.drawFoodIcon(ctx, this.state.boardItem, 280, 468, 1.3, this.state.boardCuts);
    }

    // Stove & simmering soup pot (center)
    drawFeltPatch(ctx, 474, 496, 268, 104, 18, '#544B45');
    if (this.state.burnerOn) {
      ctx.fillStyle = 'rgba(224, 122, 95, 0.72)';
      ctx.beginPath();
      ctx.ellipse(608, 514, 72 + Math.sin(time * 12) * 5, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Stove pot body
    const soupColor = computeSoupColor(this.state.potItems);
    ctx.save();
    ctx.fillStyle = POK_PALETTE.terracotta;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    roundRectPath(ctx, 512, 422, 192, 92, 22);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = soupColor;
    ctx.beginPath();
    ctx.ellipse(608, 434, 86, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Stirring ladle handle
    ctx.strokeStyle = POK_PALETTE.walnutDeep;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(618 + Math.sin(this.state.soupStirred * Math.PI * 4) * 20, 436);
    ctx.lineTo(668, 360);
    ctx.stroke();
    ctx.restore();
    drawCrispText(ctx, 'Chạm khuấy & múc súp', 608, 344, {
      size: 13,
      weight: 800,
      color: POK_PALETTE.inkSoft,
    });

    // Burner knob
    ctx.save();
    ctx.translate(608, 566);
    ctx.rotate(this.state.burnerOn ? 0.9 : 0);
    ctx.fillStyle = this.state.burnerOn ? POK_PALETTE.terracotta : POK_PALETTE.cream;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-3, -16, 6, 12);
    ctx.restore();

    // Wooden Soup Bowl
    this.drawBowl(ctx, 814, 510, 1);

    // Little Brass Faucet & Sink
    ctx.save();
    ctx.fillStyle = '#B8D4E3';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    roundRectPath(ctx, 932, 520, 126, 70, 20);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = POK_PALETTE.brassDark;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(994, 520);
    ctx.lineTo(994, 480);
    ctx.lineTo(966, 480);
    ctx.stroke();
    if (this.state.faucetOn) {
      ctx.strokeStyle = '#6D9DC5';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(966, 486);
      ctx.lineTo(966, 562 + Math.sin(time * 24) * 4);
      ctx.stroke();
    }
    ctx.restore();
    drawCrispText(ctx, 'Vòi nước rửa bát', 994, 610, { size: 12, weight: 800, color: INK });

    // Hungry Diner buddy on the right!
    drawFeltPatch(ctx, 902, 232, 236, 206, 24, POK_PALETTE.paper);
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

    // Dragged item on top
    if (this.dragItem) {
      if (this.dragItem.kind === 'ingredient') {
        this.drawFoodIcon(ctx, this.dragItem.id, this.dragItem.x, this.dragItem.y, 1.25, 0);
      } else if (this.dragItem.kind === 'bowl') {
        this.drawBowl(ctx, this.dragItem.x, this.dragItem.y, 0.92);
      }
    }
  }

  private drawBowl(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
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

  private drawFoodIcon(
    ctx: CanvasRenderingContext2D,
    id: IngredientId,
    cx: number,
    cy: number,
    scale: number,
    cuts: number
  ): void {
    const spec = getIngredientSpec(id);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    if (cuts > 0) {
      // Neatly sliced wooden toy pieces!
      const pieces = Math.min(3, cuts + 1);
      for (let i = 0; i < pieces; i++) {
        const px = (i - (pieces - 1) * 0.5) * 26;
        ctx.fillStyle = id === 'egg' ? '#FFFDF7' : spec.color;
        ctx.beginPath();
        ctx.ellipse(px, 0, 14, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (id === 'egg' && i === 0) {
          ctx.fillStyle = POK_PALETTE.ochre;
          ctx.beginPath();
          ctx.arc(px, 0, 8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      return;
    }

    ctx.fillStyle = spec.color;
    if (id === 'carrot') {
      ctx.beginPath();
      ctx.moveTo(-24, 12);
      ctx.lineTo(18, -14);
      ctx.lineTo(24, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = POK_PALETTE.sageDark;
      ctx.beginPath();
      ctx.arc(22, -10, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (id === 'banana') {
      ctx.beginPath();
      ctx.arc(0, 8, 22, Math.PI * 1.05, Math.PI * 1.95);
      ctx.lineWidth = 11;
      ctx.strokeStyle = POK_PALETTE.ochre;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(0, 0, id === 'egg' ? 18 : 22, id === 'avocado' ? 24 : 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (id === 'avocado') {
        ctx.fillStyle = POK_PALETTE.walnut;
        ctx.beginPath();
        ctx.arc(0, 5, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
