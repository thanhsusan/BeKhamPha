import { GameApp, PointerEventData } from '../engine/appShell';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import { DifficultyLevel, store } from '../state/store';
import { VIETNAMESE_LETTERS } from '../data/vietnameseLetters';
import {
  ALL_WORD_TRAINS,
  WordTrainSpec,
  generateMonsterRound,
  generateWordCrateOptions,
  generateWordTrainPool,
} from '../data/letterWorldData';
import {
  AddSubTask,
  BalanceTask,
  CountTask,
  generateAddSubTask,
  generateBalanceTask,
  generateCountTask,
  numberToVi,
} from '../data/mathLogicData';
import {
  CLINIC_AILMENTS,
  CLINIC_TOOLS,
  ClinicAilmentId,
  ClinicToolId,
  DINO_FOODS,
  DinoFoodId,
  DinoSpeciesId,
  getDinoSpecies,
  isFoodFavoriteForSpecies,
} from '../data/dinoWorldData';
import { BONDING_CARDS } from '../data/familyData';
import { QUEST_VOICE_MAP, QuestKind, AdventureSave } from './adventureData';
import { drawLetterArt } from '../graphics/letterArt';
import { drawHeartPath, drawStarPath } from '../engine/particles';
import {
  FONT_BODY,
  FONT_DISPLAY,
  INK,
  drawAlphabetMonster,
  drawAmberXray,
  drawClinicTool,
  drawCrispText,
  drawCustomVehicle,
  drawDinoEgg,
  drawDinoFoodItem,
  drawDinoSpecies,
  drawFamilyMember,
  drawLetterCookie,
  drawMagicBroom,
  drawRoundedCard,
  drawRubberDuck,
  drawSoupPot,
  drawSurpriseMole,
  drawWordTrainCar,
  drawWordTrainLocomotive,
  roundRectPath,
} from '../graphics/painter';

interface DragItem {
  kind: 'food' | 'cookie' | 'crate' | 'tool';
  id: string;
  idx: number;
  x: number;
  y: number;
}

interface FossilTile {
  idx: number;
  x: number;
  y: number;
  w: number;
  h: number;
  sand: number; // 1 = fully covered, 0 = clean
  kind: 'pair' | 'mole' | 'broom';
  pairId: string;
  flipped: boolean;
  matched: boolean;
  surpriseUsed: boolean;
  bounce: number;
}

interface FireSpot {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  extinguished: boolean;
  flickerOffset: number;
}

interface WaterDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

const SPEAKER_X = 1094;
const SPEAKER_Y = 172;
const SPEAKER_R = 26;

export class AdventureQuestController {
  private activeKind: QuestKind | null = null;
  private level: DifficultyLevel = 1;
  private app!: GameApp;
  private onComplete: (kind: QuestKind) => void;
  private completeDelay = 0;
  private completedTriggered = false;
  private drag: DragItem | null = null;
  private roundDone = 0;
  private roundNeed = 1;
  private animTime = 0;

  // 1. dino_feed
  private feedSpecies: DinoSpeciesId = 'trex';
  private feedOptions: DinoFoodId[] = ['fern', 'apple', 'meat', 'fish', 'chili'];
  private feedHearts = 0;
  private feedNeed = 2;
  private feedMood: 'idle' | 'happy' | 'spicy' | 'mismatch' = 'idle';
  private feedMoodTimer = 0;

  // 2. letter_gate
  private lgTargetIdx = 0;
  private lgCookies: number[] = [];
  private lgBonusKind: 'duck' | 'chili' = 'duck';
  private lgMonsterMood: 'idle' | 'happy' | 'sour' | 'spicy' = 'idle';
  private lgMonsterTimer = 0;
  private lgMouthOpen = 0.25;

  // 3. math_bridge
  private mbCountTask: CountTask | null = null;
  private mbAddSubTask: AddSubTask | null = null;
  private mbCountedSet = new Set<number>();
  private mbPoppedSet = new Set<number>();
  private mbItemBounces: number[] = [];

  // 4. fossil_dig
  private fdTiles: FossilTile[] = [];
  private fdFirstFlip: number | null = null;
  private fdLockTimer = 0;
  private fdPairMatched = 0;
  private fdPairTotal = 2;
  private fdSwiping = false;
  private fdBroomAnim = 0;

  // 5. fire_rescue
  private frFires: FireSpot[] = [];
  private frDrops: WaterDrop[] = [];
  private frSpraying = false;
  private frTargetX = 680;
  private frTargetY = 470;
  private frSpawnTimer = 0;
  private frDuckBounce = 0;

  // 6. word_train
  private wtPuzzle: WordTrainSpec = ALL_WORD_TRAINS[0];
  private wtFilled: Array<string | null> = [];
  private wtCrates: Array<{ ch: string; used: boolean; x: number; y: number }> = [];
  private wtTrainOffsetX = 0;
  private wtDeparting = false;

  // 7. dino_clinic
  private dcSpecies: DinoSpeciesId = 'trex';
  private dcAilments: ClinicAilmentId[] = [];
  private dcCured = new Set<ClinicAilmentId>();
  private dcSelectedTool: ClinicToolId | null = null;
  private dcXrayRevealTimer = 0;
  private dcDuckPop = 0;
  private dcDinoBounce = 0;

  // 8. math_balance
  private blTask: BalanceTask = { target: 4, weights: [1, 2, 2, 3, 1] };
  private blPlacedIdx: number[] = [];
  private blAngle = -0.18;
  private blAngVel = 0;
  private blBalancedTimer = 0;

  // 9. family_camp
  private fcCardIdx = 0;
  private fcStirAngle = 0;
  private fcSoupHearts = 0;

  constructor(onComplete: (kind: QuestKind) => void) {
    this.onComplete = onComplete;
  }

  getActiveKind(): QuestKind | null {
    return this.activeKind;
  }

  isActive(): boolean {
    return this.activeKind !== null;
  }

  startQuest(kind: QuestKind, level: DifficultyLevel, app: GameApp, save: AdventureSave): void {
    this.activeKind = kind;
    this.level = level;
    this.app = app;
    this.completeDelay = 0;
    this.completedTriggered = false;
    this.drag = null;
    this.roundDone = 0;
    this.roundNeed = 1;
    this.animTime = 0;

    const meta = QUEST_VOICE_MAP[kind];
    narration.speak(meta.text, { clipId: meta.clipId, priority: 'intro' });

    if (kind === 'dino_feed') {
      const pool: DinoSpeciesId[] = ['trex', 'longneck', 'triceratops', 'stego', 'ankylo'];
      this.feedSpecies = pool[Math.floor(Math.random() * pool.length)];
      this.feedOptions = ['fern', 'apple', 'meat', 'fish', 'chili'];
      this.feedHearts = 0;
      this.feedNeed = level + 1;
      this.feedMood = 'idle';
      this.feedMoodTimer = 0;
    } else if (kind === 'letter_gate') {
      this.roundNeed = level === 1 ? 2 : 3;
      this.setupLetterGateRound();
    } else if (kind === 'math_bridge') {
      this.roundNeed = 2;
      this.setupMathBridgeRound();
    } else if (kind === 'fossil_dig') {
      this.setupFossilDig();
    } else if (kind === 'fire_rescue') {
      this.setupFireRescue();
    } else if (kind === 'word_train') {
      this.roundNeed = level === 1 ? 1 : 2;
      this.setupWordTrainRound();
    } else if (kind === 'dino_clinic') {
      this.setupDinoClinic(save.dino);
    } else if (kind === 'math_balance') {
      this.roundNeed = level === 1 ? 1 : 2;
      this.setupMathBalanceRound();
    } else if (kind === 'family_camp') {
      this.fcCardIdx = save.tripsCompleted % BONDING_CARDS.length;
      this.fcStirAngle = 0;
      this.fcSoupHearts = 0;
      const card = BONDING_CARDS[this.fcCardIdx];
      window.setTimeout(() => {
        if (this.activeKind === 'family_camp' && !this.completedTriggered) {
          narration.speak(card.prompt, {
            clipId: `bonding_${this.fcCardIdx}`,
            priority: 'intro',
          });
        }
      }, 2600);
    }
  }

  cancel(): void {
    this.activeKind = null;
    this.drag = null;
    this.frSpraying = false;
    this.fdSwiping = false;
  }

  getRepeatInfo(): { text: string; clipId?: string } {
    if (!this.activeKind) return { text: 'Mình lên đường thôi con!' };
    if (this.activeKind === 'letter_gate') {
      const e = VIETNAMESE_LETTERS[this.lgTargetIdx];
      return { text: `Tìm bánh chữ ${e.spokenName} cho Măm Măm nha!`, clipId: `letter_${this.lgTargetIdx}` };
    }
    if (this.activeKind === 'word_train') {
      return { text: `Ghép từ: ${this.wtPuzzle.spokenWord}`, clipId: this.wtPuzzle.clipId };
    }
    if (this.activeKind === 'family_camp') {
      return { text: BONDING_CARDS[this.fcCardIdx].prompt, clipId: `bonding_${this.fcCardIdx}` };
    }
    const meta = QUEST_VOICE_MAP[this.activeKind];
    return { text: meta.text, clipId: meta.clipId };
  }

  private replayQuestPrompt(): void {
    const info = this.getRepeatInfo();
    soundEngine.playPop(1.2);
    narration.speak(info.text, { clipId: info.clipId, interrupt: true, priority: 'essential' });
  }

  private finishQuestWithDelay(delay = 1.05): void {
    if (this.completedTriggered) return;
    this.completedTriggered = true;
    this.completeDelay = delay;
    if (this.activeKind) {
      const meta = QUEST_VOICE_MAP[this.activeKind];
      const stars = this.activeKind === 'family_camp' ? 3 : 1;
      store.recordWorldWin(meta.starWorld, stars);
    }
    this.app.particles.burstConfetti(640, 300, 36);
    soundEngine.playPartyHorn();
  }

  private setupLetterGateRound(): void {
    const idx = Math.floor(Math.random() * VIETNAMESE_LETTERS.length);
    const round = generateMonsterRound(idx, this.level);
    this.lgTargetIdx = round.targetIdx;
    this.lgCookies = round.cookieIndices;
    this.lgBonusKind = round.bonusKind;
    this.lgMonsterMood = 'idle';
    this.lgMonsterTimer = 0;
    this.lgMouthOpen = 0.25;
  }

  private setupMathBridgeRound(): void {
    const age = store.getState().ageGroup;
    this.mbCountedSet.clear();
    this.mbPoppedSet.clear();
    if (this.level === 1) {
      this.mbCountTask = generateCountTask(age, 1);
      this.mbAddSubTask = null;
      this.mbItemBounces = new Array(this.mbCountTask.count).fill(0);
    } else {
      this.mbCountTask = null;
      this.mbAddSubTask = generateAddSubTask(age, this.level);
      const total =
        this.mbAddSubTask.op === '+'
          ? this.mbAddSubTask.a + this.mbAddSubTask.b
          : this.mbAddSubTask.a;
      this.mbItemBounces = new Array(total).fill(0);
    }
  }

  private setupFossilDig(): void {
    const cols = this.level === 1 ? 2 : this.level === 2 ? 3 : 4;
    const rows = 2;
    const pairCount = this.level === 1 ? 2 : 3;
    const pool = ['dino', 'car', 'rocket', 'duck', 'egg', 'star'];
    const picked = pool.slice(0, pairCount);
    const deck: Array<{ kind: 'pair' | 'mole' | 'broom'; pairId: string }> = [];
    for (const pid of picked) {
      deck.push({ kind: 'pair', pairId: pid });
      deck.push({ kind: 'pair', pairId: pid });
    }
    if (this.level === 3) {
      deck.push({ kind: 'mole', pairId: 'mole' });
      deck.push({ kind: 'broom', pairId: 'broom' });
    }
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }

    const tileW = cols === 4 ? 176 : cols === 3 ? 210 : 230;
    const tileH = 172;
    const gap = 24;
    const totalW = cols * tileW + (cols - 1) * gap;
    const startX = 640 - totalW * 0.5;
    const startY = 236;

    this.fdTiles = deck.map((item, idx) => {
      const c = idx % cols;
      const r = Math.floor(idx / cols);
      return {
        idx,
        x: startX + c * (tileW + gap),
        y: startY + r * (tileH + gap),
        w: tileW,
        h: tileH,
        sand: 1,
        kind: item.kind,
        pairId: item.pairId,
        flipped: false,
        matched: false,
        surpriseUsed: false,
        bounce: 0,
      };
    });
    this.fdFirstFlip = null;
    this.fdLockTimer = 0;
    this.fdPairMatched = 0;
    this.fdPairTotal = pairCount;
    this.fdSwiping = false;
    this.fdBroomAnim = 0;
  }

  private setupFireRescue(): void {
    const count = this.level + 1;
    this.frFires = [];
    const startX = 560;
    const span = count === 2 ? 280 : count === 3 ? 340 : 410;
    for (let i = 0; i < count; i++) {
      this.frFires.push({
        x: startX + (count === 1 ? 0 : (i / (count - 1)) * span),
        y: 506 - (i % 2) * 18,
        hp: 1.0,
        maxHp: 1.0,
        extinguished: false,
        flickerOffset: i * 1.9,
      });
    }
    this.frDrops = [];
    this.frSpraying = false;
    this.frSpawnTimer = 0;
    this.frDuckBounce = 0;
  }

  private setupWordTrainRound(): void {
    const pool = generateWordTrainPool(this.level, store.getState().ageGroup);
    const chosen = pool[Math.floor(Math.random() * pool.length)] ?? ALL_WORD_TRAINS[0];
    this.wtPuzzle = chosen;
    this.wtFilled = chosen.letters.map(() => null);
    const opts = generateWordCrateOptions(chosen, this.level);
    const totalW = opts.length * 98 + (opts.length - 1) * 18;
    const startX = 640 - totalW * 0.5;
    this.wtCrates = opts.map((ch, idx) => ({
      ch,
      used: false,
      x: startX + idx * 116,
      y: 556,
    }));
    this.wtTrainOffsetX = 0;
    this.wtDeparting = false;
  }

  private setupDinoClinic(defaultSpecies: DinoSpeciesId): void {
    const pool: ClinicAilmentId[] = ['xray_duck', 'tooth', 'fever', 'scrape', 'thorn'];
    const picked: ClinicAilmentId[] = [];
    if (this.level >= 2) picked.push('xray_duck');
    while (picked.length < this.level) {
      const cand = pool[Math.floor(Math.random() * pool.length)];
      if (!picked.includes(cand)) picked.push(cand);
    }
    this.dcSpecies = defaultSpecies;
    this.dcAilments = picked;
    this.dcCured.clear();
    this.dcSelectedTool = null;
    this.dcXrayRevealTimer = 0;
    this.dcDuckPop = 0;
    this.dcDinoBounce = 0;
  }

  private setupMathBalanceRound(): void {
    this.blTask = generateBalanceTask(store.getState().ageGroup, this.level);
    this.blPlacedIdx = [];
    this.blAngle = -0.22;
    this.blAngVel = 0;
    this.blBalancedTimer = 0;
  }

  update(dt: number): void {
    if (!this.activeKind) return;
    this.animTime += dt;

    if (this.completedTriggered) {
      this.completeDelay -= dt;
      if (this.activeKind === 'word_train' && this.wtDeparting) {
        this.wtTrainOffsetX += dt * 420;
      }
      if (this.completeDelay <= 0) {
        const doneKind = this.activeKind;
        this.activeKind = null;
        this.drag = null;
        this.onComplete(doneKind);
      }
      return;
    }

    if (this.activeKind === 'dino_feed') {
      if (this.feedMoodTimer > 0) {
        this.feedMoodTimer -= dt;
        if (this.feedMoodTimer <= 0) this.feedMood = 'idle';
      }
    } else if (this.activeKind === 'letter_gate') {
      if (this.lgMonsterTimer > 0) {
        this.lgMonsterTimer -= dt;
        if (this.lgMonsterTimer <= 0) this.lgMonsterMood = 'idle';
      }
      const nearMouth = this.drag && Math.hypot(this.drag.x - 640, this.drag.y - 340) < 220;
      const targetMouth = nearMouth ? 0.92 : 0.25 + Math.sin(this.animTime * 3) * 0.08;
      this.lgMouthOpen += (targetMouth - this.lgMouthOpen) * Math.min(1, dt * 10);
    } else if (this.activeKind === 'math_bridge') {
      for (let i = 0; i < this.mbItemBounces.length; i++) {
        if (this.mbItemBounces[i] > 0) this.mbItemBounces[i] = Math.max(0, this.mbItemBounces[i] - dt * 3.5);
      }
    } else if (this.activeKind === 'fossil_dig') {
      if (this.fdLockTimer > 0) {
        this.fdLockTimer -= dt;
        if (this.fdLockTimer <= 0) {
          for (const t of this.fdTiles) {
            if (!t.matched && t.kind === 'pair') t.flipped = false;
          }
          this.fdFirstFlip = null;
        }
      }
      for (const t of this.fdTiles) {
        if (t.bounce > 0) t.bounce = Math.max(0, t.bounce - dt * 3.2);
      }
      if (this.fdBroomAnim > 0) this.fdBroomAnim = Math.max(0, this.fdBroomAnim - dt * 1.4);
    } else if (this.activeKind === 'fire_rescue') {
      if (this.frDuckBounce > 0) this.frDuckBounce = Math.max(0, this.frDuckBounce - dt * 3.4);
      if (this.frSpraying) {
        this.frSpawnTimer -= dt;
        if (this.frSpawnTimer <= 0) {
          this.frSpawnTimer = 0.032;
          const startX = 290;
          const startY = 486;
          const dx = Math.max(80, this.frTargetX - startX);
          const flightT = Math.min(0.68, Math.max(0.32, dx / 760));
          const vx = dx / flightT;
          const g = 780;
          const vy = (this.frTargetY - startY - 0.5 * g * flightT * flightT) / flightT;
          this.frDrops.push({
            x: startX,
            y: startY,
            vx: vx + (Math.random() - 0.5) * 34,
            vy: vy + (Math.random() - 0.5) * 26,
            life: 0.9,
          });
          soundEngine.playSplash();
        }
      }

      for (let i = this.frDrops.length - 1; i >= 0; i--) {
        const d = this.frDrops[i];
        d.vy += 780 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.life -= dt;
        let hit = false;
        for (const f of this.frFires) {
          if (!f.extinguished && Math.hypot(d.x - f.x, d.y - (f.y - 24)) < 54) {
            f.hp = Math.max(0, f.hp - dt * 1.55 - 0.045);
            this.app.particles.emitSmoke(f.x, f.y - 40);
            if (f.hp <= 0) {
              f.extinguished = true;
              soundEngine.playBubble();
              this.app.particles.burstStars(f.x, f.y - 28, 12);
              this.frDuckBounce = 1;
            }
            hit = true;
            break;
          }
        }
        if (hit || d.life <= 0 || d.y > 610) {
          this.frDrops.splice(i, 1);
        }
      }

      if (this.frFires.length > 0 && this.frFires.every((f) => f.extinguished)) {
        void narration.celebrate('Dập tắt lửa rồi! Giỏi quá trời!', 'praise', 'town_fire_done');
        this.finishQuestWithDelay(1.1);
      }
    } else if (this.activeKind === 'dino_clinic') {
      if (this.dcXrayRevealTimer > 0) this.dcXrayRevealTimer = Math.max(0, this.dcXrayRevealTimer - dt);
      if (this.dcDuckPop > 0) this.dcDuckPop = Math.max(0, this.dcDuckPop - dt * 1.2);
      if (this.dcDinoBounce > 0) this.dcDinoBounce = Math.max(0, this.dcDinoBounce - dt * 3.0);
    } else if (this.activeKind === 'math_balance') {
      const rightSum = this.getBalanceRightSum();
      const diff = rightSum - this.blTask.target;
      const targetAngle = Math.max(-0.26, Math.min(0.26, diff * 0.075));
      const spring = (targetAngle - this.blAngle) * 28;
      this.blAngVel = (this.blAngVel + spring * dt) * Math.max(0, 1 - dt * 6.5);
      this.blAngle += this.blAngVel * dt;

      if (rightSum === this.blTask.target) {
        this.blBalancedTimer += dt;
        if (this.blBalancedTimer >= 0.45) {
          this.roundDone += 1;
          this.app.particles.burstStars(640, 310, 18);
          if (this.roundDone >= this.roundNeed) {
            void narration.celebrate('Cân bằng rồi! Giỏi quá!', 'math_good', 'math_balance_done');
            this.finishQuestWithDelay(1.0);
          } else {
            soundEngine.playSuccessFanfare();
            this.setupMathBalanceRound();
          }
        }
      } else {
        this.blBalancedTimer = 0;
      }
    } else if (this.activeKind === 'family_camp') {
      this.fcStirAngle += dt * 1.8;
    }
  }

  private getBalanceRightSum(): number {
    return this.blPlacedIdx.reduce((sum, idx) => sum + (this.blTask.weights[idx] ?? 0), 0);
  }

  render(ctx: CanvasRenderingContext2D, save: AdventureSave, time: number): void {
    if (!this.activeKind) return;

    // Soft backdrop dimming so the live world breathes behind the quest frame
    ctx.save();
    ctx.fillStyle = 'rgba(30, 36, 48, 0.34)';
    ctx.fillRect(-160, -100, 1600, 920);
    ctx.restore();

    // Main Quest Stage Card (strictly inside safe zones)
    const meta = QUEST_VOICE_MAP[this.activeKind];
    drawRoundedCard(ctx, 118, 138, 1044, 542, 32, '#FFF9EE', INK, 8);

    // Top banner title + progress dots
    drawCrispText(ctx, meta.title.toUpperCase(), 640, 173, {
      size: 24,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#B54836',
    });

    if (this.roundNeed > 1) {
      for (let i = 0; i < this.roundNeed; i++) {
        ctx.save();
        ctx.translate(182 + i * 34, 173);
        drawStarPath(ctx, 12);
        ctx.fillStyle = i < this.roundDone ? '#FFD166' : '#E8DCC8';
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Yellow replay speaker button (top right of quest card)
    drawRoundedCard(ctx, SPEAKER_X - SPEAKER_R, SPEAKER_Y - SPEAKER_R, SPEAKER_R * 2, SPEAKER_R * 2, 18, '#FFE066', INK, 4);
    ctx.save();
    ctx.translate(SPEAKER_X - 2, SPEAKER_Y);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(-3, -5);
    ctx.lineTo(5, -12);
    ctx.lineTo(5, 12);
    ctx.lineTo(-3, 5);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(6, 0, 7, -0.7, 0.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(6, 0, 12, -0.65, 0.65);
    ctx.stroke();
    ctx.restore();

    // Render specific quest stage
    switch (this.activeKind) {
      case 'dino_feed':
        this.renderDinoFeed(ctx, time);
        break;
      case 'letter_gate':
        this.renderLetterGate(ctx, time);
        break;
      case 'math_bridge':
        this.renderMathBridge(ctx, time);
        break;
      case 'fossil_dig':
        this.renderFossilDig(ctx, time);
        break;
      case 'fire_rescue':
        this.renderFireRescue(ctx, save, time);
        break;
      case 'word_train':
        this.renderWordTrain(ctx, time);
        break;
      case 'dino_clinic':
        this.renderDinoClinic(ctx, save, time);
        break;
      case 'math_balance':
        this.renderMathBalance(ctx, time);
        break;
      case 'family_camp':
        this.renderFamilyCamp(ctx, save, time);
        break;
    }

    // Active dragged item on top
    if (this.drag) {
      if (this.drag.kind === 'food') {
        drawDinoFoodItem(ctx, this.drag.id, this.drag.x, this.drag.y, 1.35);
      } else if (this.drag.kind === 'cookie') {
        const entry = VIETNAMESE_LETTERS[this.drag.idx];
        drawLetterCookie(ctx, this.drag.x, this.drag.y, 44, entry.letter, entry.color, true);
      } else if (this.drag.kind === 'crate') {
        drawRoundedCard(ctx, this.drag.x - 46, this.drag.y - 46, 92, 92, 20, '#FFE599', '#FF9F1C', 5);
        drawCrispText(ctx, this.drag.id, this.drag.x, this.drag.y + 2, {
          size: 46,
          weight: 800,
          font: FONT_DISPLAY,
          color: '#B54836',
        });
      } else if (this.drag.kind === 'tool') {
        drawClinicTool(ctx, this.drag.id, this.drag.x, this.drag.y, 1.35);
      }
    }
  }

  private renderDinoFeed(ctx: CanvasRenderingContext2D, time: number): void {
    const sp = getDinoSpecies(this.feedSpecies);
    drawRoundedCard(ctx, 160, 212, 960, 286, 26, '#E4F7E7', '#74C69D', 4);

    // Heart progress bar
    for (let i = 0; i < this.feedNeed; i++) {
      ctx.save();
      ctx.translate(220 + i * 44, 248);
      drawHeartPath(ctx, 16);
      ctx.fillStyle = i < this.feedHearts ? '#FF595E' : '#DCEAD9';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.restore();
    }

    // Thought bubble showing diet preference (picture-first!)
    drawRoundedCard(ctx, 728, 232, 224, 118, 28, '#FFFDF7', INK, 4);
    drawCrispText(ctx, sp.diet === 'herbivore' ? 'Thích ăn cỏ lá:' : 'Thích ăn thịt cá:', 840, 256, {
      size: 16,
      weight: 800,
      font: FONT_DISPLAY,
      color: sp.diet === 'herbivore' ? '#2A9D8F' : '#D9534F',
    });
    drawDinoFoodItem(ctx, sp.diet === 'herbivore' ? 'fern' : 'meat', 804, 304, 0.92);
    drawDinoFoodItem(ctx, sp.diet === 'herbivore' ? 'apple' : 'fish', 878, 304, 0.92);

    // Hungry dino in center
    const bounce =
      this.feedMood === 'happy'
        ? Math.abs(Math.sin(time * 12)) * 22
        : this.feedMood === 'spicy'
          ? Math.abs(Math.sin(time * 24)) * 18
          : 0;
    const shakeX = this.feedMood === 'mismatch' ? Math.sin(time * 28) * 10 : 0;
    drawDinoSpecies(ctx, this.feedSpecies, 540 + shakeX, 412, 1.05, time, bounce, {
      happy: this.feedMood === 'happy',
      spicy: this.feedMood === 'spicy',
    });

    drawCrispText(ctx, sp.name, 540, 476, {
      size: 20,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });

    // Food tray (5 big illustrated cards)
    this.feedOptions.forEach((foodId, i) => {
      const fx = 212 + i * 176;
      const fy = 520;
      const spec = DINO_FOODS.find((f) => f.id === foodId)!;
      const isDragged = this.drag?.kind === 'food' && this.drag.idx === i;
      if (isDragged) return;
      drawRoundedCard(ctx, fx, fy, 152, 134, 24, '#FFFDF7', spec.color, 5);
      drawDinoFoodItem(ctx, foodId, fx + 76, fy + 56, 1.15);
      drawCrispText(ctx, spec.label, fx + 76, fy + 112, {
        size: 16,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });
    });
  }

  private renderLetterGate(ctx: CanvasRenderingContext2D, time: number): void {
    const entry = VIETNAMESE_LETTERS[this.lgTargetIdx];
    drawRoundedCard(ctx, 160, 210, 960, 286, 26, '#E8F3FF', '#5AA9E6', 4);

    // Rainbow arch bridge behind monster
    const cols = ['#FF595E', '#FFCA3A', '#6BCB77', '#5AA9E6', '#9B7EDE'];
    cols.forEach((c, i) => {
      ctx.save();
      ctx.strokeStyle = c;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(640, 480, 210 - i * 11, Math.PI, 0);
      ctx.stroke();
      ctx.restore();
    });

    // Left target cue card (letter + illustration)
    drawRoundedCard(ctx, 194, 238, 224, 224, 26, '#FFF5D6', '#FF9F1C', 5);
    drawCrispText(ctx, entry.letter, 306, 296, {
      size: 74,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#B54836',
    });
    drawLetterArt(ctx, entry.artKey, 306, 386, 78, time);
    drawCrispText(ctx, entry.word, 306, 444, {
      size: 18,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });

    // Monster guarding bridge center
    drawAlphabetMonster(ctx, 640, 390, 0.96, time, {
      mouthOpen: this.lgMouthOpen,
      mood: this.lgMonsterMood,
      lookX: this.drag ? (this.drag.x - 640) * 0.02 : 0,
      lookY: this.drag ? (this.drag.y - 360) * 0.02 : 0,
    });

    // Playful bonus prop on right side
    const bx = 946;
    const by = 376;
    if (this.lgBonusKind === 'duck') {
      drawRubberDuck(ctx, bx, by + Math.sin(time * 4) * 5, 1.0, 0);
    } else {
      drawDinoFoodItem(ctx, 'chili', bx, by + Math.sin(time * 4) * 5, 1.3);
    }
    drawCrispText(ctx, 'Chạm cho vui!', bx, by + 58, {
      size: 14,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#6C5D52',
    });

    // Letter cookies along bottom
    const count = this.lgCookies.length;
    const spacing = Math.min(182, 860 / Math.max(1, count));
    const startX = 640 - (count - 1) * spacing * 0.5;
    this.lgCookies.forEach((lIdx, i) => {
      if (this.drag?.kind === 'cookie' && this.drag.idx === lIdx) return;
      const e = VIETNAMESE_LETTERS[lIdx];
      drawLetterCookie(ctx, startX + i * spacing, 590, 48, e.letter, e.color, false);
    });
  }

  private renderMathBridge(ctx: CanvasRenderingContext2D, time: number): void {
    drawRoundedCard(ctx, 160, 210, 960, 286, 26, '#FFF4DB', '#FFB703', 4);

    if (this.mbCountTask) {
      const t = this.mbCountTask;
      drawCrispText(ctx, `Chạm đếm từng ${t.itemLabel} rồi chọn số đúng nha!`, 640, 244, {
        size: 20,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#6C5D52',
      });
      const n = t.count;
      const cols = Math.min(6, n);
      const rows = Math.ceil(n / cols);
      for (let i = 0; i < n; i++) {
        const r = Math.floor(i / cols);
        const c = i % cols;
        const rowCnt = r === rows - 1 ? n - r * cols : cols;
        const ix = 640 - (rowCnt - 1) * 66 + c * 132;
        const iy = rows === 1 ? 372 : 326 + r * 108;
        const b = Math.sin((this.mbItemBounces[i] ?? 0) * Math.PI) * 18;
        this.drawMathToy(ctx, t.itemKind, ix, iy - b, time, this.mbCountedSet.has(i));
        if (this.mbCountedSet.has(i)) {
          ctx.save();
          ctx.fillStyle = '#FF595E';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(ix + 28, iy - 28 - b, 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          drawCrispText(ctx, String(i + 1), ix + 28, iy - 27 - b, {
            size: 16,
            weight: 800,
            font: FONT_DISPLAY,
            color: '#FFFDF7',
          });
        }
      }
      this.renderMathOptions(ctx, t.options);
      return;
    }

    if (this.mbAddSubTask) {
      const t = this.mbAddSubTask;
      const eq = t.op === '+' ? `${t.a}  +  ${t.b}  =  ?` : `${t.a}  -  ${t.b}  =  ?`;
      drawCrispText(ctx, eq, 640, 250, {
        size: 38,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#B54836',
      });

      if (t.op === '+') {
        const leftCnt = t.a;
        const rightCnt = t.b;
        for (let i = 0; i < leftCnt; i++) {
          const x = 350 - ((Math.min(5, leftCnt) - 1) * 34) + (i % 5) * 68;
          const y = leftCnt > 5 ? 344 + Math.floor(i / 5) * 74 : 382;
          this.drawMathToy(ctx, 'star', x, y, time, true);
        }
        drawCrispText(ctx, '+', 640, 382, { size: 48, weight: 800, font: FONT_DISPLAY, color: '#2A9D8F' });
        for (let i = 0; i < rightCnt; i++) {
          const x = 930 - ((Math.min(5, rightCnt) - 1) * 34) + (i % 5) * 68;
          const y = rightCnt > 5 ? 344 + Math.floor(i / 5) * 74 : 382;
          this.drawMathToy(ctx, 'star', x, y, time, true);
        }
      } else {
        drawCrispText(ctx, `Chạm làm bể ${t.b} quả bóng (đã bể ${this.mbPoppedSet.size}/${t.b})`, 640, 294, {
          size: 16,
          weight: 800,
          font: FONT_DISPLAY,
          color: '#6C5D52',
        });
        const cols = Math.min(6, t.a);
        const rows = Math.ceil(t.a / cols);
        for (let i = 0; i < t.a; i++) {
          const r = Math.floor(i / cols);
          const c = i % cols;
          const rowCnt = r === rows - 1 ? t.a - r * cols : cols;
          const bx = 640 - (rowCnt - 1) * 58 + c * 116;
          const by = rows === 1 ? 396 : 362 + r * 82;
          const popped = this.mbPoppedSet.has(i);
          ctx.save();
          if (popped) {
            ctx.globalAlpha = 0.25;
            ctx.strokeStyle = INK;
            ctx.setLineDash([4, 4]);
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(bx, by, 28, 0, Math.PI * 2);
            ctx.stroke();
          } else {
            ctx.fillStyle = ['#FF595E', '#5AA9E6', '#FFD166', '#6BCB77'][i % 4];
            ctx.strokeStyle = INK;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(bx, by + Math.sin(time * 3 + i) * 3, 28, 32, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = 'rgba(255,255,255,0.45)';
            ctx.beginPath();
            ctx.ellipse(bx - 10, by - 10, 7, 11, -0.35, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }
      this.renderMathOptions(ctx, t.options);
    }
  }

  private drawMathToy(
    ctx: CanvasRenderingContext2D,
    kind: CountTask['itemKind'],
    x: number,
    y: number,
    time: number,
    highlighted: boolean
  ): void {
    if (kind === 'star') {
      ctx.save();
      ctx.translate(x, y);
      drawStarPath(ctx, highlighted ? 34 : 30);
      ctx.fillStyle = highlighted ? '#FFD166' : '#FFE89E';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    } else if (kind === 'ball') {
      ctx.save();
      ctx.fillStyle = highlighted ? '#FF6B8A' : '#FF9EBB';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(x - 9, y - 9, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (kind === 'car') {
      drawCustomVehicle(
        ctx,
        { body: 'racer', paint: highlighted ? '#FF595E' : '#F4A261', wheel: 'normal', roof: 'none', decal: 'star' },
        x,
        y + 8,
        0.58,
        time
      );
    } else {
      drawDinoSpecies(ctx, 'trex', x, y + 8, 0.34, time, 0, { happy: highlighted });
    }
  }

  private renderMathOptions(ctx: CanvasRenderingContext2D, options: number[]): void {
    const count = options.length;
    const gap = 36;
    const w = 154;
    const startX = 640 - (count * w + (count - 1) * gap) * 0.5;
    options.forEach((val, i) => {
      const bx = startX + i * (w + gap);
      drawRoundedCard(ctx, bx, 534, w, 114, 26, '#FFFDF7', '#5AA9E6', 6);
      drawCrispText(ctx, String(val), bx + w * 0.5, 592, {
        size: 56,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#2A6F97',
      });
    });
  }

  private renderFossilDig(ctx: CanvasRenderingContext2D, time: number): void {
    drawCrispText(
      ctx,
      `Quẹt sạch cát rồi lật tìm cặp giống nhau (${this.fdPairMatched}/${this.fdPairTotal})`,
      640,
      210,
      { size: 18, weight: 800, font: FONT_DISPLAY, color: '#6C5D52' }
    );

    for (const t of this.fdTiles) {
      const bounceY = Math.sin(t.bounce * Math.PI) * 10;
      const fill = t.matched ? '#D8F3DC' : t.flipped ? '#FFF5D6' : '#E3CAA5';
      const border = t.matched ? '#2A9D8F' : t.flipped ? '#FF9F1C' : INK;
      drawRoundedCard(ctx, t.x, t.y - bounceY, t.w, t.h, 24, fill, border, 5);

      const cx = t.x + t.w * 0.5;
      const cy = t.y + t.h * 0.5 - bounceY;

      if (t.flipped || t.matched) {
        if (t.kind === 'mole') {
          drawSurpriseMole(ctx, cx, cy + 12, 1.05, time, t.surpriseUsed);
        } else if (t.kind === 'broom') {
          drawMagicBroom(ctx, cx, cy, 1.1, time);
        } else if (t.pairId === 'dino') {
          drawDinoSpecies(ctx, 'trex', cx, cy + 12, 0.45, time, 0, { happy: t.matched });
        } else if (t.pairId === 'car') {
          drawCustomVehicle(
            ctx,
            { body: 'racer', paint: '#FF595E', wheel: 'monster', roof: 'crown', decal: 'star' },
            cx,
            cy + 12,
            0.66,
            time
          );
        } else if (t.pairId === 'rocket') {
          drawLetterArt(ctx, 'rocket', cx, cy, 88, time);
        } else if (t.pairId === 'duck') {
          drawRubberDuck(ctx, cx, cy + 6, 1.1, 0);
        } else if (t.pairId === 'egg') {
          drawDinoEgg(ctx, cx, cy + 6, 1.1, t.matched ? 2 : 0, '#FFD166');
        } else {
          ctx.save();
          ctx.translate(cx, cy);
          drawStarPath(ctx, 42);
          ctx.fillStyle = '#FFB703';
          ctx.fill();
          ctx.strokeStyle = INK;
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.restore();
        }
      } else {
        // Mystery fossil icon when sand is brushed off
        drawCrispText(ctx, '?', cx, cy + 4, {
          size: 56,
          weight: 800,
          font: FONT_DISPLAY,
          color: '#8D6E48',
        });
      }

      // Sand cover layer (pure rounded rect + alpha, no canvas clipping!)
      if (t.sand > 0.05) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.95, t.sand);
        ctx.fillStyle = '#E8C587';
        roundRectPath(ctx, t.x + 4, t.y + 4 - bounceY, t.w - 8, t.h - 8, 20);
        ctx.fill();
        ctx.fillStyle = '#D1A460';
        for (let k = 0; k < 5; k++) {
          ctx.beginPath();
          ctx.arc(t.x + 32 + k * ((t.w - 64) / 4), t.y + 38 + (k % 2) * 58 - bounceY, 5, 0, Math.PI * 2);
          ctx.fill();
        }
        drawCrispText(ctx, 'QUÉT CÁT', cx, cy + 4, {
          size: 16,
          weight: 800,
          font: FONT_DISPLAY,
          color: '#8D622B',
        });
        ctx.restore();
      }
    }

    if (this.fdBroomAnim > 0) {
      const bx = 220 + (1 - this.fdBroomAnim) * 860;
      drawMagicBroom(ctx, bx, 380 + Math.sin(time * 18) * 30, 1.45, time);
    }
  }

  private renderFireRescue(ctx: CanvasRenderingContext2D, save: AdventureSave, time: number): void {
    drawRoundedCard(ctx, 160, 212, 960, 420, 26, '#FFE8D6', '#F4A261', 4);

    // Road strip inside stage
    ctx.save();
    ctx.fillStyle = '#75665B';
    roundRectPath(ctx, 168, 514, 944, 108, 18);
    ctx.fill();
    ctx.restore();

    // Kid's vehicle spraying water on left
    drawCustomVehicle(
      ctx,
      { ...save.vehicle, body: save.vehicle.body },
      248,
      504,
      0.92,
      time,
      { headlights: true }
    );

    // Duck waiting to be rescued on log at right
    const duckY = 486 - Math.sin(this.frDuckBounce * Math.PI) * 28;
    drawRubberDuck(ctx, 1044, duckY, 1.05, 0);

    // Fire spots
    for (const f of this.frFires) {
      if (f.extinguished) {
        ctx.save();
        ctx.translate(f.x, f.y - 26);
        drawStarPath(ctx, 18);
        ctx.fillStyle = '#6BCB77';
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.restore();
        continue;
      }
      const sc = 0.5 + f.hp * 0.72;
      const sway = Math.sin(time * 14 + f.flickerOffset) * 5;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.scale(sc, sc);
      ctx.fillStyle = '#FF595E';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -82);
      ctx.quadraticCurveTo(38 + sway, -36, 30, 0);
      ctx.quadraticCurveTo(0, 14, -30, 0);
      ctx.quadraticCurveTo(-38 + sway, -36, 0, -82);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.moveTo(0, -52);
      ctx.quadraticCurveTo(18 - sway, -24, 14, -2);
      ctx.quadraticCurveTo(0, 6, -14, -2);
      ctx.quadraticCurveTo(-18 - sway, -24, 0, -52);
      ctx.fill();
      ctx.restore();

      // HP bar above fire
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      roundRectPath(ctx, f.x - 32, f.y - 108, 64, 12, 6);
      ctx.fill();
      ctx.fillStyle = '#FF595E';
      roundRectPath(ctx, f.x - 30, f.y - 106, Math.max(4, 60 * f.hp), 8, 4);
      ctx.fill();
      ctx.restore();
    }

    // Ballistic water droplets
    ctx.save();
    ctx.fillStyle = '#4CC9F0';
    ctx.strokeStyle = '#1D6FA5';
    ctx.lineWidth = 2;
    for (const d of this.frDrops) {
      ctx.beginPath();
      ctx.arc(d.x, d.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    drawCrispText(ctx, 'Chạm giữ vào ngọn lửa để xịt nước nha!', 640, 248, {
      size: 20,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#B54836',
    });
  }

  private renderWordTrain(ctx: CanvasRenderingContext2D, time: number): void {
    drawRoundedCard(ctx, 160, 212, 960, 286, 26, '#E4F3FF', '#5AA9E6', 4);

    // Picture card on left (tap to hear word!)
    drawRoundedCard(ctx, 186, 236, 174, 214, 24, '#FFFDF7', '#FFB703', 5);
    drawLetterArt(ctx, this.wtPuzzle.artKey, 273, 326, 98, time);
    drawCrispText(ctx, this.wtPuzzle.spokenWord, 273, 418, {
      size: 20,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#B54836',
    });

    // Rail line
    ctx.save();
    ctx.strokeStyle = '#6C5D52';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(376, 466);
    ctx.lineTo(1100, 466);
    ctx.stroke();
    ctx.restore();

    // Train locomotive + letter cars
    const baseX = 486 - this.wtTrainOffsetX;
    const wheelSpin = this.wtDeparting ? time * 12 : time * 1.4;
    drawWordTrainLocomotive(ctx, baseX, 434, 0.86, time, wheelSpin);

    const nextSlot = this.wtFilled.findIndex((c) => c === null);
    this.wtPuzzle.letters.forEach((targetCh, i) => {
      const carX = baseX + 82 + i * 116;
      const carColors = ['#FFD166', '#95D5B2', '#FF9EBB', '#BDE0FE'];
      drawWordTrainCar(
        ctx,
        carX,
        434,
        104,
        82,
        carColors[i % carColors.length],
        this.wtFilled[i],
        targetCh,
        wheelSpin,
        i === nextSlot
      );
    });

    // Bottom letter crates
    this.wtCrates.forEach((cr, i) => {
      if (cr.used) return;
      if (this.drag?.kind === 'crate' && this.drag.idx === i) return;
      drawRoundedCard(ctx, cr.x, cr.y, 98, 96, 22, '#FFE599', INK, 5);
      drawCrispText(ctx, cr.ch, cr.x + 49, cr.y + 50, {
        size: 48,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#B54836',
      });
    });
  }

  private renderDinoClinic(ctx: CanvasRenderingContext2D, save: AdventureSave, time: number): void {
    drawRoundedCard(ctx, 160, 212, 620, 424, 26, '#E8F7EE', '#52B788', 4);
    const sp = getDinoSpecies(this.dcSpecies);
    drawCrispText(ctx, `Khám cho ${sp.shortName}`, 470, 246, {
      size: 20,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#2A9D8F',
    });

    // Dino patient
    const px = 470;
    const py = 490;
    drawDinoSpecies(ctx, this.dcSpecies, px, py, 1.15, time, Math.sin(this.dcDinoBounce * Math.PI) * 26, {
      hat: save.dinoHat,
      happy: this.dcCured.size === this.dcAilments.length,
    });

    // Pulsing ailment badges
    for (const aid of this.dcAilments) {
      const spec = CLINIC_AILMENTS[aid];
      const ax = px + spec.dx * 1.15;
      const ay = py + spec.dy * 1.15;
      if (this.dcCured.has(aid)) {
        ctx.save();
        ctx.translate(ax, ay);
        drawStarPath(ctx, 14);
        ctx.fillStyle = '#FFD166';
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
        continue;
      }
      const pulse = 22 + Math.sin(time * 7) * 5;
      ctx.save();
      ctx.fillStyle = 'rgba(255, 89, 94, 0.32)';
      ctx.strokeStyle = '#FF595E';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ax, ay, pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      drawClinicTool(ctx, spec.requiredTool, ax, ay, 0.65);
    }

    if (this.dcXrayRevealTimer > 0) {
      drawAmberXray(ctx, px + 8, py - 84, 1.1, time);
      drawRubberDuck(ctx, px + 8, py - 84 - this.dcDuckPop * 52, 0.72, 0);
    }

    // Tool tray on right
    CLINIC_TOOLS.forEach((tool, i) => {
      const tx = 812;
      const ty = 212 + i * 86;
      const selected = this.dcSelectedTool === tool.id;
      const isDragged = this.drag?.kind === 'tool' && this.drag.id === tool.id;
      drawRoundedCard(
        ctx,
        tx,
        ty,
        304,
        74,
        20,
        selected ? '#FFF1B8' : '#FFFDF7',
        selected ? '#FF9F1C' : tool.color,
        selected ? 6 : 4
      );
      if (!isDragged) {
        drawClinicTool(ctx, tool.id, tx + 48, ty + 37, 0.84);
      }
      drawCrispText(ctx, tool.label, tx + 102, ty + 28, {
        size: 18,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
        align: 'left',
      });
      drawCrispText(ctx, tool.hint, tx + 102, ty + 52, {
        size: 13,
        weight: 700,
        font: FONT_BODY,
        color: '#6C5D52',
        align: 'left',
      });
    });
  }

  private renderMathBalance(ctx: CanvasRenderingContext2D, time: number): void {
    drawRoundedCard(ctx, 160, 212, 960, 294, 26, '#EEF6FF', '#5AA9E6', 4);

    // Fulcrum triangle
    ctx.save();
    ctx.fillStyle = '#B57D40';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(640, 392);
    ctx.lineTo(590, 480);
    ctx.lineTo(690, 480);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tilting beam
    ctx.translate(640, 392);
    ctx.rotate(this.blAngle);
    const balanced = this.getBalanceRightSum() === this.blTask.target;
    ctx.fillStyle = balanced ? '#6BCB77' : '#D9A76A';
    roundRectPath(ctx, -280, -12, 560, 24, 10);
    ctx.fill();
    ctx.stroke();

    // Left target pan
    drawRoundedCard(ctx, -310, -86, 134, 76, 18, '#FFD166', INK, 4);
    drawCrispText(ctx, String(this.blTask.target), -243, -46, {
      size: 40,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#B54836',
    });

    // Right user weights pan
    const rightSum = this.getBalanceRightSum();
    drawRoundedCard(
      ctx,
      176,
      -86,
      134,
      76,
      18,
      balanced ? '#D8F3DC' : '#FFFDF7',
      balanced ? '#2A9D8F' : INK,
      4
    );
    drawCrispText(ctx, String(rightSum), 243, -46, {
      size: 40,
      weight: 800,
      font: FONT_DISPLAY,
      color: balanced ? '#2A9D8F' : INK,
    });
    ctx.restore();

    // Visual star dots for target so 3yo non-readers can match intuitively
    const dotCount = this.blTask.target;
    for (let i = 0; i < dotCount; i++) {
      ctx.save();
      ctx.translate(230 + (i % 6) * 26, 250 + Math.floor(i / 6) * 26);
      drawStarPath(ctx, 10);
      ctx.fillStyle = '#FFB703';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    drawCrispText(ctx, `Chạm quả cân bỏ lên đĩa (${rightSum}/${this.blTask.target})`, 640, 242, {
      size: 20,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#6C5D52',
    });

    // Weight blocks at bottom
    const n = this.blTask.weights.length;
    const gap = 24;
    const w = 110;
    const startX = 640 - (n * w + (n - 1) * gap) * 0.5;
    this.blTask.weights.forEach((wt, i) => {
      const placed = this.blPlacedIdx.includes(i);
      const bx = startX + i * (w + gap);
      const by = placed ? 548 : 532;
      drawRoundedCard(
        ctx,
        bx,
        by,
        w,
        106,
        24,
        placed ? '#D8F3DC' : '#FFE599',
        placed ? '#2A9D8F' : INK,
        placed ? 3 : 6
      );
      drawCrispText(ctx, String(wt), bx + w * 0.5, by + 50, {
        size: 46,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });
      drawCrispText(ctx, placed ? 'Đã bỏ' : 'Chạm', bx + w * 0.5, by + 86, {
        size: 13,
        weight: 800,
        font: FONT_DISPLAY,
        color: placed ? '#2A9D8F' : '#8D622B',
      });
    });

    void time;
  }

  private renderFamilyCamp(ctx: CanvasRenderingContext2D, save: AdventureSave, time: number): void {
    // Cozy warm starry yard card
    drawRoundedCard(ctx, 152, 206, 976, 444, 28, '#23395B', '#FFD166', 5);

    // Warm golden moon & stars
    ctx.save();
    ctx.fillStyle = '#FFF3B0';
    ctx.beginPath();
    ctx.arc(240, 272, 34, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 9; i++) {
      ctx.translate(0, 0);
      ctx.fillStyle = '#FFE066';
      ctx.beginPath();
      ctx.arc(320 + i * 86, 240 + (i % 3) * 20, 3.5 + Math.sin(time * 4 + i) * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Grass strip
    ctx.save();
    ctx.fillStyle = '#40916C';
    roundRectPath(ctx, 160, 520, 960, 122, 20);
    ctx.fill();
    ctx.restore();

    // Whole family smiling together!
    drawFamilyMember(ctx, 'grandpa', 240, 492, 0.86, true, time);
    drawFamilyMember(ctx, 'grandma', 340, 492, 0.84, true, time);
    drawFamilyMember(ctx, 'dad', 450, 488, 0.94, true, time);
    drawFamilyMember(ctx, 'boy', 540, 514, 0.82, true, time);
    drawFamilyMember(ctx, 'mom', 630, 492, 0.9, true, time);

    // Bubbling soup pot (tap to stir!)
    drawSoupPot(ctx, 816, 522, 1.0, true, time, this.fcStirAngle);
    drawCrispText(ctx, `Khuấy nồi canh (${this.fcSoupHearts})`, 816, 594, {
      size: 14,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#FFF3B0',
    });

    // Dino buddy dancing on right
    drawDinoSpecies(ctx, save.dino, 1002, 504, 0.62, time, Math.abs(Math.sin(time * 5)) * 12, {
      hat: save.dinoHat,
      happy: true,
    });

    // Bonding card at top center
    const card = BONDING_CARDS[this.fcCardIdx];
    const prompt = store.formatPrompt(card.prompt);
    drawRoundedCard(ctx, 300, 224, 680, 128, 24, '#FFF8E8', '#FF9EBB', 5);
    drawCrispText(ctx, card.title.toUpperCase(), 640, 250, {
      size: 18,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#E05776',
    });
    this.drawWrappedText(ctx, prompt, 640, 286, 620, 22);

    // Giant pink heart CTA button
    drawRoundedCard(ctx, 444, 566, 392, 70, 26, '#FF6B8A', INK, 6);
    ctx.save();
    ctx.translate(494, 601);
    drawHeartPath(ctx, 18);
    ctx.fillStyle = '#FFFDF7';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
    drawCrispText(ctx, 'CON LÀM XONG RỒI!', 662, 602, {
      size: 22,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#FFFDF7',
      outlineColor: INK,
      outlineWidth: 3.5,
    });
  }

  private drawWrappedText(
    ctx: CanvasRenderingContext2D,
    text: string,
    cx: number,
    startY: number,
    maxW: number,
    lineH: number
  ): void {
    ctx.save();
    ctx.font = `700 17px ${FONT_BODY}`;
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

  onPointerDown(ev: PointerEventData): boolean {
    if (!this.activeKind || this.completedTriggered) return true;

    // Replay speaker button
    if (Math.hypot(ev.x - SPEAKER_X, ev.y - SPEAKER_Y) <= SPEAKER_R + 8) {
      this.replayQuestPrompt();
      return true;
    }

    if (this.activeKind === 'dino_feed') {
      for (let i = 0; i < this.feedOptions.length; i++) {
        const fx = 212 + i * 176;
        const fy = 520;
        if (ev.x >= fx && ev.x <= fx + 152 && ev.y >= fy && ev.y <= fy + 134) {
          this.drag = { kind: 'food', id: this.feedOptions[i], idx: i, x: ev.x, y: ev.y };
          soundEngine.playPop(1.1);
          return true;
        }
      }
    } else if (this.activeKind === 'letter_gate') {
      if (Math.hypot(ev.x - 946, ev.y - 376) <= 56) {
        if (this.lgBonusKind === 'duck') {
          soundEngine.playSqueakDuck();
        } else {
          this.lgMonsterMood = 'spicy';
          this.lgMonsterTimer = 1.2;
          soundEngine.playSneeze();
        }
        this.app.particles.burstStars(946, 360, 6);
        return true;
      }
      const count = this.lgCookies.length;
      const spacing = Math.min(182, 860 / Math.max(1, count));
      const startX = 640 - (count - 1) * spacing * 0.5;
      for (let i = 0; i < count; i++) {
        const cx = startX + i * spacing;
        if (Math.hypot(ev.x - cx, ev.y - 590) <= 56) {
          const lIdx = this.lgCookies[i];
          this.drag = { kind: 'cookie', id: VIETNAMESE_LETTERS[lIdx].letter, idx: lIdx, x: ev.x, y: ev.y };
          soundEngine.playPop(1.15);
          return true;
        }
      }
    } else if (this.activeKind === 'math_bridge') {
      if (this.mbCountTask) {
        const t = this.mbCountTask;
        const n = t.count;
        const cols = Math.min(6, n);
        const rows = Math.ceil(n / cols);
        for (let i = 0; i < n; i++) {
          const r = Math.floor(i / cols);
          const c = i % cols;
          const rowCnt = r === rows - 1 ? n - r * cols : cols;
          const ix = 640 - (rowCnt - 1) * 66 + c * 132;
          const iy = rows === 1 ? 372 : 326 + r * 108;
          if (Math.hypot(ev.x - ix, ev.y - iy) <= 44) {
            this.mbCountedSet.add(i);
            this.mbItemBounces[i] = 1;
            const num = this.mbCountedSet.size;
            soundEngine.playMarimba(num, 0.25);
            narration.speak(numberToVi(num), { clipId: `num_${num}`, priority: 'essential' });
            return true;
          }
        }
        this.handleMathOptionClick(ev, t.options, t.count);
      } else if (this.mbAddSubTask) {
        const t = this.mbAddSubTask;
        if (t.op === '-') {
          const cols = Math.min(6, t.a);
          const rows = Math.ceil(t.a / cols);
          for (let i = 0; i < t.a; i++) {
            const r = Math.floor(i / cols);
            const c = i % cols;
            const rowCnt = r === rows - 1 ? t.a - r * cols : cols;
            const bx = 640 - (rowCnt - 1) * 58 + c * 116;
            const by = rows === 1 ? 396 : 362 + r * 82;
            if (!this.mbPoppedSet.has(i) && this.mbPoppedSet.size < t.b && Math.hypot(ev.x - bx, ev.y - by) <= 38) {
              this.mbPoppedSet.add(i);
              soundEngine.playPop(1.3);
              this.app.particles.burstStars(bx, by, 6);
              return true;
            }
          }
        }
        this.handleMathOptionClick(ev, t.options, t.answer);
      }
    } else if (this.activeKind === 'fossil_dig') {
      this.fdSwiping = true;
      this.brushFossilAt(ev.x, ev.y, true);
    } else if (this.activeKind === 'fire_rescue') {
      this.frSpraying = true;
      this.frTargetX = ev.x;
      this.frTargetY = ev.y;
    } else if (this.activeKind === 'word_train') {
      if (ev.x >= 186 && ev.x <= 360 && ev.y >= 236 && ev.y <= 450) {
        soundEngine.playPop(1.2);
        narration.speak(this.wtPuzzle.spokenWord, { clipId: this.wtPuzzle.clipId, priority: 'essential' });
        return true;
      }
      for (let i = 0; i < this.wtCrates.length; i++) {
        const cr = this.wtCrates[i];
        if (!cr.used && ev.x >= cr.x && ev.x <= cr.x + 98 && ev.y >= cr.y && ev.y <= cr.y + 96) {
          this.drag = { kind: 'crate', id: cr.ch, idx: i, x: ev.x, y: ev.y };
          soundEngine.playWoodClack(0.7, 1.15);
          return true;
        }
      }
    } else if (this.activeKind === 'dino_clinic') {
      // Check tool tray
      for (let i = 0; i < CLINIC_TOOLS.length; i++) {
        const tx = 812;
        const ty = 212 + i * 86;
        if (ev.x >= tx && ev.x <= tx + 304 && ev.y >= ty && ev.y <= ty + 74) {
          this.dcSelectedTool = CLINIC_TOOLS[i].id;
          this.drag = { kind: 'tool', id: CLINIC_TOOLS[i].id, idx: i, x: ev.x, y: ev.y };
          soundEngine.playPop(1.1);
          return true;
        }
      }
      // Check tapping dino directly with selected tool
      if (this.dcSelectedTool && ev.x >= 260 && ev.x <= 680 && ev.y >= 270 && ev.y <= 600) {
        this.applyClinicTool(this.dcSelectedTool);
      }
    } else if (this.activeKind === 'math_balance') {
      const n = this.blTask.weights.length;
      const gap = 24;
      const w = 110;
      const startX = 640 - (n * w + (n - 1) * gap) * 0.5;
      for (let i = 0; i < n; i++) {
        const bx = startX + i * (w + gap);
        if (ev.x >= bx && ev.x <= bx + w && ev.y >= 526 && ev.y <= 654) {
          const pos = this.blPlacedIdx.indexOf(i);
          if (pos >= 0) {
            this.blPlacedIdx.splice(pos, 1);
            soundEngine.playWoodClack(0.6, 0.9);
          } else {
            this.blPlacedIdx.push(i);
            const wt = this.blTask.weights[i];
            soundEngine.playMarimba(wt, 0.28);
            narration.speak(numberToVi(wt), { clipId: `num_${wt}`, priority: 'essential' });
          }
          return true;
        }
      }
    } else if (this.activeKind === 'family_camp') {
      // Stir soup pot
      if (Math.hypot(ev.x - 816, ev.y - 522) <= 72) {
        this.fcSoupHearts += 1;
        soundEngine.playBubble();
        this.app.particles.burstHearts(816, 470, 5);
        return true;
      }
      // Giant pink Done heart button
      if (ev.x >= 444 && ev.x <= 836 && ev.y >= 566 && ev.y <= 636) {
        store.incrementBonding();
        this.app.particles.burstHearts(640, 480, 18);
        const card = BONDING_CARDS[this.fcCardIdx];
        void narration.celebrate(card.praise, 'praise');
        this.finishQuestWithDelay(1.3);
        return true;
      }
    }
    return true;
  }

  onPointerMove(ev: PointerEventData): void {
    if (!this.activeKind || this.completedTriggered) return;
    if (this.drag) {
      this.drag.x = ev.x;
      this.drag.y = ev.y;
    }
    if (this.activeKind === 'fossil_dig' && this.fdSwiping) {
      this.brushFossilAt(ev.x, ev.y, false);
    }
    if (this.activeKind === 'fire_rescue' && this.frSpraying) {
      this.frTargetX = ev.x;
      this.frTargetY = ev.y;
    }
  }

  onPointerUp(ev: PointerEventData): void {
    this.fdSwiping = false;
    this.frSpraying = false;
    if (!this.drag || !this.activeKind || this.completedTriggered) {
      this.drag = null;
      return;
    }

    const d = this.drag;
    this.drag = null;
    if (d.kind === 'food') {
      this.tryFeedDino(d.id as DinoFoodId);
    } else if (d.kind === 'cookie') {
      this.tryFeedMonster(d.idx);
    } else if (d.kind === 'crate') {
      this.tryPlaceWordCrate(d.idx);
    } else if (d.kind === 'tool') {
      if (ev.x >= 260 && ev.x <= 680 && ev.y >= 270 && ev.y <= 600) {
        this.applyClinicTool(d.id as ClinicToolId);
      }
    }
  }

  private tryFeedDino(foodId: DinoFoodId): void {
    const verdict = isFoodFavoriteForSpecies(foodId, this.feedSpecies);
    if (verdict === 'funny') {
      this.feedMood = 'spicy';
      this.feedMoodTimer = 1.4;
      soundEngine.playSneeze();
      for (let k = 0; k < 5; k++) this.app.particles.emitFlame(580, 390);
      this.app.particles.burstStars(540, 340, 8);
      return;
    }
    if (verdict === 'love') {
      this.feedHearts += 1;
      this.feedMood = 'happy';
      this.feedMoodTimer = 1.0;
      soundEngine.playChomp();
      this.app.particles.burstHearts(540, 340, 8);
      if (this.feedHearts >= this.feedNeed) {
        soundEngine.playDinoRoar();
        void narration.celebrate('Ngon quá! Cảm ơn con nha!', 'praise', 'dino_yummy');
        this.finishQuestWithDelay(1.0);
      }
      return;
    }
    this.feedMood = 'mismatch';
    this.feedMoodTimer = 0.9;
    void narration.encourage('Bạn ấy hông ăn món đó đâu, thử món khác nha!');
  }

  private tryFeedMonster(letterIdx: number): void {
    if (letterIdx === this.lgTargetIdx) {
      this.lgMonsterMood = 'happy';
      this.lgMonsterTimer = 1.0;
      this.roundDone += 1;
      store.markLetterTraced(VIETNAMESE_LETTERS[letterIdx].letter);
      soundEngine.playChomp();
      this.app.particles.burstStars(640, 360, 14);
      if (this.roundDone >= this.roundNeed) {
        void narration.celebrate('Hoan hô! Cầu cầu vồng mở rồi nè!', 'praise');
        this.finishQuestWithDelay(1.0);
      } else {
        this.setupLetterGateRound();
      }
    } else {
      this.lgMonsterMood = 'sour';
      this.lgMonsterTimer = 0.9;
      void narration.encourage('Chưa đúng chữ rồi, con thử lại nha!');
    }
  }

  private handleMathOptionClick(ev: PointerEventData, options: number[], answer: number): void {
    const count = options.length;
    const gap = 36;
    const w = 154;
    const startX = 640 - (count * w + (count - 1) * gap) * 0.5;
    for (let i = 0; i < count; i++) {
      const bx = startX + i * (w + gap);
      if (ev.x >= bx && ev.x <= bx + w && ev.y >= 534 && ev.y <= 648) {
        if (options[i] === answer) {
          this.roundDone += 1;
          soundEngine.playSuccessFanfare();
          this.app.particles.burstStars(bx + w * 0.5, 570, 14);
          if (this.roundDone >= this.roundNeed) {
            void narration.celebrate('Đúng rồi! Cầu báu vật mở rồi!', 'math_good');
            this.finishQuestWithDelay(1.0);
          } else {
            this.setupMathBridgeRound();
          }
        } else {
          void narration.encourage('Đếm lại chút xíu nha con!');
        }
        return;
      }
    }
  }

  private brushFossilAt(x: number, y: number, allowFlip: boolean): void {
    if (this.fdLockTimer > 0) return;
    for (const t of this.fdTiles) {
      if (x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h) {
        if (t.sand > 0.12) {
          t.sand = Math.max(0, t.sand - (allowFlip ? 0.55 : 0.24));
          soundEngine.playBrushSand();
          this.app.particles.puffDust(x, y, 3);
          return;
        }
        if (!allowFlip || t.matched || t.flipped) return;

        t.flipped = true;
        t.bounce = 1;
        soundEngine.playCardFlip();

        if (t.kind === 'mole') {
          t.surpriseUsed = true;
          t.matched = true;
          soundEngine.playSneeze();
          this.app.particles.burstStars(t.x + t.w * 0.5, t.y + 60, 12);
          return;
        }
        if (t.kind === 'broom') {
          t.matched = true;
          this.fdBroomAnim = 1;
          soundEngine.playPartyHorn();
          for (const other of this.fdTiles) other.sand = 0;
          return;
        }

        if (this.fdFirstFlip === null) {
          this.fdFirstFlip = t.idx;
        } else {
          const first = this.fdTiles[this.fdFirstFlip];
          if (first && first.pairId === t.pairId && first.idx !== t.idx) {
            first.matched = true;
            t.matched = true;
            this.fdPairMatched += 1;
            this.fdFirstFlip = null;
            soundEngine.playSnap();
            this.app.particles.burstStars(t.x + t.w * 0.5, t.y + t.h * 0.5, 12);
            if (this.fdPairMatched >= this.fdPairTotal) {
              void narration.celebrate('Tìm đủ kho báu rồi! Giỏi quá trời!', 'praise');
              this.finishQuestWithDelay(1.0);
            }
          } else {
            this.fdLockTimer = 0.72;
            soundEngine.playGentleTryAgain();
          }
        }
        return;
      }
    }
  }

  private tryPlaceWordCrate(crateIdx: number): void {
    const cr = this.wtCrates[crateIdx];
    if (!cr || cr.used) return;
    const nextSlot = this.wtFilled.findIndex((c) => c === null);
    if (nextSlot < 0) return;

    if (cr.ch === this.wtPuzzle.letters[nextSlot]) {
      cr.used = true;
      this.wtFilled[nextSlot] = cr.ch;
      soundEngine.playSnap();
      this.app.particles.burstStars(580 + nextSlot * 116, 400, 10);

      if (this.wtFilled.every((c) => c !== null)) {
        this.wtDeparting = true;
        this.roundDone += 1;
        soundEngine.playTrainWhistle();
        narration.speak(this.wtPuzzle.spokenWord, { clipId: this.wtPuzzle.clipId, priority: 'essential' });
        if (this.roundDone >= this.roundNeed) {
          this.finishQuestWithDelay(1.3);
        } else {
          window.setTimeout(() => {
            if (this.activeKind === 'word_train' && !this.completedTriggered) {
              this.setupWordTrainRound();
            }
          }, 900);
        }
      }
    } else {
      void narration.encourage('Chưa đúng toa tàu rồi, thử chữ khác nha!');
    }
  }

  private applyClinicTool(toolId: ClinicToolId): void {
    const target = this.dcAilments.find(
      (aid) => !this.dcCured.has(aid) && CLINIC_AILMENTS[aid].requiredTool === toolId
    );
    if (!target) {
      void narration.encourage('Chọn dụng cụ giống hình đang nhấp nháy nha con!');
      return;
    }
    this.dcCured.add(target);
    this.dcDinoBounce = 1;
    if (target === 'xray_duck') {
      this.dcXrayRevealTimer = 1.6;
      this.dcDuckPop = 1;
      soundEngine.playSqueakDuck();
    } else {
      soundEngine.playSnap();
    }
    this.app.particles.burstHearts(470, 400, 10);

    if (this.dcCured.size >= this.dcAilments.length) {
      void narration.celebrate('Bạn khủng long khỏe rồi! Cảm ơn bác sĩ tí hon!', 'praise');
      this.finishQuestWithDelay(1.1);
    }
  }
}
