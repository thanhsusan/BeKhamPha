import { describe, it, expect, beforeEach } from 'vitest';
import { VIETNAMESE_LETTERS, WORD_PUZZLES } from '../data/vietnameseLetters';
import {
  generateAddSubTask,
  generateBalanceTask,
  generateCompareTask,
  generateCountTask,
  generateMemoryDeck,
  generatePatternTask,
  generateSortTask,
  PUZZLE_BLUEPRINTS,
} from '../data/mathLogicData';
import { BONDING_CARDS, EMOTION_CARDS } from '../data/familyData';
import { VOICE_CATALOG } from '../audio/voiceCatalog';
import { VOICE_CLIPS } from '../audio/voiceClips.generated';
import { narration } from '../audio/narration';
import { store } from '../state/store';
import { soundEngine } from '../audio/soundEngine';
import { computeRenderDpr } from '../engine/appShell';
import { SPRITE_ASSETS, SPRITE_SIZES, type SpriteId } from '../assets/sprites.generated';
import { hasFallbackSprite } from '../graphics/fallbackSprites';
import {
  CHASSIS_SPECS,
  COURSE_LIST,
  computeContraptionStats,
  createDefaultMakerSave,
  loadMakerSave,
  sampleCourseTerrainY,
} from '../maker/makerCatalog';
import { ContraptionPhysics } from '../maker/contraptionPhysics';

function hasSubsetSum(nums: number[], target: number): boolean {
  const dp = new Set<number>([0]);
  for (const n of nums) {
    for (const prev of Array.from(dp)) {
      dp.add(prev + n);
    }
  }
  return dp.has(target);
}

describe('Vietnamese Curriculum & Letters', () => {
  it('contains all 29 Vietnamese alphabet letters with valid strokes', () => {
    expect(VIETNAMESE_LETTERS.length).toBe(29);
    const seen = new Set<string>();
    for (const item of VIETNAMESE_LETTERS) {
      expect(seen.has(item.letter)).toBe(false);
      seen.add(item.letter);
      expect(item.spokenName.length).toBeGreaterThan(2);
      expect(item.word.length).toBeGreaterThan(1);
      expect(item.sentence.length).toBeGreaterThan(4);
      expect(item.strokes.length).toBeGreaterThan(0);
      for (const stroke of item.strokes) {
        expect(stroke.length).toBeGreaterThanOrEqual(2);
        for (const [x, y] of stroke) {
          expect(x).toBeGreaterThanOrEqual(0);
          expect(x).toBeLessThanOrEqual(1);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(y).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it('contains 16 valid Vietnamese word puzzles', () => {
    expect(WORD_PUZZLES.length).toBe(16);
    for (const p of WORD_PUZZLES) {
      expect(p.letters.join('')).toBe(p.word);
      expect(p.spokenWord.length).toBeGreaterThan(0);
    }
  });
});

describe('Math & Logic Generators', () => {
  it('generates valid counting, balance, add/sub, compare, pattern, and sort tasks across levels 1-3', () => {
    for (const age of ['3-4', '5-6'] as const) {
      for (const level of [1, 2, 3] as const) {
        for (let i = 0; i < 20; i++) {
          const c = generateCountTask(age, level);
          expect(c.count).toBeGreaterThanOrEqual(1);
          expect(c.options).toContain(c.count);
          expect(c.options.length).toBe(level === 1 ? 3 : 4);

          const b = generateBalanceTask(age, level);
          expect(b.target).toBeGreaterThan(0);
          expect(hasSubsetSum(b.weights, b.target)).toBe(true);

          const a = generateAddSubTask(age, level);
          expect(a.answer).toBeGreaterThanOrEqual(0);
          expect(a.options).toContain(a.answer);
          expect(a.options.length).toBe(level === 1 ? 3 : 4);

          const cmp = generateCompareTask(age, level);
          expect(['>', '<', '=']).toContain(cmp.answer);

          const pat = generatePatternTask(age, level);
          expect(pat.sequence.length).toBeGreaterThanOrEqual(4);
          expect(pat.options.length).toBe(level === 3 ? 4 : 3);
          expect(
            pat.options.some((o) => o.shape === pat.answer.shape && o.color === pat.answer.color)
          ).toBe(true);
        }
      }
    }

    expect(generateSortTask(1).length).toBe(3);
    expect(generateSortTask(2).length).toBe(4);
    expect(generateSortTask(3).length).toBe(6);
    expect(PUZZLE_BLUEPRINTS.length).toBe(8);

    const deck = generateMemoryDeck(2);
    expect(deck.length).toBe(8);
  });
});

describe('Family Bonding, Store & Audio Infrastructure', () => {
  beforeEach(() => {
    store.resetProgress();
    store.update({ childName: 'Minh Khang', dadLabel: 'Ba', momLabel: 'Má' });
  });

  it('interpolates childName, dadLabel, momLabel and tracks stars/levels/volume', () => {
    expect(BONDING_CARDS.length).toBe(12);
    expect(EMOTION_CARDS.length).toBe(5);
    expect(store.formatPrompt('Chào {name}, ôm {dad} {mom}!')).toBe('Chào Minh Khang, ôm Ba Má!');

    store.addStars('town', 2);
    store.addStars('family', 3);
    expect(store.getTotalStars()).toBe(5);

    store.update({ voiceVolume: -0.5, musicVolume: 2.0 });
    expect(store.getState().voiceVolume).toBe(0);
    expect(store.getState().musicVolume).toBe(1);
    store.update({ voiceVolume: 0.85, musicVolume: 0.42 });

    store.setWorldLevel('math', 1);
    expect(store.recordWorldWin('math', 1).leveledUp).toBe(false);
    expect(store.recordWorldWin('math', 1).leveledUp).toBe(false);
    expect(store.recordWorldWin('math', 1).leveledUp).toBe(true);
    expect(store.getWorldLevel('math')).toBe(2);
  });

  it('caps DPR smartly on high-DPI tablets and gates SFX cooldowns', () => {
    const tabletCssDpr = computeRenderDpr(1280, 800, 2.0);
    expect(tabletCssDpr).toBeGreaterThanOrEqual(1.0);
    expect(tabletCssDpr).toBeLessThanOrEqual(1.65);

    soundEngine.resetCooldowns();
    expect(soundEngine.allowSfx('k1', 200, 1000)).toBe(true);
    expect(soundEngine.allowSfx('k1', 200, 1050)).toBe(false);
    expect(soundEngine.allowSfx('k1', 200, 1200)).toBe(true);
    soundEngine.resetCooldowns();
  });

  it('bundles valid MP3 Southern Vietnamese voice clips for every catalog entry', () => {
    expect(VOICE_CATALOG.length).toBeGreaterThanOrEqual(100);
    for (const item of VOICE_CATALOG) {
      const uri = VOICE_CLIPS[item.id];
      expect(typeof uri).toBe('string');
      expect(uri.startsWith('data:audio/mpeg;base64,')).toBe(true);
      expect(uri.length).toBeGreaterThan(500);
    }

    // Even in 'minimal' chatter mode, intros MUST play!
    store.update({ voiceChatter: 'minimal', voiceMode: 'parent_priority' });
    narration.stopSpeak();
    narration.speak('Chào con đến Xưởng Chế Tạo!', {
      clipId: 'maker_welcome',
      priority: 'intro',
    });
    expect(narration.getCurrentBubble().text).toContain('Xưởng Chế Tạo');
    narration.stopSpeak();
    narration.speak('Câu phụ', { priority: 'chatter' });
    expect(narration.getCurrentBubble().text).toBe('');
  });
});

describe('Xưởng Chế Tạo 2.5D (v4.0.0)', () => {
  it('bundles 14 hand-painted WebP sprites and covers remaining 6 with matched gouache fallbacks', () => {
    const allKeys = Object.keys(SPRITE_SIZES) as SpriteId[];
    expect(allKeys.length).toBe(20);
    let webpCount = 0;
    for (const k of allKeys) {
      expect(SPRITE_SIZES[k].w).toBeGreaterThan(0);
      expect(SPRITE_SIZES[k].h).toBeGreaterThan(0);
      const uri = SPRITE_ASSETS[k];
      if (uri) {
        expect(uri.startsWith('data:image/webp;base64,')).toBe(true);
        expect(uri.length).toBeGreaterThan(500);
        webpCount += 1;
      } else {
        expect(hasFallbackSprite(k)).toBe(true);
      }
    }
    expect(webpCount).toBeGreaterThanOrEqual(14);
  });

  it('computes authentic part physics stats for wheels, floats, wings, rotors, and jets', () => {
    const stockCar = computeContraptionStats(CHASSIS_SPECS.car.defaultBuild);
    const monsterCar = computeContraptionStats({
      ...CHASSIS_SPECS.car.defaultBuild,
      bottomFront: 'wheel_monster',
      bottomRear: 'wheel_monster',
    });
    const floatCar = computeContraptionStats({
      ...CHASSIS_SPECS.car.defaultBuild,
      bottomFront: 'float',
      bottomRear: 'float',
    });
    const flyingCar = computeContraptionStats({
      chassis: 'car',
      bottomFront: 'wheel_normal',
      bottomRear: 'wheel_normal',
      top: 'propeller',
      back: 'jet',
    });

    expect(monsterCar.mudGrip).toBeGreaterThan(stockCar.mudGrip);
    expect(floatCar.buoyancy).toBeGreaterThan(0.8);
    expect(stockCar.buoyancy).toBeLessThan(0.5);
    expect(flyingCar.canFly).toBe(true);
    expect(flyingCar.jetThrust).toBeGreaterThan(0.5);
  });

  it('runs real Matter.js contraption driving, water buoyancy, duck rescue, and flight', () => {
    // 1. Driving forward on Hills increases X safely without NaN
    const carSim = new ContraptionPhysics(CHASSIS_SPECS.car.defaultBuild, 'hills', 1);
    const startX = carSim.getX();
    for (let i = 0; i < 120; i++) {
      carSim.step(1 / 60, { gas: true, reverse: false, fly: false, spray: false }, i / 60);
    }
    expect(carSim.getX()).toBeGreaterThan(startX + 200);
    expect(Number.isFinite(carSim.getY())).toBe(true);
    carSim.dispose();

    // 2. Float boat stays higher on lagoon water than non-buoyant car (which triggers duck rescue!)
    const boatSim = new ContraptionPhysics(CHASSIS_SPECS.boat.defaultBuild, 'lagoon', 1);
    const sinkSim = new ContraptionPhysics(CHASSIS_SPECS.car.defaultBuild, 'lagoon', 1);
    let rescued = false;
    for (let i = 0; i < 200; i++) {
      boatSim.step(1 / 60, { gas: true, reverse: false, fly: false, spray: false }, i / 60);
      const ev = sinkSim.step(1 / 60, { gas: true, reverse: false, fly: false, spray: false }, i / 60);
      if (ev.duckRescue) rescued = true;
    }
    expect(rescued || sinkSim.duckRescueActive || sinkSim.inWater).toBe(true);
    expect(boatSim.sinking).toBe(false);
    boatSim.dispose();
    sinkSim.dispose();

    // 3. Propeller plane climbs upward when holding fly
    const planeSim = new ContraptionPhysics(CHASSIS_SPECS.plane.defaultBuild, 'sky', 1);
    const planeStartY = planeSim.getY();
    for (let i = 0; i < 90; i++) {
      planeSim.step(1 / 60, { gas: true, reverse: false, fly: true, spray: false }, i / 60);
    }
    expect(planeSim.getY()).toBeLessThan(planeStartY - 80);
    planeSim.dispose();
  });

  it('keeps course terrain bounded across all 4 courses and loads default save safely', () => {
    for (const c of COURSE_LIST) {
      for (const lv of [1, 2, 3] as const) {
        for (let x = 0; x <= c.length; x += 200) {
          const y = sampleCourseTerrainY(x, c.id, lv);
          expect(Number.isFinite(y)).toBe(true);
          expect(y).toBeGreaterThanOrEqual(420);
          expect(y).toBeLessThanOrEqual(670);
        }
      }
    }
    const def = createDefaultMakerSave();
    expect(def.courseId).toBe('hills');
    expect(loadMakerSave().build.chassis).toBe('car');
  });
});
