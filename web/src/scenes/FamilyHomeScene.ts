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
  FunnyHatId,
  INK,
  drawCrispText,
  drawFamilyMember,
  drawFoodVeggie,
  drawFunnyHat,
  drawModeTab,
  drawRoundedCard,
  drawSoupPot,
  drawTeddyBear,
  drawWateringCan,
  radialShade,
  roundRectPath,
  verticalGrad,
} from '../graphics/painter';
import { drawLetterArt } from '../graphics/letterArt';
import { drawHeartPath } from '../engine/particles';

type FamilyMode = 'cook' | 'chores' | 'emotions' | 'bonding';
type CookPhase = 'add' | 'stir' | 'serve';

interface FlowerPotState {
  id: string;
  x: number;
  growth: number;
  petalA: string;
  petalB: string;
  center: string;
}

export class FamilyHomeScene implements Scene {
  id = 'family' as const;
  title = 'Ngôi Nhà Gia Đình';
  private app!: GameApp;
  private mode: FamilyMode = 'cook';
  private sandbox: PhysicsSandbox | null = null;

  // 3-Stage Kitchen: add -> stir -> serve!
  private cookPhase: CookPhase = 'add';
  private ingredients: Matter.Body[] = [];
  private potCount = 0;
  private stirProgress = 0;
  private stirAngle = 0;
  private lastStirSound = 0;
  private servedBowls = new Set<string>();
  private familyHappyTimer = 0;
  private recipeTarget: Array<'carrot' | 'broccoli' | 'tomato' | 'corn' | 'egg'> = [];
  private rainbowSoup = false;
  private spiceShakeTimer = 0;

  // 3-Pot Balcony Garden + Toys + Water Pitcher!
  private pots: FlowerPotState[] = [];
  private activePotIdx: number | null = null;
  private waterDrops: Array<{ x: number; y: number; vy: number }> = [];
  private gardenDone = false;
  private snailX = 460;
  private snailDir = 1;
  private snailHideTimer = 0;
  private choreSub: 'flower' | 'toys' | 'water' = 'flower';
  private toyBodies: Matter.Body[] = [];
  private servedMembers = new Set<string>();
  private pouringTarget: string | null = null;
  private level: DifficultyLevel = 1;

  // Emotions & Interactive Teddy Care
  private selectedEmotion: EmotionCard = EMOTION_CARDS[0];
  private teddyMood: 'sad' | 'happy' = 'sad';
  private teddyBlanket = false;
  private teddyMusic = false;
  private teddyHat: FunnyHatId = 'none';
  private breathingActive = false;
  private breathPhase = 0;

  private bondingIdx = 0;
  private bondingFlipTimer = 0;
  private bondingPartyTimer = 0;

  enter(app: GameApp): void {
    this.app = app;
    this.level = store.getWorldLevel('family');
    this.switchMode('cook', false);
    narration.speak('Ngôi nhà Gia đình nè! Kéo rau củ vô nồi nấu canh nha!', {
      clipId: 'family_world_intro',
      priority: 'intro',
    });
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
      if (this.cookPhase === 'add') return 'Kéo rau củ vô nồi canh nha!';
      if (this.cookPhase === 'stir') return 'Chạm khuấy nồi canh cho chín thơm nha!';
      return 'Chạm vô Ông, Bà, Ba, Má để múc canh mời cả nhà nha!';
    }
    if (this.mode === 'chores') {
      if (this.choreSub === 'flower') return 'Giữ bình tưới hoa cho Má nha!';
      if (this.choreSub === 'toys') return 'Cất đồ chơi vô thùng nha con!';
      return 'Mời Ba Má uống nước mát ạ!';
    }
    if (this.mode === 'emotions') {
      return 'Hôm nay con thấy sao nè?';
    }
    return 'Đọc thẻ yêu thương rồi ôm Ba Má thật chặt nha!';
  }

  getRepeatClipId(): string {
    if (this.mode === 'cook') {
      if (this.cookPhase === 'add') return 'family_cook_intro';
      if (this.cookPhase === 'stir') return 'family_cook_stir';
      return 'family_cook_serve';
    }
    if (this.mode === 'chores') {
      if (this.choreSub === 'flower') return 'family_chores_flower';
      if (this.choreSub === 'toys') return 'family_chores_toys';
      return 'family_chores_water';
    }
    if (this.mode === 'emotions') return 'family_emotions_intro';
    return 'family_bonding_intro';
  }

  private switchMode(next: FamilyMode, isInitial = false): void {
    this.mode = next;
    this.sandbox?.dispose();
    this.sandbox = null;
    this.ingredients = [];
    this.toyBodies = [];
    this.servedMembers.clear();
    this.waterDrops = [];
    this.activePotIdx = null;
    this.pouringTarget = null;

    if (next === 'cook') {
      this.setupCookMode(isInitial);
    } else if (next === 'chores') {
      this.setupChoresSub(this.level >= 2 ? 'toys' : 'flower', isInitial);
    } else if (next === 'emotions') {
      this.teddyMood = 'sad';
      this.teddyBlanket = false;
      this.teddyMusic = false;
      this.teddyHat = 'none';
      this.breathingActive = false;
      if (isInitial) {
        narration.speak('Hôm nay con thấy sao nè?', {
          clipId: 'family_emotions_intro',
          priority: 'intro',
        });
      }
    } else {
      this.bondingFlipTimer = 0;
      this.bondingPartyTimer = 0;
      if (isInitial) {
        void narration.speakSlotOrFallback(
          'hello_family',
          'Đọc thẻ yêu thương rồi ôm Ba Má thật chặt nha!',
          'family_bonding_intro',
          'intro'
        );
      }
    }
  }

  private setupChoresSub(sub: 'flower' | 'toys' | 'water', speakIntro = false): void {
    this.choreSub = sub;
    this.sandbox?.dispose();
    this.sandbox = null;
    this.toyBodies = [];
    this.servedMembers.clear();
    this.activePotIdx = null;
    this.waterDrops = [];
    this.pouringTarget = null;

    if (sub === 'flower') {
      this.gardenDone = false;
      this.snailHideTimer = 0;
      this.pots = [
        { id: 'sunflower', x: 410, growth: 0, petalA: '#FFD166', petalB: '#FFB703', center: '#8D5B32' },
        { id: 'daisy', x: 640, growth: 0, petalA: '#FF758F', petalB: '#FF9EBB', center: '#FFD166' },
        { id: 'tulip', x: 870, growth: 0, petalA: '#5AA9E6', petalB: '#8ECAE6', center: '#FFF3B0' },
      ];
      if (speakIntro) {
        narration.speak('Giữ bình tưới hoa cho Má nha!', {
          clipId: 'family_chores_flower',
          priority: 'intro',
        });
      }
    } else if (sub === 'toys') {
      this.sandbox = new PhysicsSandbox({
        gravityY: 1.7,
        particles: this.app.particles,
        bounds: { left: 220, top: 185, right: 1060, bottom: 584 },
      });
      const floor = Matter.Bodies.rectangle(640, 600, 900, 32, {
        isStatic: true,
        restitution: 0.02,
        friction: 0.92,
        frictionStatic: 1.0,
      });
      this.sandbox.addBody(floor, { kind: 'floor', material: 'wood', draggable: false });
      const toyPool = [
        { art: 'car', label: 'Xe tải', color: '#FFE7BD' },
        { art: 'ball', label: 'Bóng', color: '#FFD9E2' },
        { art: 'teddy', label: 'Gấu bông', color: '#FFF0C2' },
        { art: 'rocket', label: 'Tên lửa', color: '#D2E9FF' },
        { art: 'star_lantern', label: 'Đèn sao', color: '#D8F3DC' },
      ];
      const count = this.level === 1 ? 3 : this.level === 2 ? 4 : 5;
      for (let i = 0; i < count; i++) {
        const b = Matter.Bodies.rectangle(278 + i * 96, 548, 62, 62, {
          restitution: 0.05,
          friction: 0.85,
          frictionStatic: 0.95,
          frictionAir: 0.04,
        });
        this.sandbox.addBody(b, {
          kind: 'toy',
          material: 'wood',
          draggable: true,
          color: toyPool[i].color,
          label: toyPool[i].label,
          data: { artKey: toyPool[i].art },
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
    this.cookPhase = 'add';
    this.potCount = 0;
    this.stirProgress = 0;
    this.stirAngle = 0;
    this.rainbowSoup = false;
    this.spiceShakeTimer = 0;
    this.servedBowls.clear();
    this.sandbox = new PhysicsSandbox({
      gravityY: 1.7,
      particles: this.app.particles,
      bounds: { left: 30, top: 90, right: LOGICAL_W - 30, bottom: 607 },
    });
    const table = Matter.Bodies.rectangle(LOGICAL_W / 2, 635, LOGICAL_W + 400, 56, {
      isStatic: true,
      restitution: 0.02,
      friction: 0.92,
      frictionStatic: 1.0,
    });
    this.sandbox.addBody(table, { kind: 'table', material: 'wood', draggable: false });

    const foods: Array<{ name: string; veggie: 'carrot' | 'broccoli' | 'tomato' | 'corn' | 'egg' }> = [
      { name: 'Cà rốt', veggie: 'carrot' },
      { name: 'Bông cải xanh', veggie: 'broccoli' },
      { name: 'Cà chua', veggie: 'tomato' },
      { name: 'Ngô ngọt', veggie: 'corn' },
      { name: 'Trứng ốp la', veggie: 'egg' },
    ];
    this.recipeTarget =
      this.level === 3
        ? [...foods]
            .sort(() => Math.random() - 0.5)
            .slice(0, 3)
            .map((f) => f.veggie)
        : [];
    const xPositions = [205, 300, 395, 890, 990];
    this.ingredients = [];
    foods.forEach((f, i) => {
      const b = Matter.Bodies.circle(xPositions[i], 574, 28, {
        restitution: 0.05,
        friction: 0.85,
        frictionStatic: 0.95,
        frictionAir: 0.04,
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
    if (this.spiceShakeTimer > 0) {
      this.spiceShakeTimer = Math.max(0, this.spiceShakeTimer - dt);
    }
    if (this.snailHideTimer > 0) {
      this.snailHideTimer = Math.max(0, this.snailHideTimer - dt);
    }
    if (this.bondingFlipTimer > 0) {
      this.bondingFlipTimer = Math.max(0, this.bondingFlipTimer - dt * 2.8);
    }
    if (this.bondingPartyTimer > 0) {
      this.bondingPartyTimer = Math.max(0, this.bondingPartyTimer - dt);
    }

    if (this.mode === 'cook' && this.sandbox) {
      this.sandbox.step(dt);
      if (this.cookPhase === 'add') {
        const potX = 640;
        const potY = 475;
        for (let i = this.ingredients.length - 1; i >= 0; i--) {
          const ing = this.ingredients[i];
          if (Math.hypot(ing.position.x - potX, ing.position.y - potY) < 72) {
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

            const readyToStir =
              this.level === 3 ? this.recipeTarget.length === 0 : this.potCount >= Math.min(3, this.ingredients.length + this.potCount);
            if (readyToStir && (this.level === 3 || this.ingredients.length === 0)) {
              this.cookPhase = 'stir';
              this.stirProgress = 0;
              narration.speak('Chạm khuấy nồi canh cho chín thơm nha!', {
                clipId: 'family_cook_stir',
                priority: 'essential',
              });
            }
          }
        }
      }
    }

    if (this.mode === 'chores' && this.choreSub === 'toys' && this.sandbox) {
      this.sandbox.step(dt);
      for (let i = this.toyBodies.length - 1; i >= 0; i--) {
        const b = this.toyBodies[i];
        if (Math.abs(b.position.x - 910) < 96 && Math.abs(b.position.y - 520) < 82) {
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
      if (this.snailHideTimer <= 0) {
        this.snailX += this.snailDir * 26 * dt;
        if (this.snailX >= 960) {
          this.snailX = 960;
          this.snailDir = -1;
        } else if (this.snailX <= 300) {
          this.snailX = 300;
          this.snailDir = 1;
        }
      }
      if (this.activePotIdx !== null) {
        const pot = this.pots[this.activePotIdx];
        if (pot && Math.random() < 0.72) {
          this.waterDrops.push({ x: pot.x + (Math.random() - 0.5) * 32, y: 294, vy: 230 });
        }
      }
      for (let i = this.waterDrops.length - 1; i >= 0; i--) {
        const d = this.waterDrops[i];
        d.vy += 380 * dt;
        d.y += d.vy * dt;
        if (d.y > 460) {
          // Find nearest pot under drop
          const targetPot = this.pots.reduce((best, p) =>
            Math.abs(p.x - d.x) < Math.abs(best.x - d.x) ? p : best
          );
          this.waterDrops.splice(i, 1);
          if (targetPot && targetPot.growth < 1) {
            targetPot.growth = Math.min(1, targetPot.growth + 0.055);
            soundEngine.playRainDrop();
            if (targetPot.growth >= 1 && !this.gardenDone && this.pots.every((p) => p.growth >= 1)) {
              this.gardenDone = true;
              this.activePotIdx = null;
              store.addStars('family', 1);
              this.app.particles.burstConfetti(640, 340, 26);
              this.app.particles.burstHearts(640, 320, 14);
              void narration.celebrate('Hoa nở rực rỡ cả vườn rồi! {name} chăm chỉ quá!');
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
    fillFullBackdrop(ctx, '#FFECE0', '#FAF3E3', '#FFF6EE');

    if (this.mode === 'cook') {
      // Cozy pastel kitchen tile band + sunlit window
      ctx.save();
      ctx.fillStyle = 'rgba(255, 224, 200, 0.35)';
      for (let tx = 0; tx < LOGICAL_W; tx += 64) {
        ctx.fillRect(tx, 340, 62, 62);
      }
      drawRoundedCard(ctx, 560, 118, 160, 118, 18, '#CFEFFF', INK, 0);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(640, 118);
      ctx.lineTo(640, 236);
      ctx.moveTo(560, 177);
      ctx.lineTo(720, 177);
      ctx.stroke();
      ctx.fillStyle = verticalGrad(ctx, 114, 242, '#FFADAD', 18, -20);
      roundRectPath(ctx, 542, 114, 28, 128, 10);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, 710, 114, 28, 128, 10);
      ctx.fill();
      ctx.stroke();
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
    const tabs: Array<{ id: FamilyMode; label: string; icon: 'soup_pot' | 'watering_can' | 'teddy_heart' | 'family_card' }> = [
      { id: 'cook', label: 'Nấu Bữa Cơm', icon: 'soup_pot' },
      { id: 'chores', label: `Giúp ${st.dadLabel} ${st.momLabel}`, icon: 'watering_can' },
      { id: 'emotions', label: 'Cảm Xúc', icon: 'teddy_heart' },
      { id: 'bonding', label: 'Thẻ Gắn Kết', icon: 'family_card' },
    ];
    tabs.forEach((t, i) => {
      const x = 104 + i * 218;
      drawModeTab(ctx, x, 14, 206, 60, {
        icon: t.icon,
        label: t.label,
        active: this.mode === t.id,
      });
    });
  }

  private renderCookMode(ctx: CanvasRenderingContext2D, time: number): void {
    const st = store.getState();
    const happy = this.familyHappyTimer > 0 || this.cookPhase === 'serve';
    const members: Array<{ id: string; role: 'grandpa' | 'dad' | 'mom' | 'grandma'; label: string; x: number }> = [
      { id: 'grandpa', role: 'grandpa', label: 'Ông', x: 240 },
      { id: 'dad', role: 'dad', label: st.dadLabel, x: 430 },
      { id: 'mom', role: 'mom', label: st.momLabel, x: 850 },
      { id: 'grandma', role: 'grandma', label: 'Bà', x: 1040 },
    ];
    for (const m of members) {
      const served = this.servedBowls.has(m.id);
      drawFamilyMember(ctx, m.role, m.x, 225, 1.08, happy || served, time);
      drawCrispText(ctx, served ? `${m.label} ★` : m.label, m.x, 294, {
        size: 18,
        weight: 800,
        font: FONT_DISPLAY,
        color: served ? '#2A9D8F' : INK,
      });
      // Serve soup bowl badge in serve phase!
      if (this.cookPhase === 'serve') {
        ctx.save();
        ctx.translate(m.x, 336);
        ctx.fillStyle = served ? '#FFD166' : '#FFFDF7';
        ctx.strokeStyle = served ? '#2A9D8F' : INK;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (served) {
          ctx.fillStyle = '#FB8500';
          ctx.beginPath();
          ctx.ellipse(0, 0, 18, 5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // 3-step visual cooking progress strip (top-right inside kitchen)
    const steps: Array<{ key: CookPhase; label: string }> = [
      { key: 'add', label: '1. Rau' },
      { key: 'stir', label: '2. Khuấy' },
      { key: 'serve', label: '3. Mời' },
    ];
    drawRoundedCard(ctx, 910, 128, 275, 42, 16, 'rgba(255,253,247,0.92)', INK, 2);
    steps.forEach((stItem, idx) => {
      const curIdx = steps.findIndex((s) => s.key === this.cookPhase);
      const active = idx === curIdx;
      const done = idx < curIdx;
      const sx = 918 + idx * 88;
      if (active || done) {
        ctx.fillStyle = done ? '#6BCB77' : '#FFD166';
        roundRectPath(ctx, sx, 134, 82, 30, 11);
        ctx.fill();
      }
      drawCrispText(ctx, stItem.label, sx + 41, 150, {
        size: 13.5,
        font: FONT_DISPLAY,
        color: INK,
      });
    });

    // Warm kitchen counter + twin wooden cutting boards flanking the pot!
    fillFullGround(ctx, 608, '#E8C594', INK);
    drawRoundedCard(ctx, 148, 594, 304, 22, 9, '#C9935B', INK, 2);
    drawRoundedCard(ctx, 830, 594, 220, 22, 9, '#C9935B', INK, 2);
    drawSoupPot(
      ctx,
      640,
      498,
      1.35,
      this.potCount > 0,
      time,
      this.cookPhase === 'stir' ? this.stirAngle : undefined
    );

    // Rainbow Magic Spice Jar (clear gap between cutting board 148..452 and pot 575..705)
    ctx.save();
    ctx.translate(515, 564);
    if (this.spiceShakeTimer > 0) {
      ctx.rotate(Math.sin(time * 36) * 0.25 + 0.35);
      ctx.translate(10, -18);
    }
    drawRoundedCard(ctx, -23, -24, 46, 56, 12, '#FFFDF9', INK, 3);
    const bandColors = ['#FF6B6B', '#FFD166', '#6BCB77', '#5AA9E6', '#9B7EDE'];
    bandColors.forEach((c, idx) => {
      ctx.fillStyle = c;
      ctx.fillRect(-19, 18 - idx * 8, 38, 7);
    });
    drawRoundedCard(ctx, -17, -34, 34, 14, 5, '#FFB703', INK, 0);
    ctx.restore();
    drawCrispText(ctx, this.rainbowSoup ? 'Cầu vồng ★' : 'Gia vị', 515, 520, {
      size: 12,
      weight: 800,
      font: FONT_DISPLAY,
      color: this.rainbowSoup ? '#E63946' : INK,
    });

    // Shimmering rainbow soup glow when magic spice added!
    if (this.rainbowSoup) {
      ctx.save();
      ctx.lineWidth = 4;
      const rc = ['#FF6B6B', '#FFD166', '#6BCB77', '#7BDFF2'];
      rc.forEach((col, i) => {
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.ellipse(640, 462, 58 - i * 8, 12 - i * 1.4, 0, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.restore();
    }

    // Bobbing Chef Hat above the pot during stirring!
    if (this.cookPhase === 'stir') {
      drawFunnyHat(ctx, 'chef', 640, 412 + Math.sin(time * 6) * 5, 1.0, time);
    }

    if (this.cookPhase === 'add') {
      for (const ing of this.ingredients) {
        const veggie = (getBodyMeta(ing)?.data?.veggie ?? 'carrot') as
          | 'carrot'
          | 'tomato'
          | 'broccoli'
          | 'corn'
          | 'egg';
        drawFoodVeggie(ctx, veggie, ing.position.x, ing.position.y, ing.angle, 1.08);
      }
      if (this.level === 3 && this.recipeTarget.length > 0) {
        drawRoundedCard(ctx, 452, 314, 376, 66, 20, 'rgba(255,253,247,0.95)', '#FB8500', 3);
        drawCrispText(ctx, 'Thực đơn:', 505, 348, { size: 15, font: FONT_DISPLAY, color: INK });
        this.recipeTarget.forEach((veg, idx) => {
          drawFoodVeggie(ctx, veg, 585 + idx * 72, 348, 0, 0.72);
        });
      }
    } else if (this.cookPhase === 'stir') {
      drawRoundedCard(ctx, 430, 326, 420, 48, 20, '#FFF3D1', '#FB8500', 3);
      drawCrispText(ctx, 'Quay ngón tay trên nồi để khuấy canh nha!', 640, 351, {
        size: 16,
        font: FONT_DISPLAY,
        color: INK,
      });
      // Circular stir progress ring
      ctx.save();
      ctx.strokeStyle = 'rgba(59,49,43,0.18)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(640, 498, 98, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#6BCB77';
      ctx.beginPath();
      ctx.arc(640, 498, 98, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.stirProgress);
      ctx.stroke();
      ctx.restore();
    } else if (this.servedBowls.size < 4) {
      drawRoundedCard(ctx, 415, 376, 450, 46, 20, '#D8F3DC', '#2A9D8F', 3);
      drawCrispText(ctx, `Chạm vào từng người để mời canh (${this.servedBowls.size}/4)!`, 640, 400, {
        size: 16,
        font: FONT_DISPLAY,
        color: '#1B4332',
      });
    } else {
      drawRoundedCard(ctx, 540, 636, 200, 52, 18, '#7BDFF2', INK, 4);
      drawCrispText(ctx, 'Nấu nồi mới', 640, 663, { size: 19, font: FONT_DISPLAY });
    }
  }

  private renderChoresMode(ctx: CanvasRenderingContext2D, time: number): void {
    const subs: Array<{ id: 'flower' | 'toys' | 'water'; label: string; icon: 'flower_pot' | 'toy_box' | 'water_glass' }> = [
      { id: 'flower', label: 'Tưới Hoa', icon: 'flower_pot' },
      { id: 'toys', label: 'Dọn Đồ Chơi', icon: 'toy_box' },
      { id: 'water', label: 'Mời Nước', icon: 'water_glass' },
    ];
    subs.forEach((s, i) => {
      const sx = 304 + i * 228;
      drawModeTab(ctx, sx, 106, 214, 50, {
        icon: s.icon,
        label: s.label,
        active: this.choreSub === s.id,
        activeBg: '#7BDFF2',
        fontSize: 15,
      });
    });

    drawRoundedCard(ctx, 210, 172, 860, 446, 30, '#FFFDF9', INK, 6);

    if (this.choreSub === 'toys') {
      // Cozy pastel bedroom rug
      ctx.save();
      ctx.fillStyle = radialShade(ctx, 540, 540, 260, '#FFE4EE', 10, -14);
      ctx.beginPath();
      ctx.ellipse(540, 558, 250, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      fillFullGround(ctx, 584, '#E8C594', INK);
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
        const artKey = (meta?.data?.artKey as string) ?? 'ball';
        ctx.save();
        ctx.translate(b.position.x, b.position.y);
        ctx.rotate(b.angle);
        drawRoundedCard(ctx, -32, -32, 64, 64, 16, meta?.color ?? '#FFF0C2', INK, 3);
        drawLetterArt(ctx, artKey, 0, -2, 46, time);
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
      drawCrispText(ctx, 'Chạm từng người để rót ly nước mát mời nhé!', 640, 214, {
        size: 19,
        font: FONT_DISPLAY,
        color: INK,
      });
      for (const tg of targets) {
        const served = this.servedMembers.has(tg.id);
        const pouring = this.pouringTarget === tg.id;
        drawFamilyMember(ctx, tg.role, tg.x, 340, 1.12, served, time);
        drawCrispText(ctx, served ? `${tg.label} cảm ơn con!` : `Mời ${tg.label}`, tg.x, 446, {
          size: 17.5,
          font: FONT_DISPLAY,
          color: served ? '#2A9D8F' : INK,
        });
        // Glass of cool shimmering water
        ctx.save();
        ctx.translate(tg.x, 520);
        ctx.fillStyle = '#FFFDF7';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        roundRectPath(ctx, -22, -26, 44, 52, 8);
        ctx.fill();
        ctx.stroke();
        if (served || pouring) {
          ctx.fillStyle = verticalGrad(ctx, -18, 22, '#7BDFF2', 18, -22);
          roundRectPath(ctx, -18, pouring ? -4 : -14, 36, pouring ? 26 : 36, 5);
          ctx.fill();
          // Ice sparkle
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.fillRect(-10, -8, 10, 8);
        }
        ctx.restore();
        if (pouring) {
          drawWateringCan(ctx, tg.x - 42, 468, 0.56, true);
        }
      }
      return;
    }

    // 3-Pot Sunny Balcony Garden!
    drawCrispText(ctx, 'Chạm giữ từng chậu hoa để tưới nước cho nở nhé!', 640, 206, {
      size: 18,
      font: FONT_DISPLAY,
      color: '#2D6A4F',
    });

    if (this.activePotIdx !== null) {
      const pot = this.pots[this.activePotIdx];
      drawWateringCan(ctx, pot.x - 36, 266, 0.72, true);
    }

    ctx.fillStyle = '#5EC8F2';
    for (const d of this.waterDrops) {
      ctx.beginPath();
      ctx.arc(d.x, d.y, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const pot of this.pots) {
      const stemH = 34 + pot.growth * 116;
      ctx.save();
      ctx.strokeStyle = '#4B9B55';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pot.x, 515);
      ctx.lineTo(pot.x, 515 - stemH);
      ctx.stroke();

      if (pot.growth > 0.2) {
        ctx.fillStyle = '#6BCB77';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(pot.x - 18, 515 - stemH * 0.45, 18, 8, -0.45, 0, Math.PI * 2);
        ctx.ellipse(pot.x + 18, 515 - stemH * 0.62, 18, 8, 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      const petalScale = 0.3 + pot.growth * 0.9;
      ctx.save();
      ctx.translate(pot.x, 515 - stemH);
      ctx.scale(petalScale, petalScale);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.8;
      const pCount = pot.id === 'sunflower' ? 8 : 6;
      for (let i = 0; i < pCount; i++) {
        const a = (Math.PI * 2 * i) / pCount + time * 0.45;
        ctx.fillStyle = i % 2 === 0 ? pot.petalA : pot.petalB;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 23, Math.sin(a) * 23, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = radialShade(ctx, -3, -3, 14, pot.center, 22, -20);
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Terracotta pot
      ctx.fillStyle = '#6C4A2C';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(pot.x, 515, 48, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = verticalGrad(ctx, 515, 582, '#D97B48', 18, -24);
      ctx.beginPath();
      ctx.moveTo(pot.x - 45, 515);
      ctx.lineTo(pot.x + 45, 515);
      ctx.lineTo(pot.x + 34, 582);
      ctx.lineTo(pot.x - 34, 582);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawRoundedCard(ctx, pot.x - 52, 504, 104, 19, 8, '#E6915E', INK, 0);
      // Small water progress bar right above terracotta pot
      ctx.fillStyle = 'rgba(59,49,43,0.16)';
      roundRectPath(ctx, pot.x - 36, 486, 72, 9, 4.5);
      ctx.fill();
      if (pot.growth > 0.02) {
        ctx.fillStyle = pot.growth >= 1 ? '#6BCB77' : '#5EC8F2';
        roundRectPath(ctx, pot.x - 36, 486, Math.max(9, 72 * pot.growth), 9, 4.5);
        ctx.fill();
      }
      ctx.restore();
    }

    // Cheeky crawling Snail along lower pot ledge (y = 588, x oscillating 300..960)
    ctx.save();
    ctx.translate(this.snailX, 588);
    ctx.scale(this.snailDir, 1);
    if (this.snailHideTimer <= 0) {
      // Soft snail body
      ctx.fillStyle = '#F7D08A';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(4, 6, 20, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Feelers
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(24, -10);
      ctx.moveTo(13, -1);
      ctx.lineTo(17, -12);
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(24, -10, 2.4, 0, Math.PI * 2);
      ctx.arc(17, -12, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Spiral shell
    ctx.fillStyle = this.snailHideTimer > 0 ? '#FF9EBB' : '#FFB703';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(-4, -3, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-4, -3, 7, 0, Math.PI * 1.5);
    ctx.stroke();
    ctx.restore();

    if (this.gardenDone) {
      // Soft pastel rainbow arc inside the garden card!
      ctx.save();
      const rbColors = ['#FFADAD', '#FFD166', '#9BF6FF', '#CAFFBF'];
      rbColors.forEach((col, i) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 8;
        ctx.globalAlpha = 0.52;
        ctx.beginPath();
        ctx.arc(640, 420, 198 - i * 10, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      });
      ctx.restore();

      // 2 colorful orbiting butterflies!
      const flies = [
        { cx: 640 + Math.cos(time * 2.2) * 150, cy: 324 + Math.sin(time * 4.2) * 24, col: '#FFD166' },
        { cx: 640 + Math.cos(-time * 2.6 + 2.1) * 175, cy: 342 + Math.sin(time * 3.8 + 1) * 26, col: '#FF9EBB' },
      ];
      for (const fl of flies) {
        const flap = 0.4 + Math.abs(Math.sin(time * 11 + fl.cx * 0.02)) * 0.7;
        ctx.save();
        ctx.translate(fl.cx, fl.cy);
        ctx.fillStyle = fl.col;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(-7, -2, 9 * flap, 11, -0.35, 0, Math.PI * 2);
        ctx.ellipse(7, -2, 9 * flap, 11, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private renderEmotionsMode(ctx: CanvasRenderingContext2D, time: number): void {
    EMOTION_CARDS.forEach((em, i) => {
      const ex = 148 + i * 204;
      const active = this.selectedEmotion.id === em.id;
      drawRoundedCard(ctx, ex, 126, 184, 120, 22, active ? em.color : '#FFFDF9', INK, active ? 6 : 3);
      drawCrispText(ctx, em.label, ex + 92, 222, {
        size: 18.5,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });

      ctx.save();
      ctx.fillStyle = radialShade(ctx, ex + 86, 160, 26, active ? '#FFF9EE' : em.color, 18, -16);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(ex + 92, 168, 25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(ex + 83, 163, 3, 0, Math.PI * 2);
      ctx.arc(ex + 101, 163, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      if (em.id === 'sad') {
        ctx.arc(ex + 92, 180, 8, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
        // Little teardrop
        ctx.fillStyle = '#5EC8F2';
        ctx.beginPath();
        ctx.arc(ex + 104, 174, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (em.id === 'angry') {
        ctx.moveTo(ex + 83, 177);
        ctx.lineTo(ex + 101, 177);
        ctx.stroke();
        // Tiny steam puffs on sides
        ctx.fillStyle = 'rgba(255, 110, 90, 0.55)';
        ctx.beginPath();
        ctx.arc(ex + 63, 152, 5, 0, Math.PI * 2);
        ctx.arc(ex + 121, 152, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (em.id === 'surprised') {
        ctx.fillStyle = '#FFFDF7';
        ctx.beginPath();
        ctx.arc(ex + 92, 178, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (em.id === 'loved') {
        ctx.arc(ex + 92, 170, 9, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.stroke();
        ctx.save();
        ctx.translate(ex + 118, 148);
        ctx.fillStyle = '#FF5D8F';
        drawHeartPath(ctx, 10);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.arc(ex + 92, 170, 9, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 145, 164, 0.55)';
        ctx.beginPath();
        ctx.arc(ex + 77, 173, 4.5, 0, Math.PI * 2);
        ctx.arc(ex + 107, 173, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    // Teddy Care Panel with 3 interactive actions + Funny Hat switcher!
    drawRoundedCard(ctx, 180, 272, 420, 336, 28, '#FFFDF9', INK, 6);
    drawTeddyBear(ctx, 390, 404, 1.48, this.teddyMood, {
      blanket: this.teddyBlanket,
      music: this.teddyMusic,
    });
    if (this.teddyHat !== 'none') {
      drawFunnyHat(ctx, this.teddyHat, 390, 342, 1.12, time);
    }
    // Hat switcher button top-right inside Teddy panel
    drawRoundedCard(ctx, 502, 284, 86, 38, 14, '#FFE599', INK, 3);
    drawCrispText(ctx, 'Đội mũ', 545, 304, {
      size: 13.5,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });
    const careBtns: Array<{ icon: 'heart_icon' | 'blanket_icon' | 'music_note'; label: string; bg: string; active: boolean }> = [
      { icon: 'heart_icon', label: 'Ôm Gấu', bg: '#FFADAD', active: this.teddyMood === 'happy' },
      { icon: 'blanket_icon', label: 'Đắp chăn', bg: '#7BDFF2', active: this.teddyBlanket },
      { icon: 'music_note', label: 'Nhạc ru', bg: '#FFD166', active: this.teddyMusic },
    ];
    careBtns.forEach((cb, i) => {
      const bx = 198 + i * 130;
      drawModeTab(ctx, bx, 532, 122, 54, {
        icon: cb.icon,
        label: cb.label,
        active: cb.active,
        activeBg: cb.bg,
        iconBg: '#FFFDF9',
        fontSize: 13.5,
      });
    });

    // Blooming 8-Petal Lotus Breathing Panel!
    drawRoundedCard(ctx, 660, 272, 440, 336, 28, '#EBF7FF', INK, 6);
    const breathWave = this.breathingActive
      ? (Math.sin((this.breathPhase / 4) * Math.PI - Math.PI / 2) + 1) * 0.5
      : 0.42;
    const petalLen = 38 + breathWave * 46;
    ctx.save();
    ctx.translate(880, 412);
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((Math.PI * 2 * i) / 8 + breathWave * 0.28);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(78, 205, 196, 0.52)' : 'rgba(255, 158, 187, 0.48)';
      ctx.strokeStyle = '#2A9D8F';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, -petalLen * 0.52, 18 + breathWave * 8, petalLen * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#FFD166';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 18 + breathWave * 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const breathLabel = !this.breathingActive
      ? 'Chạm hoa sen để tập thở bình tĩnh'
      : Math.sin((this.breathPhase / 4) * Math.PI) >= 0
        ? 'Hít vào thật sâu...'
        : 'Thở ra nhẹ nhàng...';
    drawCrispText(ctx, breathLabel, 880, 562, {
      size: 19,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });
  }

  private renderBondingMode(ctx: CanvasRenderingContext2D, time: number): void {
    const card = BONDING_CARDS[this.bondingIdx % BONDING_CARDS.length];
    const st = store.getState();

    const flipScaleX = this.bondingFlipTimer > 0
      ? Math.max(0.12, Math.abs(Math.cos(this.bondingFlipTimer * Math.PI)))
      : 1;
    ctx.save();
    ctx.translate(640, 322);
    ctx.scale(flipScaleX, 1);
    ctx.translate(-640, -322);

    drawRoundedCard(ctx, 210, 126, 860, 392, 32, '#FFFDF9', INK, 7);
    ctx.save();
    ctx.fillStyle = 'rgba(242, 107, 91, 0.28)';
    for (const [hx, hy] of [
      [248, 152],
      [1032, 152],
      [248, 476],
      [1032, 476],
    ]) {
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
    if (this.bondingPartyTimer > 0) {
      drawFunnyHat(ctx, 'party', 490, 182, 0.95, time);
      drawFunnyHat(ctx, 'party', 640, 200, 0.92, time);
      drawFunnyHat(ctx, 'party', 790, 182, 0.95, time);
    }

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
    ctx.restore();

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

  private stirPotAt(x: number, y: number): void {
    if (this.cookPhase !== 'stir') return;
    if (Math.hypot(x - 640, y - 498) < 120) {
      this.stirAngle += 0.24;
      this.stirProgress = Math.min(1, this.stirProgress + 0.035);
      const now = performance.now();
      if (now - this.lastStirSound > 160) {
        soundEngine.playStirSplash();
        this.app.particles.burstStars(640 + Math.cos(this.stirAngle) * 32, 468, 3);
        this.lastStirSound = now;
      }
      if (this.stirProgress >= 1) {
        this.cookPhase = 'serve';
        soundEngine.playSuccessFanfare();
        this.app.particles.burstHearts(640, 420, 12);
        narration.speak('Canh chín thơm rồi! Mời cả nhà nha!', {
          clipId: 'family_cook_done',
          priority: 'essential',
        });
      }
    }
  }

  onPointerDown(ev: PointerEventData): void {
    if (ev.y >= 12 && ev.y <= 76) {
      const ids: FamilyMode[] = ['cook', 'chores', 'emotions', 'bonding'];
      for (let i = 0; i < 4; i++) {
        const bx = 104 + i * 218;
        if (ev.x >= bx && ev.x <= bx + 206) {
          soundEngine.playPop();
          this.switchMode(ids[i], true);
          return;
        }
      }
    }

    if (this.mode === 'cook') {
      if (this.cookPhase === 'serve') {
        if (this.servedBowls.size >= 4 && ev.x >= 540 && ev.x <= 740 && ev.y >= 636 && ev.y <= 688) {
          this.setupCookMode(false);
          return;
        }
        const members = [
          { id: 'grandpa', x: 240, label: 'Ông' },
          { id: 'dad', x: 430, label: store.getState().dadLabel },
          { id: 'mom', x: 850, label: store.getState().momLabel },
          { id: 'grandma', x: 1040, label: 'Bà' },
        ];
        for (const m of members) {
          if (Math.hypot(ev.x - m.x, ev.y - 260) <= 68 && !this.servedBowls.has(m.id)) {
            this.servedBowls.add(m.id);
            soundEngine.playSplash();
            soundEngine.playGiggle();
            this.app.particles.burstHearts(m.x, 220, 8);
            const praiseMap: Record<string, string> = {
              grandpa: 'NGON QUÁ!',
              dad: 'TUYỆT VỜI!',
              mom: 'THƠM LỪNG!',
              grandma: 'SỐ 1!',
            };
            this.app.particles.emitFloatingText(m.x, 178, praiseMap[m.id] ?? 'NGON QUÁ!', '#FF758F');
            if (this.servedBowls.size >= 4) {
              this.familyHappyTimer = 4;
              soundEngine.playPartyHorn();
              store.addStars('family', 1);
              this.app.particles.burstConfetti(640, 240, 26);
              void narration.celebrate('Cả nhà ăn cơm ngon miệng quá! Giỏi lắm!');
            } else {
              narration.speak(`Mời ${m.label} dùng canh ạ!`, { priority: 'chatter' });
            }
            return;
          }
        }
        return;
      }
      // Rainbow Magic Spice Jar click!
      if (ev.x >= 488 && ev.x <= 544 && ev.y >= 522 && ev.y <= 604) {
        this.rainbowSoup = true;
        this.spiceShakeTimer = 0.85;
        soundEngine.playPop(1.4);
        soundEngine.playGiggle();
        this.app.particles.burstStars(600, 448, 12);
        this.app.particles.emitFloatingText(640, 410, 'CẦU VỒNG!', '#FF758F');
        return;
      }
      if (this.cookPhase === 'stir') {
        this.stirPotAt(ev.x, ev.y);
        return;
      }
      this.sandbox?.startDrag(ev.id, ev.x, ev.y);
      return;
    }

    if (this.mode === 'chores') {
      if (ev.y >= 106 && ev.y <= 156) {
        if (ev.x >= 304 && ev.x <= 518) {
          soundEngine.playPop();
          this.setupChoresSub('flower', true);
          return;
        }
        if (ev.x >= 532 && ev.x <= 746) {
          soundEngine.playPop();
          this.setupChoresSub('toys', true);
          return;
        }
        if (ev.x >= 760 && ev.x <= 974) {
          soundEngine.playPop();
          this.setupChoresSub('water', true);
          return;
        }
      }
      if (this.choreSub === 'flower') {
        if (Math.hypot(ev.x - this.snailX, ev.y - 588) <= 34) {
          this.snailHideTimer = 1.6;
          soundEngine.playBoing();
          this.app.particles.emitFloatingText(this.snailX, 554, 'HIHI!', '#FF9EBB');
          return;
        }
        this.pots.forEach((pot, idx) => {
          if (Math.abs(ev.x - pot.x) <= 72 && ev.y >= 240 && ev.y <= 590) {
            this.activePotIdx = idx;
            soundEngine.playBubble();
          }
        });
        return;
      }
      if (this.choreSub === 'toys') {
        if (this.toyBodies.length === 0 && ev.x >= 430 && ev.x <= 650 && ev.y >= 320 && ev.y <= 376) {
          this.setupChoresSub('toys', false);
          return;
        }
        this.sandbox?.startDrag(ev.id, ev.x, ev.y);
        return;
      }
      const st = store.getState();
      const targets = [
        { id: 'dad', label: st.dadLabel, x: 420 },
        { id: 'mom', label: st.momLabel, x: 640 },
        { id: 'grandma', label: 'Bà', x: 860 },
      ];
      for (const tg of targets) {
        if (Math.abs(ev.x - tg.x) <= 78 && ev.y >= 260 && ev.y <= 555) {
          if (!this.servedMembers.has(tg.id)) {
            this.pouringTarget = tg.id;
            soundEngine.playSplash();
            window.setTimeout(() => {
              this.pouringTarget = null;
              this.servedMembers.add(tg.id);
              this.app.particles.burstHearts(tg.x, 300, 8);
              if (this.servedMembers.size >= targets.length) {
                store.addStars('family', 1);
                this.app.particles.burstConfetti(640, 260, 24);
                void narration.celebrate('Ngoan quá! Cả nhà cảm ơn con nha!');
              }
            }, 420);
          }
          return;
        }
      }
      return;
    }

    if (this.mode === 'emotions') {
      EMOTION_CARDS.forEach((em, i) => {
        const ex = 148 + i * 204;
        if (ev.x >= ex && ev.x <= ex + 184 && ev.y >= 126 && ev.y <= 246) {
          this.selectedEmotion = em;
          soundEngine.playMarimba(i);
          narration.speak(em.speech, { clipId: `emo_${em.id}`, priority: 'essential' });
        }
      });
      // Teddy care action buttons
      if (ev.y >= 530 && ev.y <= 588) {
        if (ev.x >= 198 && ev.x <= 320) {
          this.teddyMood = 'happy';
          this.app.particles.burstHearts(390, 380, 12);
          soundEngine.playSuccessFanfare();
          store.addStars('family', 1);
          void narration.celebrate('Ôm Gấu ấm quá, Gấu cười rồi!', 'praise', 'family_teddy_hug');
          return;
        }
        if (ev.x >= 328 && ev.x <= 450) {
          this.teddyBlanket = !this.teddyBlanket;
          this.teddyMood = 'happy';
          soundEngine.playPop(1.2);
          this.app.particles.burstStars(390, 420, 8);
          return;
        }
        if (ev.x >= 458 && ev.x <= 580) {
          this.teddyMusic = !this.teddyMusic;
          this.teddyMood = 'happy';
          soundEngine.playLullabyChime();
          return;
        }
      }
      // Hat switcher button on Teddy panel
      if (ev.x >= 502 && ev.x <= 588 && ev.y >= 284 && ev.y <= 322) {
        const hats: FunnyHatId[] = ['none', 'crown', 'party', 'cowboy', 'propeller', 'chef'];
        this.teddyHat = hats[(hats.indexOf(this.teddyHat) + 1) % hats.length];
        soundEngine.playPop(1.3);
        this.app.particles.burstStars(390, 342, 8);
        return;
      }
      // Tap Teddy directly -> hug if sad, tickle if already happy!
      if (ev.x >= 240 && ev.x <= 540 && ev.y >= 300 && ev.y <= 520) {
        if (this.teddyMood === 'happy' && ev.x >= 330 && ev.x <= 450 && ev.y >= 390 && ev.y <= 480) {
          soundEngine.playGiggle();
          this.app.particles.burstHearts(390, 385, 10);
          this.app.particles.emitFloatingText(390, 355, 'HIHI NHỘT QUÁ!', '#FF758F');
          return;
        }
        this.teddyMood = 'happy';
        this.app.particles.burstHearts(390, 380, 12);
        soundEngine.playSuccessFanfare();
        store.addStars('family', 1);
        void narration.celebrate('Ôm Gấu ấm quá, Gấu cười rồi!', 'praise', 'family_teddy_hug');
        return;
      }
      if (ev.x >= 660 && ev.x <= 1100 && ev.y >= 272 && ev.y <= 608) {
        this.breathingActive = !this.breathingActive;
        this.breathPhase = 0;
        soundEngine.playLullabyChime();
        if (this.breathingActive) {
          narration.speak('Hít sâu vô, thở ra nhẹ nè!', {
            clipId: 'family_breath',
            priority: 'essential',
          });
        }
      }
      return;
    }

    if (ev.x >= 360 && ev.x <= 680 && ev.y >= 548 && ev.y <= 620) {
      store.incrementBonding();
      store.addStars('family', 1);
      this.bondingPartyTimer = 4.5;
      soundEngine.playPartyHorn();
      this.app.particles.burstHearts(520, 460, 16);
      this.app.particles.burstConfetti(640, 260, 22);
      void narration.celebrate('Cả nhà thương con lắm! Tặng con ngôi sao nha!');
      return;
    }
    if (ev.x >= 705 && ev.x <= 925 && ev.y >= 548 && ev.y <= 620) {
      this.bondingIdx = (this.bondingIdx + 1) % BONDING_CARDS.length;
      this.bondingFlipTimer = 1.0;
      soundEngine.playPop();
      const card = BONDING_CARDS[this.bondingIdx];
      void narration.speakSlotOrFallback('hello_family', card.prompt, `bonding_${this.bondingIdx}`, 'essential');
    }
  }

  onPointerMove(ev: PointerEventData): void {
    if (this.mode === 'cook' && this.cookPhase === 'stir') {
      this.stirPotAt(ev.x, ev.y);
      return;
    }
    if (this.mode === 'chores' && this.choreSub === 'flower' && this.activePotIdx !== null) {
      this.pots.forEach((pot, idx) => {
        if (Math.abs(ev.x - pot.x) <= 72) {
          this.activePotIdx = idx;
        }
      });
      return;
    }
    this.sandbox?.moveDrag(ev.id, ev.x, ev.y);
  }

  onPointerUp(ev: PointerEventData): void {
    this.activePotIdx = null;
    this.sandbox?.endDrag(ev.id);
  }
}
