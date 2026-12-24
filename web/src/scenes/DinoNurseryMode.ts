import {
  GameApp,
  PointerEventData,
  fillFullBackdrop,
  fillFullGround,
} from '../engine/appShell';
import { LOGICAL_H, LOGICAL_W } from '../engine/physics';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import { DifficultyLevel, store } from '../state/store';
import {
  DINO_FOODS,
  DINO_SPECIES,
  DinoFoodId,
  DinoPartnerState,
  DinoSpeciesId,
  getDinoFood,
  getDinoSpecies,
  isFoodFavoriteForSpecies,
} from '../data/dinoWorldData';
import {
  FONT_BODY,
  FONT_DISPLAY,
  FunnyHatId,
  INK,
  drawCrispText,
  drawDinoEgg,
  drawDinoFoodItem,
  drawDinoSpecies,
  drawFunnyHat,
  drawPterodactyl,
  drawRoundedCard,
  drawSillyShades,
  drawSmoothCloud,
  roundRectPath,
} from '../graphics/painter';

const HAT_CHOICES: Array<{ id: FunnyHatId; label: string }> = [
  { id: 'crown', label: 'Vương miện' },
  { id: 'party', label: 'Nón tiệc' },
  { id: 'cowboy', label: 'Cao bồi' },
  { id: 'propeller', label: 'Chong chóng' },
  { id: 'chef', label: 'Đầu bếp' },
];

interface TossedFood {
  foodId: DinoFoodId;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  t: number;
}

export class DinoNurseryMode {
  private app!: GameApp;
  private level: DifficultyLevel = 1;
  private getPartner: () => DinoPartnerState;
  private onPartnerChange: (next: DinoPartnerState) => void;
  private onGoAdventure: () => void;

  private hatchedMap = new Map<DinoSpeciesId, boolean>();
  private crackMap = new Map<DinoSpeciesId, number>();

  private cravingFood: DinoFoodId = 'meat';
  private cravingTarget = 1;
  private cravingDone = 0;

  private dinoBounce = 0;
  private dinoHappyTimer = 0;
  private spicyTimer = 0;
  private tickleCount = 0;
  private shakeTimer = 0;
  private volcanoBounce = 0;

  private pteroX = 1040;
  private pteroDir = -1;
  private pteroCarry: 'chili' | 'berry' | null = 'berry';
  private pteroRespawn = 0;

  private draggingFood: DinoFoodId | null = null;
  private dragPos = { x: 0, y: 0 };
  private dragStart = { x: 0, y: 0 };
  private tossingFoods: TossedFood[] = [];

  private showerActive = false;
  private showerPos = { x: 550, y: 360 };
  private showerTimer = 0;
  private soapParticlesTimer = 0;

  private timers: number[] = [];

  private readonly dinoX = 550;
  private readonly dinoY = 446;

  constructor(
    getPartner: () => DinoPartnerState,
    onPartnerChange: (next: DinoPartnerState) => void,
    onGoAdventure: () => void
  ) {
    this.getPartner = getPartner;
    this.onPartnerChange = onPartnerChange;
    this.onGoAdventure = onGoAdventure;
    // Start with T-Rex hatched immediately so kids have instant fun!
    this.hatchedMap.set('trex', true);
    for (const s of DINO_SPECIES) {
      if (!this.hatchedMap.has(s.id)) {
        this.hatchedMap.set(s.id, false);
      }
      this.crackMap.set(s.id, 0);
    }
  }

  enter(app: GameApp, level: DifficultyLevel, speakIntro = false): void {
    this.app = app;
    this.level = level;
    this.rollCraving(this.getPartner().species);
    this.draggingFood = null;
    this.showerActive = false;
    this.tossingFoods = [];
    if (speakIntro) {
      soundEngine.playDinoRoar();
      narration.speak('Chăm sóc bạn khủng long, cho ăn đúng món và đi phiêu lưu nha!', {
        priority: 'intro',
      });
    }
  }

  onLevelChange(level: DifficultyLevel): void {
    this.level = level;
    this.rollCraving(this.getPartner().species);
  }

  exit(): void {
    this.clearTimers();
    this.draggingFood = null;
    this.showerActive = false;
  }

  getRepeatInstruction(): string {
    const spec = getDinoSpecies(this.getPartner().species);
    const food = getDinoFood(this.cravingFood);
    if (!this.isHatched(spec.id)) {
      return `Chạm 3 cái vào quả trứng để ấp bạn ${spec.shortName} nha!`;
    }
    return `Cho bạn ${spec.shortName} ăn ${this.cravingTarget} món ${food.label} để lớn nhanh nha!`;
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

  private isHatched(species: DinoSpeciesId): boolean {
    return this.hatchedMap.get(species) === true;
  }

  private rollCraving(species: DinoSpeciesId): void {
    const spec = getDinoSpecies(species);
    const matching = DINO_FOODS.filter((f) => f.dietTag === spec.diet).map((f) => f.id);
    this.cravingFood = matching[Math.floor(Math.random() * matching.length)] ?? spec.favFood;
    this.cravingTarget = this.level;
    this.cravingDone = 0;
  }

  private getDinoScale(): number {
    const g = this.getPartner().growth;
    if (g === 1) return 1.05;
    if (g === 2) return 1.24;
    return 1.42;
  }

  private getSpeciesCardRect(idx: number): { x: number; y: number; w: number; h: number } {
    return {
      x: 18,
      y: 108 + idx * 94,
      w: 88,
      h: 84,
    };
  }

  private getFoodCardRect(idx: number): { x: number; y: number; w: number; h: number } {
    const w = 148;
    const gap = 12;
    const totalW = DINO_FOODS.length * w + (DINO_FOODS.length - 1) * gap;
    const startX = 126 + (LOGICAL_W - 144 - totalW) * 0.5;
    return {
      x: startX + idx * (w + gap),
      y: 590,
      w,
      h: 104,
    };
  }

  private getHatRect(idx: number): { x: number; y: number; w: number; h: number } {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    return {
      x: 1018 + col * 116,
      y: 174 + row * 72,
      w: 108,
      h: 62,
    };
  }

  private getShadesRect(): { x: number; y: number; w: number; h: number } {
    return { x: 1134, y: 318, w: 108, h: 62 };
  }

  private getShowerRect(): { x: number; y: number; w: number; h: number } {
    return { x: 1018, y: 398, w: 224, h: 64 };
  }

  private getAdventureBtnRect(): { x: number; y: number; w: number; h: number } {
    return { x: 1018, y: 478, w: 224, h: 74 };
  }

  private getHatchResetRect(): { x: number; y: number; w: number; h: number } {
    return { x: 132, y: 92, w: 162, h: 46 };
  }

  private applyFoodToDino(foodId: DinoFoodId): void {
    const partner = this.getPartner();
    const spec = getDinoSpecies(partner.species);
    if (!this.isHatched(partner.species)) {
      this.tapEgg();
      return;
    }

    const match = isFoodFavoriteForSpecies(foodId, partner.species);
    if (foodId === 'chili') {
      this.spicyTimer = 2.6;
      this.dinoBounce = 38;
      this.dinoHappyTimer = 2.2;
      soundEngine.playBoing();
      soundEngine.playGiggle();
      this.app.particles.burstConfetti(this.dinoX + 35, this.dinoY - 30, 14);
      narration.speak('Khè khè! Cay xè luôn!', { priority: 'chatter' });
      return;
    }
    if (foodId === 'rainbow_candy') {
      this.dinoBounce = 28;
      this.dinoHappyTimer = 2.0;
      soundEngine.playBurp();
      soundEngine.playBubble();
      for (let i = 0; i < 12; i++) {
        this.app.particles.spawn({
          x: this.dinoX + 20 + (Math.random() - 0.5) * 40,
          y: this.dinoY - 40,
          vx: (Math.random() - 0.5) * 140,
          vy: -90 - Math.random() * 110,
          size: 12 + Math.random() * 10,
          color: ['#FF9EBB', '#FFD166', '#4ECDC4', '#9B7EDE'][i % 4],
          maxLife: 1.0,
          gravity: -40,
          kind: 'bubble',
        });
      }
      narration.speak('Ọc! Bong bóng cầu vồng nè!', { priority: 'chatter' });
      return;
    }
    if (foodId === 'berry_milk') {
      const nextGrowth = Math.min(3, partner.growth + 1) as 1 | 2 | 3;
      this.onPartnerChange({
        ...partner,
        growth: nextGrowth,
        fedTotal: partner.fedTotal + 1,
      });
      this.dinoBounce = 42;
      this.dinoHappyTimer = 2.4;
      soundEngine.playPartyHorn();
      this.app.particles.burstStars(this.dinoX, this.dinoY - 40, 16);
      narration.speak(
        nextGrowth === 3 ? 'Bạn khủng long lớn tối đa rồi!' : 'Uống sữa dâu lớn vù vù!',
        { priority: 'chatter' }
      );
      return;
    }

    if (match === 'mismatch') {
      this.shakeTimer = 0.55;
      soundEngine.playGentleTryAgain();
      const hint = spec.diet === 'carnivore' ? 'đùi thịt hoặc cá' : 'lá dương xỉ hoặc táo';
      narration.speak(`${spec.shortName} thích ${hint} hơn nha!`, { priority: 'essential' });
      return;
    }

    // Matching diet food!
    soundEngine.playChomp();
    this.dinoBounce = 26;
    this.dinoHappyTimer = 1.6;
    this.app.particles.burstStars(this.dinoX + 20, this.dinoY - 24, 8);

    const isCraved = foodId === this.cravingFood;
    const nextFed = partner.fedTotal + 1;
    const autoGrowth = (nextFed >= 6 ? 3 : nextFed >= 3 ? 2 : 1) as 1 | 2 | 3;
    const nextGrowth = Math.max(partner.growth, autoGrowth) as 1 | 2 | 3;
    const getsDirty = !partner.clean || nextFed % 4 === 0;

    this.onPartnerChange({
      ...partner,
      fedTotal: nextFed,
      growth: nextGrowth,
      clean: !getsDirty,
    });

    if (isCraved) {
      this.cravingDone += 1;
      if (this.cravingDone >= this.cravingTarget) {
        store.addStars('dino', 1);
        store.recordWorldWin('dino', 1);
        soundEngine.playSuccessFanfare();
        this.app.particles.burstConfetti(this.dinoX, this.dinoY - 60, 26);
        this.dinoBounce = 44;
        narration.speak(
          getsDirty
            ? 'Ngon quá! Ăn xong nhớ tắm bọt xà phòng nha!'
            : 'Ngon quá! Bé giỏi lắm, được thêm 1 ngôi sao!',
          { priority: 'essential' }
        );
        this.schedule(() => this.rollCraving(this.getPartner().species), 900);
      } else {
        this.app.particles.spawn({
          x: this.dinoX + 10,
          y: this.dinoY - 90,
          vy: -60,
          size: 26,
          color: '#FFB703',
          maxLife: 0.9,
          gravity: 0,
          kind: 'floatText',
          text: `${this.cravingDone}/${this.cravingTarget}`,
        });
      }
    } else {
      narration.speak('Ngon quá! Cảm ơn con nha!', {
        clipId: 'dino_yummy',
        priority: 'chatter',
      });
    }
  }

  private tapEgg(): void {
    const partner = this.getPartner();
    const spec = getDinoSpecies(partner.species);
    const nextCracks = (this.crackMap.get(partner.species) ?? 0) + 1;
    this.crackMap.set(partner.species, nextCracks);
    this.dinoBounce = 22;
    soundEngine.playEggCrack();
    this.app.particles.burstStars(this.dinoX, this.dinoY - 20, 6);

    if (nextCracks >= 3) {
      this.hatchedMap.set(partner.species, true);
      this.crackMap.set(partner.species, 0);
      this.dinoBounce = 48;
      this.dinoHappyTimer = 2.5;
      soundEngine.playDinoRoar();
      soundEngine.playPartyHorn();
      this.app.particles.burstConfetti(this.dinoX, this.dinoY - 30, 32);
      store.addStars('dino', 1);
      narration.speak(`Oe oe! Chào bạn ${spec.name}!`, {
        clipId: spec.clipId,
        priority: 'essential',
      });
      this.rollCraving(partner.species);
    } else {
      narration.speak('Cộc cộc! Chạm nữa nha!', {
        clipId: 'dino_egg_tap',
        priority: 'chatter',
      });
    }
  }

  private selectSpecies(speciesId: DinoSpeciesId): void {
    const partner = this.getPartner();
    soundEngine.playPop();
    this.onPartnerChange({
      ...partner,
      species: speciesId,
    });
    this.tickleCount = 0;
    this.spicyTimer = 0;
    this.shakeTimer = 0;
    this.rollCraving(speciesId);
    const spec = getDinoSpecies(speciesId);
    if (this.isHatched(speciesId)) {
      this.dinoBounce = 24;
      narration.speak(spec.name, { clipId: spec.clipId, priority: 'chatter' });
    } else {
      narration.speak(`Chạm 3 cái để ấp bạn ${spec.shortName} nha!`, { priority: 'chatter' });
    }
  }

  update(dt: number): void {
    this.dinoBounce = Math.max(0, this.dinoBounce - dt * 95);
    this.volcanoBounce = Math.max(0, this.volcanoBounce - dt * 40);
    this.dinoHappyTimer = Math.max(0, this.dinoHappyTimer - dt);
    this.spicyTimer = Math.max(0, this.spicyTimer - dt);
    this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    this.showerTimer = Math.max(0, this.showerTimer - dt);

    // Pterodactyl flyover
    if (this.pteroRespawn > 0) {
      this.pteroRespawn = Math.max(0, this.pteroRespawn - dt);
      if (this.pteroRespawn === 0) {
        this.pteroCarry = Math.random() < 0.5 ? 'berry' : 'chili';
      }
    }
    this.pteroX += this.pteroDir * dt * 88;
    if (this.pteroX < 160) {
      this.pteroX = 160;
      this.pteroDir = 1;
    } else if (this.pteroX > 920) {
      this.pteroX = 920;
      this.pteroDir = -1;
    }

    // Update tossed foods arcing into dino's mouth
    for (let i = this.tossingFoods.length - 1; i >= 0; i--) {
      const f = this.tossingFoods[i];
      f.t += dt * 2.7;
      if (f.t >= 1) {
        this.tossingFoods.splice(i, 1);
        this.applyFoodToDino(f.foodId);
      }
    }

    // Soap bubble particles when shower is active
    if (this.showerActive || this.showerTimer > 0) {
      this.soapParticlesTimer -= dt;
      if (this.soapParticlesTimer <= 0) {
        this.soapParticlesTimer = 0.08;
        this.app.particles.spawn({
          x: this.showerPos.x + (Math.random() - 0.5) * 80,
          y: this.showerPos.y + 18,
          vx: (Math.random() - 0.5) * 60,
          vy: 40 + Math.random() * 50,
          size: 9 + Math.random() * 9,
          color: Math.random() < 0.5 ? '#E0F7FA' : '#FFFDF7',
          maxLife: 0.65,
          gravity: -35,
          kind: 'bubble',
        });
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    const partner = this.getPartner();
    const spec = getDinoSpecies(partner.species);

    // Prehistoric valley sky
    fillFullBackdrop(ctx, '#7FD8F7', '#EBFBD4');

    // Warm sun
    ctx.save();
    ctx.fillStyle = '#FFE680';
    ctx.beginPath();
    ctx.arc(200, 148, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFF5B8';
    ctx.beginPath();
    ctx.arc(200, 148, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Smooth clouds
    drawSmoothCloud(ctx, 320 + Math.sin(time * 0.25) * 28, 132, 0.95);
    drawSmoothCloud(ctx, 790 + Math.cos(time * 0.2) * 32, 118, 0.85);

    // Friendly distant volcano
    const vScale = 1 + Math.sin(this.volcanoBounce * 0.6) * 0.04;
    ctx.save();
    ctx.translate(820, 412);
    ctx.scale(vScale, vScale);
    ctx.fillStyle = '#A88C7D';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-125, 0);
    ctx.lineTo(-34, -148);
    ctx.lineTo(34, -148);
    ctx.lineTo(125, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FF9F68';
    ctx.beginPath();
    ctx.ellipse(0, -148, 34, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Rolling hills & lush ground
    ctx.fillStyle = '#95D5B2';
    ctx.beginPath();
    ctx.moveTo(-120, 430);
    ctx.quadraticCurveTo(260, 320, 620, 405);
    ctx.quadraticCurveTo(960, 330, LOGICAL_W + 120, 420);
    ctx.lineTo(LOGICAL_W + 120, LOGICAL_H + 80);
    ctx.lineTo(-120, LOGICAL_H + 80);
    ctx.closePath();
    ctx.fill();

    fillFullGround(ctx, 432, '#52B788', '#2D6A4F');

    // Decorative ferns behind dino stage
    for (const [fx, fy, sc] of [
      [345, 456, 1.05],
      [765, 460, 1.15],
      [255, 476, 0.85],
    ]) {
      ctx.save();
      ctx.translate(fx, fy);
      ctx.scale(sc, sc);
      ctx.fillStyle = '#2D6A4F';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      for (const ang of [-0.85, -0.35, 0.25, 0.78]) {
        ctx.save();
        ctx.rotate(ang + Math.sin(time * 1.4 + fx) * 0.04);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-14, -36, 0, -68);
        ctx.quadraticCurveTo(14, -36, 0, 0);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // Ambient pterodactyl flying with surprise berry/chili
    const pteroY = 176 + Math.sin(time * 2.1) * 14;
    ctx.save();
    ctx.translate(this.pteroX, pteroY);
    ctx.scale(this.pteroDir, 1);
    drawPterodactyl(ctx, 0, 0, 0.76, time, this.pteroCarry);
    ctx.restore();

    // Giant cozy nest pad beneath dino
    ctx.save();
    ctx.translate(this.dinoX, this.dinoY + 56);
    ctx.fillStyle = '#C98E4B';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 146, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E8BE7A';
    ctx.beginPath();
    ctx.ellipse(0, -6, 118, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Hatchable egg or active dinosaur!
    const shakeX = this.shakeTimer > 0 ? Math.sin(time * 42) * 10 : 0;
    const hatched = this.isHatched(partner.species);
    if (!hatched) {
      const cracks = this.crackMap.get(partner.species) ?? 0;
      const wobble = Math.sin(time * (4 + cracks * 4)) * (0.04 + cracks * 0.05);
      ctx.save();
      ctx.translate(this.dinoX, this.dinoY + 12 - this.dinoBounce);
      ctx.rotate(wobble);
      drawDinoEgg(ctx, 0, 0, 1.45, cracks, spec.color);
      ctx.restore();

      drawRoundedCard(ctx, this.dinoX - 118, this.dinoY - 122, 236, 52, 22, '#FFF9EE', INK, 4);
      drawCrispText(ctx, `Chạm ${3 - cracks} cái để nở!`, this.dinoX, this.dinoY - 96, {
        size: 22,
        weight: 700,
        font: FONT_DISPLAY,
        color: '#D97757',
      });
    } else {
      drawDinoSpecies(
        ctx,
        partner.species,
        this.dinoX + shakeX,
        this.dinoY - 8,
        this.getDinoScale(),
        time,
        this.dinoBounce,
        {
          hat: partner.hat,
          shades: partner.shades,
          dirty: !partner.clean,
          happy: this.dinoHappyTimer > 0,
          spicy: this.spicyTimer > 0,
          color: spec.color,
        }
      );

      // Growth & Diet pill under nest
      drawRoundedCard(ctx, this.dinoX - 160, 522, 320, 44, 20, '#FFFDF7', INK, 4);
      const dietTxt = spec.diet === 'carnivore' ? 'Ăn Thịt' : 'Ăn Cỏ';
      const stageTxt = partner.growth === 1 ? 'Bé' : partner.growth === 2 ? 'Lớn' : 'Siêu To';
      drawCrispText(ctx, `${spec.shortName} • ${dietTxt} • ${stageTxt}`, this.dinoX, 544, {
        size: 18,
        weight: 700,
        font: FONT_BODY,
        color: INK,
      });

      // Educational Craving Thought Bubble (diet + counting!)
      const bx = 308;
      const by = 228;
      ctx.save();
      ctx.fillStyle = '#FFFDF7';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      roundRectPath(ctx, bx - 92, by - 58, 184, 114, 30);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(bx + 76, by + 62, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(bx + 102, by + 84, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      drawDinoFoodItem(ctx, this.cravingFood, bx - 30, by - 6, 1.15);
      drawCrispText(ctx, `x${this.cravingTarget - this.cravingDone}`, bx + 42, by - 10, {
        size: 32,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#EF476F',
      });
      // Progress dots
      for (let i = 0; i < this.cravingTarget; i++) {
        ctx.fillStyle = i < this.cravingDone ? '#6BCB77' : '#E6E1D6';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bx - (this.cravingTarget - 1) * 14 + i * 28, by + 35, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Dirty mud warning badge
    if (hatched && !partner.clean) {
      drawRoundedCard(ctx, this.dinoX - 110, 174, 220, 44, 18, '#FFE3A9', INK, 4);
      drawCrispText(ctx, 'Bị dính bùn! Tắm nha!', this.dinoX, 196, {
        size: 18,
        weight: 700,
        font: FONT_DISPLAY,
        color: '#8D493A',
      });
    }

    // Re-hatch button
    const hr = this.getHatchResetRect();
    drawRoundedCard(ctx, hr.x, hr.y, hr.w, hr.h, 18, '#FFF3D6', INK, 4);
    drawCrispText(ctx, hatched ? 'Ấp Trứng Mới' : 'Đang Ấp...', hr.x + hr.w * 0.5, hr.y + 23, {
      size: 17,
      weight: 700,
      font: FONT_DISPLAY,
      color: '#9E611E',
    });

    // Left vertical species selector (5 cards above Bibo)
    DINO_SPECIES.forEach((s, idx) => {
      const r = this.getSpeciesCardRect(idx);
      const active = partner.species === s.id;
      drawRoundedCard(
        ctx,
        r.x,
        r.y,
        r.w,
        r.h,
        18,
        active ? '#FFE9A8' : '#FFFDF7',
        active ? '#FF9F1C' : INK,
        4
      );
      if (active) {
        ctx.strokeStyle = '#FF9F1C';
        ctx.lineWidth = 4;
        roundRectPath(ctx, r.x, r.y, r.w, r.h, 18);
        ctx.stroke();
      }
      if (this.isHatched(s.id)) {
        drawDinoSpecies(ctx, s.id, r.x + r.w * 0.5 - 2, r.y + 34, 0.52, time, 0, {
          color: s.color,
        });
      } else {
        drawDinoEgg(ctx, r.x + r.w * 0.5, r.y + 33, 0.5, this.crackMap.get(s.id) ?? 0, s.color);
      }
      drawCrispText(ctx, s.shortName, r.x + r.w * 0.5, r.y + 70, {
        size: 13,
        weight: 700,
        font: FONT_BODY,
        color: INK,
      });
    });

    // Right Wardrobe & Shower Panel (below global Level pill y=78..116)
    drawRoundedCard(ctx, 1004, 132, 254, 434, 24, '#FFFDF7', INK, 5);
    drawCrispText(ctx, 'Tủ Đồ & Tắm Bọt', 1131, 156, {
      size: 19,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#7D5A38',
    });

    HAT_CHOICES.forEach((h, idx) => {
      const r = this.getHatRect(idx);
      const active = partner.hat === h.id;
      drawRoundedCard(ctx, r.x, r.y, r.w, r.h, 16, active ? '#FFE299' : '#F3EFE6', INK, 3);
      drawFunnyHat(ctx, h.id, r.x + r.w * 0.5, r.y + 34, 0.72, time);
      drawCrispText(ctx, h.label, r.x + r.w * 0.5, r.y + 52, {
        size: 12,
        weight: 700,
        font: FONT_BODY,
        color: INK,
      });
    });

    const sr = this.getShadesRect();
    drawRoundedCard(ctx, sr.x, sr.y, sr.w, sr.h, 16, partner.shades ? '#B8E8FC' : '#F3EFE6', INK, 3);
    drawSillyShades(ctx, sr.x + sr.w * 0.5, sr.y + 26, 0.92);
    drawCrispText(ctx, 'Kính Ngầu', sr.x + sr.w * 0.5, sr.y + 50, {
      size: 12,
      weight: 700,
      font: FONT_BODY,
      color: INK,
    });

    const sh = this.getShowerRect();
    drawRoundedCard(ctx, sh.x, sh.y, sh.w, sh.h, 18, partner.clean ? '#D8F3FF' : '#74C0FC', INK, 4);
    drawCrispText(
      ctx,
      partner.clean ? 'Tắm Bọt Xà Phòng' : 'Tắm Sạch Ngay!',
      sh.x + sh.w * 0.5,
      sh.y + 33,
      {
        size: 18,
        weight: 800,
        font: FONT_DISPLAY,
        color: partner.clean ? '#1864AB' : '#FFFDF7',
      }
    );

    const go = this.getAdventureBtnRect();
    drawRoundedCard(ctx, go.x, go.y, go.w, go.h, 22, '#52B788', INK, 5);
    drawCrispText(ctx, 'ĐI PHIÊU LƯU!', go.x + go.w * 0.5, go.y + 38, {
      size: 22,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#FFFDF7',
    });

    // Bottom Food Picnic Tray (7 foods)
    drawRoundedCard(ctx, 118, 580, 1144, 124, 24, '#FFF8E8', INK, 5);
    DINO_FOODS.forEach((f, idx) => {
      const r = this.getFoodCardRect(idx);
      const isTarget = hatched && f.id === this.cravingFood;
      drawRoundedCard(
        ctx,
        r.x,
        r.y,
        r.w,
        r.h,
        18,
        isTarget ? '#FFE9A8' : '#FFFDF7',
        isTarget ? '#FF9F1C' : INK,
        3
      );
      if (isTarget) {
        ctx.strokeStyle = '#FF9F1C';
        ctx.lineWidth = 3.5;
        roundRectPath(ctx, r.x, r.y, r.w, r.h, 18);
        ctx.stroke();
      }
      drawDinoFoodItem(ctx, f.id, r.x + r.w * 0.5, r.y + 38, 1.08);
      drawCrispText(ctx, f.label, r.x + r.w * 0.5, r.y + 78, {
        size: 15,
        weight: 700,
        font: FONT_BODY,
        color: INK,
      });
      const tag =
        f.dietTag === 'herbivore' ? 'Ăn cỏ' : f.dietTag === 'carnivore' ? 'Ăn thịt' : 'Vui nhộn';
      drawCrispText(ctx, tag, r.x + r.w * 0.5, r.y + 94, {
        size: 12,
        weight: 700,
        font: FONT_BODY,
        color: f.dietTag === 'herbivore' ? '#2D6A4F' : f.dietTag === 'carnivore' ? '#B54836' : '#7B2CBF',
      });
    });

    // Flying tossed foods
    for (const tf of this.tossingFoods) {
      const x = tf.startX + (tf.targetX - tf.startX) * tf.t;
      const y =
        tf.startY + (tf.targetY - tf.startY) * tf.t - Math.sin(tf.t * Math.PI) * 140;
      drawDinoFoodItem(ctx, tf.foodId, x, y, 1.25);
    }

    // Active dragged food
    if (this.draggingFood) {
      drawDinoFoodItem(ctx, this.draggingFood, this.dragPos.x, this.dragPos.y, 1.45);
    }

    // Shower head cloud when scrubbing
    if (this.showerActive || this.showerTimer > 0) {
      ctx.save();
      ctx.translate(this.showerPos.x, this.showerPos.y);
      ctx.fillStyle = '#74C0FC';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      roundRectPath(ctx, -38, -16, 76, 26, 12);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  onPointerDown(ev: PointerEventData): void {
    // 1. Species selector
    for (let i = 0; i < DINO_SPECIES.length; i++) {
      const r = this.getSpeciesCardRect(i);
      if (ev.x >= r.x && ev.x <= r.x + r.w && ev.y >= r.y && ev.y <= r.y + r.h) {
        this.selectSpecies(DINO_SPECIES[i].id);
        return;
      }
    }

    // 2. Re-hatch button
    const hr = this.getHatchResetRect();
    if (ev.x >= hr.x && ev.x <= hr.x + hr.w && ev.y >= hr.y && ev.y <= hr.y + hr.h) {
      const sp = this.getPartner().species;
      this.hatchedMap.set(sp, false);
      this.crackMap.set(sp, 0);
      soundEngine.playPop();
      narration.speak('Chạm 3 cái vào quả trứng để ấp lại nha!', { priority: 'chatter' });
      return;
    }

    // 3. Go Adventure CTA
    const go = this.getAdventureBtnRect();
    if (ev.x >= go.x && ev.x <= go.x + go.w && ev.y >= go.y && ev.y <= go.y + go.h) {
      soundEngine.playRocketLaunch();
      this.onGoAdventure();
      return;
    }

    // 4. Hat buttons
    for (let i = 0; i < HAT_CHOICES.length; i++) {
      const r = this.getHatRect(i);
      if (ev.x >= r.x && ev.x <= r.x + r.w && ev.y >= r.y && ev.y <= r.y + r.h) {
        const partner = this.getPartner();
        const nextHat = partner.hat === HAT_CHOICES[i].id ? 'none' : HAT_CHOICES[i].id;
        this.onPartnerChange({ ...partner, hat: nextHat });
        soundEngine.playSnap();
        this.dinoBounce = 18;
        return;
      }
    }

    // 5. Shades toggle
    const sr = this.getShadesRect();
    if (ev.x >= sr.x && ev.x <= sr.x + sr.w && ev.y >= sr.y && ev.y <= sr.y + sr.h) {
      const partner = this.getPartner();
      this.onPartnerChange({ ...partner, shades: !partner.shades });
      soundEngine.playSnap();
      this.dinoBounce = 18;
      return;
    }

    // 6. Bubble Shower button (activates shower + washes dino clean!)
    const sh = this.getShowerRect();
    if (ev.x >= sh.x && ev.x <= sh.x + sh.w && ev.y >= sh.y && ev.y <= sh.y + sh.h) {
      this.showerActive = true;
      this.showerTimer = 1.6;
      this.showerPos = { x: this.dinoX, y: this.dinoY - 120 };
      soundEngine.playWashFoam();
      const partner = this.getPartner();
      if (!partner.clean) {
        this.onPartnerChange({ ...partner, clean: true });
        this.app.particles.burstStars(this.dinoX, this.dinoY - 30, 14);
        narration.speak('Thơm tho sạch bong kin kít!', { priority: 'chatter' });
      }
      return;
    }

    // 7. Food cards (drag OR tap-to-toss!)
    for (let i = 0; i < DINO_FOODS.length; i++) {
      const r = this.getFoodCardRect(i);
      if (ev.x >= r.x && ev.x <= r.x + r.w && ev.y >= r.y && ev.y <= r.y + r.h) {
        this.draggingFood = DINO_FOODS[i].id;
        this.dragPos = { x: ev.x, y: ev.y };
        this.dragStart = { x: ev.x, y: ev.y };
        soundEngine.playPop();
        return;
      }
    }

    // 8. Pterodactyl tap
    const pteroY = 176;
    if (this.pteroCarry && Math.hypot(ev.x - this.pteroX, ev.y - pteroY) < 66) {
      const drop: DinoFoodId = this.pteroCarry === 'chili' ? 'chili' : 'apple';
      this.pteroCarry = null;
      this.pteroRespawn = 7;
      soundEngine.playPterodactylCry();
      this.tossingFoods.push({
        foodId: drop,
        startX: this.pteroX,
        startY: pteroY + 28,
        targetX: this.dinoX + 20,
        targetY: this.dinoY - 24,
        t: 0,
      });
      return;
    }

    // 9. Volcano tap
    if (Math.hypot(ev.x - 820, ev.y - 340) < 95) {
      this.volcanoBounce = 18;
      soundEngine.playPartyHorn();
      this.app.particles.burstStars(820, 260, 18);
      narration.speak('Bùm! Phun sao lấp lánh!', { clipId: 'dino_volcano', priority: 'chatter' });
      return;
    }

    // 10. Dino / Egg tap
    if (Math.hypot(ev.x - this.dinoX, ev.y - this.dinoY) < 120) {
      if (!this.isHatched(this.getPartner().species)) {
        this.tapEgg();
        return;
      }
      this.tickleCount += 1;
      this.dinoBounce = 30;
      this.dinoHappyTimer = 1.2;
      if (this.tickleCount >= 3) {
        this.tickleCount = 0;
        soundEngine.playSneeze();
        this.app.particles.burstConfetti(this.dinoX + 45, this.dinoY - 28, 20);
        narration.speak('Hắt xì! Bắn sao khắp nơi!', { priority: 'chatter' });
      } else {
        soundEngine.playGiggle();
      }
    }
  }

  onPointerMove(ev: PointerEventData): void {
    if (this.draggingFood) {
      this.dragPos = { x: ev.x, y: ev.y };
    } else if (this.showerActive) {
      this.showerPos = { x: ev.x, y: ev.y - 40 };
    }
  }

  onPointerUp(ev: PointerEventData): void {
    if (this.draggingFood) {
      const foodId = this.draggingFood;
      this.draggingFood = null;
      const dist = Math.hypot(ev.x - this.dragStart.x, ev.y - this.dragStart.y);
      const nearDino = Math.hypot(ev.x - this.dinoX, ev.y - this.dinoY) < 175;
      if (nearDino) {
        this.applyFoodToDino(foodId);
      } else if (dist < 24) {
        // Effortless tap-to-toss for younger kids!
        this.tossingFoods.push({
          foodId,
          startX: ev.x,
          startY: ev.y,
          targetX: this.dinoX + 18,
          targetY: this.dinoY - 22,
          t: 0,
        });
      }
    }
    this.showerActive = false;
  }
}
