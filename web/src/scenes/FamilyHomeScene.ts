import Matter from 'matter-js';
import {
  GameApp,
  PointerEventData,
  Scene,
  fillFullBackdrop,
  fillFullGround,
} from '../engine/appShell';
import { LOGICAL_H, LOGICAL_W, PhysicsSandbox, getBodyMeta } from '../engine/physics';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import { DifficultyLevel, store } from '../state/store';
import { BONDING_CARDS, EMOTION_CARDS, EmotionCard } from '../data/familyData';
import {
  FONT_BODY,
  FONT_DISPLAY,
  INK,
  drawCrispText,
  drawFamilyMember,
  drawFoodVeggie,
  drawRoundedCard,
  drawSoupPot,
  drawTeddyBear,
  drawWateringCan,
  roundRectPath,
} from '../graphics/painter';
import { drawHeartPath } from '../engine/particles';

type FamilyMode = 'cook' | 'chores' | 'emotions' | 'bonding';

export class FamilyHomeScene implements Scene {
  id = 'family' as const;
  title = 'Ngôi Nhà Gia Đình';
  private app!: GameApp;
  private mode: FamilyMode = 'cook';
  private sandbox: PhysicsSandbox | null = null;

  private ingredients: Matter.Body[] = [];
  private potCount = 0;
  private familyHappyTimer = 0;

  private flowerGrowth = 0;
  private watering = false;
  private waterDrops: Array<{ x: number; y: number; vy: number }> = [];
  private choreSub: 'flower' | 'toys' | 'water' = 'flower';
  private toyBodies: Matter.Body[] = [];
  private servedMembers = new Set<string>();
  private level: DifficultyLevel = 1;
  private recipeTarget: Array<'carrot' | 'broccoli' | 'tomato' | 'corn' | 'egg'> = [];

  private selectedEmotion: EmotionCard = EMOTION_CARDS[0];
  private teddyMood: 'sad' | 'happy' = 'sad';
  private breathingActive = false;
  private breathPhase = 0;

  private bondingIdx = 0;

  enter(app: GameApp): void {
    this.app = app;
    this.level = store.getWorldLevel('family');
    this.switchMode('cook', true);
  }

  onLevelChange(level: DifficultyLevel): void {
    this.level = level;
    this.switchMode(this.mode, false);
  }

  exit(): void {
    this.sandbox?.dispose();
    this.sandbox = null;
  }

  getRepeatInstruction(): string {
    if (this.mode === 'cook') {
      return 'Cùng nấu bữa cơm gia đình ấm áp nào! Kéo rau củ vào nồi canh nhé!';
    }
    if (this.mode === 'chores') {
      return 'Giúp Mẹ tưới hoa nhé! Chạm giữ bình tưới nước trên bông hoa nào!';
    }
    if (this.mode === 'emotions') {
      return 'Góc Cảm Xúc và Yêu Thương! Hôm nay con cảm thấy thế nào?';
    }
    return BONDING_CARDS[this.bondingIdx % BONDING_CARDS.length].prompt;
  }

  private switchMode(next: FamilyMode, isInitial = false): void {
    this.mode = next;
    this.sandbox?.dispose();
    this.sandbox = null;
    this.ingredients = [];
    this.toyBodies = [];
    this.servedMembers.clear();
    this.waterDrops = [];
    this.watering = false;

    if (next === 'cook') {
      this.setupCookMode(isInitial);
    } else if (next === 'chores') {
      this.setupChoresSub(this.level >= 2 ? 'toys' : 'flower', isInitial);
    } else if (next === 'emotions') {
      this.teddyMood = 'sad';
      this.breathingActive = false;
      if (isInitial) {
        narration.speak('Hôm nay con thấy sao nè?', {
          clipId: 'family_emotions_intro',
          priority: 'intro',
        });
      }
    } else {
      const idx = this.bondingIdx % BONDING_CARDS.length;
      const card = BONDING_CARDS[idx];
      void narration.speakSlotOrFallback('hello_family', card.prompt, `bonding_${idx}`, 'intro');
    }
  }

  private setupChoresSub(sub: 'flower' | 'toys' | 'water', speakIntro = false): void {
    this.choreSub = sub;
    this.sandbox?.dispose();
    this.sandbox = null;
    this.toyBodies = [];
    this.servedMembers.clear();
    this.watering = false;
    this.waterDrops = [];

    if (sub === 'flower') {
      this.flowerGrowth = 0;
      if (speakIntro) {
        narration.speak('Giữ bình tưới hoa cho Má nha!', {
          clipId: 'family_chores_flower',
          priority: 'intro',
        });
      }
    } else if (sub === 'toys') {
      this.sandbox = new PhysicsSandbox({
        gravityY: 0.9,
        particles: this.app.particles,
        bounds: { left: 220, top: 185, right: 1060, bottom: 585 },
      });
      const floor = Matter.Bodies.rectangle(640, 600, 900, 32, { isStatic: true, friction: 0.7 });
      this.sandbox.addBody(floor, { kind: 'floor', material: 'wood', draggable: false });
      const count = this.level === 1 ? 3 : this.level === 2 ? 4 : 5;
      const colors = ['#FF6B6B', '#FFD166', '#4ECDC4', '#5AA9E6', '#9B7EDE'];
      for (let i = 0; i < count; i++) {
        const b = Matter.Bodies.rectangle(295 + i * 95, 495, 52, 52, {
          restitution: 0.35,
          friction: 0.5,
        });
        this.sandbox.addBody(b, {
          kind: 'toy',
          material: 'wood',
          draggable: true,
          color: colors[i % colors.length],
          label: String(i + 1),
        });
        this.toyBodies.push(b);
      }
      if (speakIntro) {
        narration.speak('Cất đồ chơi vô thùng nha con!', {
          clipId: 'family_chores_toys',
          priority: 'intro',
        });
      }
    } else {
      if (speakIntro) {
        narration.speak('Mời Ba Má uống nước mát ạ!', {
          clipId: 'family_chores_water',
          priority: 'intro',
        });
      }
    }
  }

  private setupCookMode(speakIntro = false): void {
    this.potCount = 0;
    this.sandbox = new PhysicsSandbox({
      gravityY: 0.9,
      particles: this.app.particles,
      bounds: { left: 30, top: 85, right: LOGICAL_W - 30, bottom: 635 },
    });
    const table = Matter.Bodies.rectangle(LOGICAL_W / 2, 635, LOGICAL_W + 400, 56, {
      isStatic: true,
      friction: 0.7,
    });
    this.sandbox.addBody(table, { kind: 'table', material: 'wood', draggable: false });

    const foods: Array<{ name: string; veggie: 'carrot' | 'broccoli' | 'tomato' | 'corn' | 'egg' }> = [
      { name: 'Cà rốt', veggie: 'carrot' },
      { name: 'Bông cải xanh', veggie: 'broccoli' },
      { name: 'Cà chua', veggie: 'tomato' },
      { name: 'Ngô ngọt', veggie: 'corn' },
      { name: 'Trứng ốp la', veggie: 'egg' },
    ];
    // Lv.3 gives a 3-item special recipe order for the soup!
    this.recipeTarget =
      this.level === 3
        ? [...foods]
            .sort(() => Math.random() - 0.5)
            .slice(0, 3)
            .map((f) => f.veggie)
        : [];
    const xPositions = [220, 325, 430, 850, 955];
    this.ingredients = [];
    foods.forEach((f, i) => {
      const b = Matter.Bodies.circle(xPositions[i], 535, 28, {
        restitution: 0.35,
        friction: 0.5,
      });
      this.sandbox!.addBody(b, {
        kind: 'food',
        material: 'soft',
        draggable: true,
        label: f.name,
        data: { veggie: f.veggie },
      });
      this.ingredients.push(b);
    });

    if (speakIntro) {
      narration.speak('Kéo rau củ vô nồi canh nha!', {
        clipId: 'family_cook_intro',
        priority: 'intro',
      });
    }
  }

  update(dt: number): void {
    if (this.familyHappyTimer > 0) {
      this.familyHappyTimer = Math.max(0, this.familyHappyTimer - dt);
    }

    if (this.mode === 'cook' && this.sandbox) {
      this.sandbox.step(dt);
      const potX = 640;
      const potY = 475;
      for (let i = this.ingredients.length - 1; i >= 0; i--) {
        const ing = this.ingredients[i];
        if (Math.hypot(ing.position.x - potX, ing.position.y - potY) < 68) {
          const v = getBodyMeta(ing)?.data?.veggie as 'carrot' | 'broccoli' | 'tomato' | 'corn' | 'egg';
          if (this.level === 3 && this.recipeTarget.length > 0 && !this.recipeTarget.includes(v)) {
            Matter.Body.setVelocity(ing, { x: (ing.position.x < 640 ? -1 : 1) * 5, y: -6 });
            void narration.encourage('Chọn đúng món trên thực đơn nha!');
            continue;
          }
          if (this.recipeTarget.length > 0) {
            const idx = this.recipeTarget.indexOf(v);
            if (idx >= 0) this.recipeTarget.splice(idx, 1);
          }
          this.sandbox.removeBody(ing);
          this.ingredients.splice(i, 1);
          this.potCount += 1;
          soundEngine.playSplash();
          this.app.particles.emitWater(potX, potY - 20, 0, -120);
          const done =
            this.level === 3 ? this.recipeTarget.length === 0 : this.ingredients.length === 0;
          if (done) {
            this.familyHappyTimer = 3.5;
            store.addStars('family', 1);
            this.app.particles.burstHearts(640, 250, 14);
            void narration.celebrate(
              'Canh chín thơm rồi! Giỏi quá!',
              'praise',
              'family_cook_done'
            );
          }
        }
      }
    }

    if (this.mode === 'chores' && this.choreSub === 'toys' && this.sandbox) {
      this.sandbox.step(dt);
      for (let i = this.toyBodies.length - 1; i >= 0; i--) {
        const b = this.toyBodies[i];
        if (Math.abs(b.position.x - 910) < 92 && Math.abs(b.position.y - 520) < 76) {
          this.sandbox.removeBody(b);
          this.toyBodies.splice(i, 1);
          soundEngine.playSnap();
          this.app.particles.burstStars(910, 500, 8);
          if (this.toyBodies.length === 0) {
            store.addStars('family', 1);
            this.app.particles.burstHearts(910, 420, 14);
            void narration.celebrate('Gọn gàng quá! Cảm ơn con nha!');
          }
        }
      }
    }

    if (this.mode === 'chores' && this.choreSub === 'flower') {
      if (this.watering && Math.random() < 0.6) {
        this.waterDrops.push({ x: 640 + (Math.random() - 0.5) * 38, y: 282, vy: 220 });
      }
      for (let i = this.waterDrops.length - 1; i >= 0; i--) {
        const d = this.waterDrops[i];
        d.vy += 380 * dt;
        d.y += d.vy * dt;
        if (d.y > 460) {
          this.waterDrops.splice(i, 1);
          if (this.flowerGrowth < 1) {
            this.flowerGrowth = Math.min(1, this.flowerGrowth + 0.045);
            soundEngine.playRainDrop();
            if (this.flowerGrowth >= 1) {
              this.watering = false;
              store.addStars('family', 1);
              this.app.particles.burstHearts(640, 380, 12);
              void narration.celebrate('Hoa nở rực rỡ rồi! {name} chăm chỉ giúp {mom} giỏi quá!');
            }
          }
        }
      }
    }

    if (this.mode === 'emotions' && this.breathingActive) {
      this.breathPhase += dt;
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    fillFullBackdrop(ctx, '#FFEFE5', '#FAF3E3');

    // Cozy home window backdrop with warm pastel curtains & hanging pendant lamp in Cook mode
    if (this.mode === 'cook') {
      ctx.save();
      drawRoundedCard(ctx, 560, 118, 160, 118, 18, '#CFEFFF', INK, 0);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(640, 118);
      ctx.lineTo(640, 236);
      ctx.moveTo(560, 177);
      ctx.lineTo(720, 177);
      ctx.stroke();
      // Soft coral curtains on left & right of window
      ctx.fillStyle = '#FFADAD';
      roundRectPath(ctx, 542, 114, 28, 128, 10);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, 710, 114, 28, 128, 10);
      ctx.fill();
      ctx.stroke();
      // Cute framed heart picture on left wall
      drawRoundedCard(ctx, 116, 134, 68, 56, 10, '#FFFDF7', '#B57D40', 3);
      ctx.fillStyle = '#F26B5B';
      ctx.beginPath();
      ctx.arc(143, 159, 8, 0, Math.PI * 2);
      ctx.arc(157, 159, 8, 0, Math.PI * 2);
      ctx.moveTo(136, 163);
      ctx.lineTo(150, 177);
      ctx.lineTo(164, 163);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    this.renderModeBar(ctx);

    if (this.mode === 'cook') this.renderCookMode(ctx, time);
    else if (this.mode === 'chores') this.renderChoresMode(ctx, time);
    else if (this.mode === 'emotions') this.renderEmotionsMode(ctx, time);
    else this.renderBondingMode(ctx, time);
  }

  private renderModeBar(ctx: CanvasRenderingContext2D): void {
    const st = store.getState();
    const tabs: Array<{ id: FamilyMode; label: string }> = [
      { id: 'cook', label: 'Nấu Bữa Cơm' },
      { id: 'chores', label: `Giúp ${st.dadLabel} ${st.momLabel}` },
      { id: 'emotions', label: 'Cảm Xúc & Bình Tĩnh' },
      { id: 'bonding', label: 'Thẻ Gắn Kết' },
    ];
    tabs.forEach((t, i) => {
      const x = 112 + i * 218;
      const active = this.mode === t.id;
      drawRoundedCard(ctx, x, 20, 204, 52, 20, active ? '#FFD166' : '#FFFDF7', INK, active ? 5 : 3);
      drawCrispText(ctx, t.label, x + 102, 47, {
        size: 16,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });
    });
  }

  private renderCookMode(ctx: CanvasRenderingContext2D, time: number): void {
    const st = store.getState();
    const happy = this.familyHappyTimer > 0;
    const members: Array<{ role: 'grandpa' | 'dad' | 'mom' | 'grandma'; label: string; x: number }> = [
      { role: 'grandpa', label: 'Ông', x: 240 },
      { role: 'dad', label: st.dadLabel, x: 430 },
      { role: 'mom', label: st.momLabel, x: 850 },
      { role: 'grandma', label: 'Bà', x: 1040 },
    ];
    for (const m of members) {
      drawFamilyMember(ctx, m.role, m.x, 225, 1.1, happy, time);
      drawCrispText(ctx, m.label, m.x, 294, {
        size: 19,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });
    }

    fillFullGround(ctx, 608, '#E8C594', INK);
    drawSoupPot(ctx, 640, 498, 1.35, this.potCount > 0, time);

    for (const ing of this.ingredients) {
      const veggie = (getBodyMeta(ing)?.data?.veggie ?? 'carrot') as
        | 'carrot'
        | 'tomato'
        | 'broccoli'
        | 'corn'
        | 'egg';
      drawFoodVeggie(ctx, veggie, ing.position.x, ing.position.y, ing.angle, 1.08);
    }

    // Lv.3 Special Soup Recipe banner
    if (this.level === 3 && this.recipeTarget.length > 0) {
      drawRoundedCard(ctx, 452, 314, 376, 66, 20, 'rgba(255,253,247,0.95)', '#FB8500', 3);
      drawCrispText(ctx, 'Thực đơn:', 505, 348, { size: 15, font: FONT_DISPLAY, color: INK });
      this.recipeTarget.forEach((veg, idx) => {
        drawFoodVeggie(ctx, veg, 585 + idx * 72, 348, 0, 0.72);
      });
    }

    if (this.ingredients.length === 0 || (this.level === 3 && this.recipeTarget.length === 0)) {
      drawRoundedCard(ctx, 540, 636, 200, 52, 18, '#7BDFF2', INK, 4);
      drawCrispText(ctx, 'Nấu nồi mới', 640, 663, { size: 19, font: FONT_DISPLAY });
    }
  }

  private renderChoresMode(ctx: CanvasRenderingContext2D, time: number): void {
    // Sub-selector for 3 warm family chores
    const subs: Array<{ id: 'flower' | 'toys' | 'water'; label: string }> = [
      { id: 'flower', label: 'Tưới hoa' },
      { id: 'toys', label: 'Dọn đồ chơi' },
      { id: 'water', label: 'Mời nước' },
    ];
    subs.forEach((s, i) => {
      const sx = 350 + i * 200;
      const active = this.choreSub === s.id;
      drawRoundedCard(ctx, sx, 114, 180, 44, 16, active ? '#7BDFF2' : '#FFFDF7', INK, active ? 4 : 2);
      drawCrispText(ctx, s.label, sx + 90, 137, { size: 16, font: FONT_DISPLAY, color: INK });
    });

    drawRoundedCard(ctx, 210, 172, 860, 446, 30, '#FFFDF9', INK, 6);

    if (this.choreSub === 'toys') {
      fillFullGround(ctx, 584, '#E8C594', INK);
      // Wooden Toy Chest lifted slightly off floor line with slats & lid rim
      drawRoundedCard(ctx, 818, 460, 184, 114, 18, '#D9A76A', INK, 5);
      ctx.save();
      ctx.strokeStyle = 'rgba(139, 90, 43, 0.35)';
      ctx.lineWidth = 2.4;
      for (const sy of [496, 524, 550]) {
        ctx.beginPath();
        ctx.moveTo(824, sy);
        ctx.lineTo(996, sy);
        ctx.stroke();
      }
      ctx.restore();
      drawRoundedCard(ctx, 810, 448, 200, 24, 10, '#B57D40', INK, 2);
      drawCrispText(ctx, this.toyBodies.length === 0 ? 'Gọn rồi! ★' : 'Thùng đồ chơi', 910, 522, {
        size: 19,
        font: FONT_DISPLAY,
        color: '#FFFDF7',
        outlineColor: INK,
        outlineWidth: 3,
      });
      for (const b of this.toyBodies) {
        const meta = getBodyMeta(b);
        ctx.save();
        ctx.translate(b.position.x, b.position.y);
        ctx.rotate(b.angle);
        drawRoundedCard(ctx, -26, -26, 52, 52, 12, meta?.color ?? '#FF6B6B', INK, 3);
        drawCrispText(ctx, meta?.label ?? '', 0, 1, { size: 22, font: FONT_DISPLAY, color: '#FFFDF7' });
        ctx.restore();
      }
      if (this.toyBodies.length === 0) {
        drawRoundedCard(ctx, 430, 320, 220, 56, 20, '#6BCB77', INK, 4);
        drawCrispText(ctx, 'Chơi lại nha', 540, 349, { size: 19, font: FONT_DISPLAY, color: INK });
      }
      return;
    }

    if (this.choreSub === 'water') {
      const st = store.getState();
      const targets = [
        { id: 'dad', role: 'dad' as const, label: st.dadLabel, x: 420 },
        { id: 'mom', role: 'mom' as const, label: st.momLabel, x: 640 },
        { id: 'grandma', role: 'grandma' as const, label: 'Bà', x: 860 },
      ];
      drawCrispText(ctx, 'Chạm từng người để mời ly nước mát nha!', 640, 214, {
        size: 19,
        font: FONT_DISPLAY,
        color: INK,
      });
      for (const tg of targets) {
        const served = this.servedMembers.has(tg.id);
        drawFamilyMember(ctx, tg.role, tg.x, 340, 1.15, served, time);
        drawCrispText(ctx, served ? `${tg.label} cảm ơn con!` : `Mời ${tg.label}`, tg.x, 446, {
          size: 18,
          font: FONT_DISPLAY,
          color: served ? '#2A9D8F' : INK,
        });
        // Glass of cool water
        ctx.save();
        ctx.translate(tg.x, 512);
        ctx.fillStyle = served ? '#7BDFF2' : '#FFFDF7';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        roundRectPath(ctx, -22, -26, 44, 52, 8);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    drawRoundedCard(ctx, 505, 192, 270, 92, 24, this.watering ? '#7BDFF2' : '#FFE599', INK, 5);
    drawWateringCan(ctx, 560, 238, 0.72, this.watering);
    drawCrispText(ctx, this.watering ? 'Đang tưới...' : 'Giữ bình tưới!', 675, 238, {
      size: 20,
      font: FONT_DISPLAY,
      color: INK,
    });

    ctx.fillStyle = '#5EC8F2';
    for (const d of this.waterDrops) {
      ctx.beginPath();
      ctx.arc(d.x, d.y, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    const stemH = 40 + this.flowerGrowth * 110;
    ctx.save();
    ctx.strokeStyle = '#4B9B55';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(640, 515);
    ctx.lineTo(640, 515 - stemH);
    ctx.stroke();

    // Sprouting green leaves as flower grows
    if (this.flowerGrowth > 0.2) {
      ctx.fillStyle = '#6BCB77';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(620, 515 - stemH * 0.45, 20, 9, -0.45, 0, Math.PI * 2);
      ctx.ellipse(660, 515 - stemH * 0.62, 20, 9, 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    const petalScale = 0.35 + this.flowerGrowth * 0.9;
    ctx.translate(640, 515 - stemH);
    ctx.scale(petalScale, petalScale);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6 + time * 0.5;
      ctx.fillStyle = i % 2 === 0 ? '#FF758F' : '#FF9EBB';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 24, Math.sin(a) * 24, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Visiting fluttering butterfly when flower blooms!
    if (this.flowerGrowth >= 0.85) {
      ctx.save();
      const bfx = 640 + Math.cos(time * 2.2) * 78;
      const bfy = 515 - stemH - 22 + Math.sin(time * 4.2) * 18;
      const flap = 0.4 + Math.abs(Math.sin(time * 11)) * 0.7;
      ctx.translate(bfx, bfy);
      ctx.fillStyle = '#FFD166';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(-7, -2, 9 * flap, 11, -0.35, 0, Math.PI * 2);
      ctx.ellipse(7, -2, 9 * flap, 11, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Terracotta flower pot with rich soil mound & lip rim
    ctx.save();
    ctx.fillStyle = '#6C4A2C';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(640, 515, 58, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#D97B48';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(575, 515);
    ctx.lineTo(705, 515);
    ctx.lineTo(685, 585);
    ctx.lineTo(595, 585);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawRoundedCard(ctx, 566, 504, 148, 22, 9, '#E6915E', INK, 0);
    ctx.restore();
  }

  private renderEmotionsMode(ctx: CanvasRenderingContext2D, time: number): void {
    EMOTION_CARDS.forEach((em, i) => {
      const ex = 148 + i * 204;
      const active = this.selectedEmotion.id === em.id;
      drawRoundedCard(ctx, ex, 126, 184, 126, 22, active ? em.color : '#FFFDF9', INK, active ? 6 : 3);
      drawCrispText(ctx, em.label, ex + 92, 224, {
        size: 19,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });

      ctx.save();
      ctx.fillStyle = active ? '#FFF9EE' : em.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(ex + 92, 168, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(ex + 83, 163, 3, 0, Math.PI * 2);
      ctx.arc(ex + 101, 163, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      if (em.id === 'sad') ctx.arc(ex + 92, 180, 8, Math.PI * 1.1, Math.PI * 1.9);
      else if (em.id === 'angry') {
        ctx.moveTo(ex + 83, 177);
        ctx.lineTo(ex + 101, 177);
      } else {
        ctx.arc(ex + 92, 170, 9, 0.1 * Math.PI, 0.9 * Math.PI);
      }
      ctx.stroke();
      ctx.restore();
    });

    drawRoundedCard(ctx, 180, 286, 420, 315, 28, '#FFFDF9', INK, 6);
    drawTeddyBear(ctx, 390, 420, 1.55, this.teddyMood);
    drawCrispText(
      ctx,
      this.teddyMood === 'sad' ? 'Bạn Gấu hơi buồn, chạm để ôm bạn!' : 'Bạn Gấu vui trở lại rồi!',
      390,
      560,
      { size: 19, weight: 800, font: FONT_DISPLAY }
    );

    drawRoundedCard(ctx, 660, 286, 440, 315, 28, '#EBF7FF', INK, 6);
    const breathWave = this.breathingActive
      ? (Math.sin((this.breathPhase / 4) * Math.PI - Math.PI / 2) + 1) * 0.5
      : 0.35;
    const rad = 46 + breathWave * 42;
    ctx.save();
    // Layered serene lotus breathing rings
    ctx.fillStyle = 'rgba(78, 205, 196, 0.22)';
    ctx.beginPath();
    ctx.arc(880, 420, rad + 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(78, 205, 196, 0.45)';
    ctx.strokeStyle = '#2A9D8F';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(880, 420, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(880, 420, rad * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const breathLabel = !this.breathingActive
      ? 'Chạm để tập thở bình tĩnh'
      : Math.sin((this.breathPhase / 4) * Math.PI) >= 0
        ? 'Hít vào thật sâu...'
        : 'Thở ra nhẹ nhàng...';
    drawCrispText(ctx, breathLabel, 880, 560, {
      size: 20,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });
    void time;
  }

  private renderBondingMode(ctx: CanvasRenderingContext2D, time: number): void {
    const card = BONDING_CARDS[this.bondingIdx % BONDING_CARDS.length];
    const st = store.getState();

    drawRoundedCard(ctx, 210, 126, 860, 392, 32, '#FFFDF9', INK, 7);
    // Warm postcard heart stamps in corners
    ctx.save();
    ctx.fillStyle = 'rgba(242, 107, 91, 0.28)';
    for (const [hx, hy] of [[248, 152], [1032, 152], [248, 476], [1032, 476]]) {
      ctx.save();
      ctx.translate(hx, hy);
      drawHeartPath(ctx, 18);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    drawFamilyMember(ctx, 'dad', 490, 232, 1.05, true, time);
    drawFamilyMember(ctx, 'boy', 640, 246, 0.96, true, time);
    drawFamilyMember(ctx, 'mom', 790, 232, 1.05, true, time);

    drawCrispText(ctx, card.title, LOGICAL_W / 2, 332, {
      size: 29,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#E63946',
    });

    ctx.save();
    ctx.fillStyle = INK;
    ctx.font = `700 22px ${FONT_BODY}`;
    ctx.textAlign = 'center';
    const text = store.formatPrompt(card.prompt);
    const words = text.split(' ');
    let line = '';
    let y = 380;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 740 && line) {
        ctx.fillText(line, LOGICAL_W / 2, y);
        line = w;
        y += 32;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, LOGICAL_W / 2, y);
    ctx.restore();

    drawCrispText(
      ctx,
      `Đã hoàn thành cùng ${st.dadLabel} ${st.momLabel}: ${st.bondingCompleted} lần`,
      LOGICAL_W / 2,
      488,
      { size: 16, weight: 700, font: FONT_BODY, color: '#6D5D52' }
    );

    drawRoundedCard(ctx, 360, 548, 320, 72, 26, '#F26B5B', INK, 6);
    drawRoundedCard(ctx, 705, 548, 220, 72, 26, '#FFE599', INK, 6);
    ctx.save();
    ctx.translate(408, 572);
    drawHeartPath(ctx, 19);
    ctx.fillStyle = '#FFF9EE';
    ctx.fill();
    ctx.restore();

    drawCrispText(ctx, 'Cả nhà đã làm xong!', 540, 585, {
      size: 20,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#FFF9EE',
    });
    drawCrispText(ctx, 'Thẻ tiếp theo >', 815, 585, {
      size: 20,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });
  }

  onPointerDown(ev: PointerEventData): void {
    if (ev.y >= 20 && ev.y <= 72) {
      if (ev.x >= 112 && ev.x <= 316) {
        soundEngine.playPop();
        this.switchMode('cook');
        return;
      }
      if (ev.x >= 330 && ev.x <= 534) {
        soundEngine.playPop();
        this.switchMode('chores');
        return;
      }
      if (ev.x >= 548 && ev.x <= 752) {
        soundEngine.playPop();
        this.switchMode('emotions');
        return;
      }
      if (ev.x >= 766 && ev.x <= 970) {
        soundEngine.playPop();
        this.switchMode('bonding');
        return;
      }
    }

    if (this.mode === 'cook') {
      const done =
        this.ingredients.length === 0 || (this.level === 3 && this.recipeTarget.length === 0);
      if (done && ev.x >= 540 && ev.x <= 740 && ev.y >= 636 && ev.y <= 688) {
        soundEngine.playPop();
        this.setupCookMode();
        return;
      }
      this.sandbox?.startDrag(ev.id, ev.x, ev.y);
      return;
    }

    if (this.mode === 'chores') {
      if (ev.y >= 114 && ev.y <= 158) {
        if (ev.x >= 350 && ev.x <= 530) {
          soundEngine.playPop();
          this.setupChoresSub('flower', true);
          return;
        }
        if (ev.x >= 550 && ev.x <= 730) {
          soundEngine.playPop();
          this.setupChoresSub('toys', true);
          return;
        }
        if (ev.x >= 750 && ev.x <= 930) {
          soundEngine.playPop();
          this.setupChoresSub('water', true);
          return;
        }
      }

      if (this.choreSub === 'toys') {
        if (this.toyBodies.length === 0 && ev.x >= 430 && ev.x <= 650 && ev.y >= 320 && ev.y <= 376) {
          this.setupChoresSub('toys', false);
          return;
        }
        this.sandbox?.startDrag(ev.id, ev.x, ev.y);
        return;
      }

      if (this.choreSub === 'water') {
        const map = [
          { id: 'dad', x: 420 },
          { id: 'mom', x: 640 },
          { id: 'grandma', x: 860 },
        ];
        for (const m of map) {
          if (Math.abs(ev.x - m.x) < 72 && ev.y >= 260 && ev.y <= 545 && !this.servedMembers.has(m.id)) {
            this.servedMembers.add(m.id);
            soundEngine.playSplash();
            this.app.particles.burstHearts(m.x, 340, 8);
            if (this.servedMembers.size === 3) {
              store.addStars('family', 1);
              void narration.celebrate('Con ngoan quá, cả nhà cảm ơn con nha!');
            }
            return;
          }
        }
        return;
      }

      if (ev.x >= 505 && ev.x <= 775 && ev.y >= 192 && ev.y <= 284) {
        this.watering = true;
        soundEngine.playBubble();
        if (this.flowerGrowth >= 1) this.flowerGrowth = 0;
      }
      return;
    }

    if (this.mode === 'emotions') {
      const emoClips: Record<EmotionCard['id'], string> = {
        happy: 'emo_happy',
        sad: 'emo_sad',
        angry: 'emo_angry',
        surprised: 'emo_surprised',
        loved: 'emo_loved',
      };
      EMOTION_CARDS.forEach((em, i) => {
        const ex = 148 + i * 204;
        if (ev.x >= ex && ev.x <= ex + 184 && ev.y >= 126 && ev.y <= 252) {
          this.selectedEmotion = em;
          soundEngine.playMarimba(i);
          narration.speak(em.speech, { clipId: emoClips[em.id] });
        }
      });

      if (ev.x >= 180 && ev.x <= 600 && ev.y >= 286 && ev.y <= 601) {
        this.teddyMood = 'happy';
        soundEngine.playPop(1.2);
        this.app.particles.burstHearts(390, 390, 12);
        store.addStars('family', 1);
        narration.speak('Ôm bạn Gấu thật ấm áp! Bạn Gấu hết buồn và cười tươi rồi!', {
          clipId: 'family_teddy_hug',
        });
        return;
      }

      if (ev.x >= 660 && ev.x <= 1100 && ev.y >= 286 && ev.y <= 601) {
        this.breathingActive = !this.breathingActive;
        this.breathPhase = 0;
        soundEngine.playMarimba(4);
        if (this.breathingActive) {
          narration.speak('Nào, mình cùng hít vào thật sâu và thở ra thật êm nhé!', {
            clipId: 'family_breath',
          });
        }
        return;
      }
    }

    if (this.mode === 'bonding') {
      const card = BONDING_CARDS[this.bondingIdx % BONDING_CARDS.length];
      if (ev.x >= 360 && ev.x <= 680 && ev.y >= 548 && ev.y <= 620) {
        store.addStars('family', 1);
        store.incrementBonding();
        this.app.particles.burstHearts(520, 520, 14);
        this.app.particles.burstConfetti(640, 320, 22);
        void narration.celebrate(card.praise, 'praise');
        return;
      }
      if (ev.x >= 705 && ev.x <= 925 && ev.y >= 548 && ev.y <= 620) {
        this.bondingIdx = (this.bondingIdx + 1) % BONDING_CARDS.length;
        soundEngine.playPop();
        narration.speak(BONDING_CARDS[this.bondingIdx].prompt, {
          clipId: `bonding_${this.bondingIdx}`,
        });
      }
    }
  }

  onPointerMove(ev: PointerEventData): void {
    this.sandbox?.moveDrag(ev.id, ev.x, ev.y);
  }

  onPointerUp(ev: PointerEventData): void {
    this.watering = false;
    this.sandbox?.endDrag(ev.id);
  }
}
