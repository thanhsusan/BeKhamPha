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
import { FOSSIL_STAGES, generateFossilMemoryDeck } from '../data/fossilMemoryData';
import {
  DEFAULT_CUSTOM_VEHICLE,
  DRIVE_BIOMES,
  RAIL_STATIONS,
  generateTrackObjects,
  getTrackLength,
  getVehiclePhysicsStats,
  randomFunnyVehicle,
  sampleRailCurve,
  sampleTerrainY,
  sampleTwoWheelPose,
} from '../data/vehicleWorldData';
import {
  ADVENTURE_BIOMES,
  CLINIC_AILMENTS,
  CLINIC_TOOLS,
  DEFAULT_DINO_PARTNER,
  DINO_FOODS,
  DINO_SPECIES,
  generateAdventureItems,
  generateClinicCase,
  getAdventureLength,
  isFoodFavoriteForSpecies,
  sampleDinoTerrainY,
} from '../data/dinoWorldData';
import {
  ALL_WORD_TRAINS,
  DIACRITIC_TWINS,
  EXTRA_WORD_PUZZLES,
  LETTER_GROUPS,
  TRACE_BUDDIES,
  generateMonsterRound,
  generateSkyDistractors,
  generateWordCrateOptions,
  generateWordTrainPool,
  getSkyTargetGoal,
  hasVietnameseDiacritic,
} from '../data/letterWorldData';
import {
  ADVENTURE_CHAPTERS,
  QUEST_VOICE_MAP,
  createDefaultAdventureSave,
  generateRoadProps,
  getChapterRoadLength,
  getChapterStopPositions,
  loadAdventureSave,
  sampleAdventureTerrainY,
  sampleAdventureWheelPose,
} from '../adventure/adventureData';
import Matter from 'matter-js';
import { PhysicsSandbox } from '../engine/physics';
import { computeRenderDpr } from '../engine/appShell';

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
        for (let i = 0; i < 30; i++) {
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
          expect(pat.options.some((o) => o.shape === pat.answer.shape && o.color === pat.answer.color)).toBe(true);
        }
      }
    }

    expect(generateSortTask(1).length).toBe(3);
    expect(generateSortTask(2).length).toBe(4);
    expect(generateSortTask(3).length).toBe(6);
    expect(PUZZLE_BLUEPRINTS.length).toBe(8);
    for (const bp of PUZZLE_BLUEPRINTS) {
      for (const s of bp.slots) {
        expect(s.x - s.w * 0.5).toBeGreaterThanOrEqual(340);
        expect(s.x + s.w * 0.5).toBeLessThanOrEqual(940);
        expect(s.y - s.h * 0.5).toBeGreaterThanOrEqual(160);
        expect(s.y + s.h * 0.5).toBeLessThanOrEqual(440);
      }
    }

    for (const [level, expectedLen] of [
      [1, 6],
      [2, 8],
      [3, 12],
    ] as const) {
      const deck = generateMemoryDeck(level);
      expect(deck.length).toBe(expectedLen);
      const counts = new Map<string, number>();
      for (const card of deck) {
        counts.set(card.pairId, (counts.get(card.pairId) ?? 0) + 1);
      }
      for (const cnt of counts.values()) {
        expect(cnt).toBe(2);
      }
    }
  });
});

describe('Family Bonding & Store', () => {
  beforeEach(() => {
    store.resetProgress();
    store.update({ childName: 'Minh Khang', dadLabel: 'Ba', momLabel: 'Má' });
  });

  it('interpolates childName, dadLabel, momLabel in prompts and tracks stars', () => {
    expect(BONDING_CARDS.length).toBe(12);
    expect(EMOTION_CARDS.length).toBe(5);
    const formatted = store.formatPrompt('Chào {name}, hãy ôm {dad} và {mom} nhé!');
    expect(formatted).toBe('Chào Minh Khang, hãy ôm Ba và Má nhé!');

    store.addStars('town', 2);
    store.addStars('family', 3);
    expect(store.getTotalStars()).toBe(5);

    store.markLetterTraced('Ă');
    store.markLetterTraced('Ă');
    expect(store.getState().tracedLetters).toEqual(['Ă']);

    expect(store.getState().musicEnabled).toBe(true);
    expect(store.getState().musicVolume).toBeGreaterThan(0);
    expect(store.getState().voiceVolume).toBe(0.85);
    expect(store.getState().voiceMode).toBe('parent_priority');
    expect(store.getState().voiceChatter).toBe('minimal');

    store.update({ musicEnabled: false, musicVolume: 0.25, voiceVolume: 0.4, voiceMode: 'recorded_only' });
    expect(store.getState().musicEnabled).toBe(false);
    expect(store.getState().musicVolume).toBe(0.25);
    expect(store.getState().voiceVolume).toBe(0.4);
    expect(store.getState().voiceEnabled).toBe(false);
    expect(store.getState().parentVoiceEnabled).toBe(true);

    store.update({ voiceVolume: -0.5, musicVolume: 2.0 });
    expect(store.getState().voiceVolume).toBe(0);
    expect(store.getState().musicVolume).toBe(1);
    store.update({ voiceVolume: 1.8 });
    expect(store.getState().voiceVolume).toBe(1);

    store.setWorldLevel('math', 1);
    const w1 = store.recordWorldWin('math', 1);
    const w2 = store.recordWorldWin('math', 1);
    const w3 = store.recordWorldWin('math', 1);
    expect(w1.leveledUp).toBe(false);
    expect(w2.leveledUp).toBe(false);
    expect(w3.leveledUp).toBe(true);
    expect(w3.newLevel).toBe(2);
    expect(store.getWorldLevel('math')).toBe(2);

    store.setParentSlotEnabled('praise_2', false);
    expect(store.isParentSlotEnabled('praise_2')).toBe(false);
    expect(store.isParentSlotEnabled('praise')).toBe(true);
  });

  it('bundles valid base64 MP3 Vietnamese voice clips for every catalog entry', () => {
    expect(VOICE_CATALOG.length).toBeGreaterThanOrEqual(155);
    for (const item of VOICE_CATALOG) {
      const uri = VOICE_CLIPS[item.id];
      expect(typeof uri).toBe('string');
      expect(uri.startsWith('data:audio/mpeg;base64,')).toBe(true);
      expect(uri.length).toBeGreaterThan(500);
    }

    const requiredIntros = [
      'home_repeat',
      'town_world_intro',
      'town_drive_intro',
      'town_garage_intro',
      'town_rescue_fire',
      'town_rescue_airlift',
      'town_rescue_wash',
      'town_rail_intro',
      'dino_world_intro',
      'dino_nursery_intro',
      'dino_adventure_intro',
      'fossil_dig_intro',
      'dino_clinic_intro',
      'letters_world_intro',
      'letters_monster_intro',
      'letters_catch_intro',
      'letters_train_intro',
      'math_world_intro',
      'logic_world_intro',
      'family_world_intro',
      'family_cook_stir',
      'family_cook_serve',
      'family_bonding_intro',
    ];
    for (const id of requiredIntros) {
      expect(VOICE_CLIPS[id]).toBeDefined();
      expect(VOICE_CLIPS[id].startsWith('data:audio/mpeg;base64,')).toBe(true);
    }

    // Even in 'minimal' chatter mode, intros MUST play while filler chatter stays muted!
    store.update({ voiceChatter: 'minimal', voiceMode: 'parent_priority' });
    narration.stopSpeak();
    narration.speak('Thành phố Xe cộ nè!', { clipId: 'town_world_intro', priority: 'intro' });
    expect(narration.getCurrentBubble().text).toContain('Thành phố Xe cộ');
    narration.stopSpeak();
    narration.speak('Câu phụ linh tinh', { priority: 'chatter' });
    expect(narration.getCurrentBubble().text).toBe('');
  });
});

describe('Physics Realism & Render Performance', () => {
  it('uses sleeping, weighty gravity, low wall bounce, and velocity clamping', () => {
    const sandbox = new PhysicsSandbox({ enableFoley: false });
    expect(sandbox.engine.enableSleeping).toBe(true);
    expect(sandbox.engine.gravity.y).toBeGreaterThanOrEqual(1.5);
    expect(sandbox.engine.positionIterations).toBeGreaterThanOrEqual(8);

    const walls = Matter.Composite.allBodies(sandbox.world).filter((b) => b.isStatic);
    expect(walls.length).toBe(4);
    for (const w of walls) {
      expect(w.restitution).toBeLessThanOrEqual(0.08);
    }

    const block = Matter.Bodies.rectangle(640, 200, 60, 60, {
      restitution: 0.04,
      friction: 0.9,
      frictionStatic: 0.95,
      frictionAir: 0.035,
    });
    sandbox.addBody(block, { kind: 'crate', material: 'wood', draggable: true });

    let maxSpeedSeen = 0;
    for (let i = 0; i < 90; i++) {
      sandbox.step(1 / 60);
      const spd = Math.hypot(block.velocity.x, block.velocity.y);
      if (spd > maxSpeedSeen) maxSpeedSeen = spd;
    }
    // Large stutter frame must not blow up stack velocity
    sandbox.step(0.1);
    const afterLagSpd = Math.hypot(block.velocity.x, block.velocity.y);
    expect(maxSpeedSeen).toBeLessThanOrEqual(11.5);
    expect(afterLagSpd).toBeLessThan(0.8);
    expect(block.position.y).toBeGreaterThan(600);
    expect(block.position.y).toBeLessThanOrEqual(700);

    // Drag and rapid flick release must damp launch velocity (no slingshot!)
    sandbox.startDrag(1, block.position.x, block.position.y, block);
    sandbox.moveDrag(1, 1000, 120);
    for (let i = 0; i < 6; i++) sandbox.step(1 / 60);
    sandbox.endDrag(1);
    const releaseSpd = Math.hypot(block.velocity.x, block.velocity.y);
    expect(releaseSpd).toBeLessThanOrEqual(9.0);

    sandbox.dispose();
  });

  it('caps DPR smartly on high-DPI tablets to preserve smooth 60 FPS', () => {
    const tabletCssDpr = computeRenderDpr(1280, 800, 2.0);
    expect(tabletCssDpr).toBeGreaterThanOrEqual(1.0);
    expect(tabletCssDpr).toBeLessThanOrEqual(1.65);
    expect(1280 * 800 * tabletCssDpr * tabletCssDpr).toBeLessThanOrEqual(1_950_000);

    const hugeCssDpr = computeRenderDpr(2560, 1600, 2.5);
    expect(hugeCssDpr).toBe(1.0);
  });

  it('exposes all 6 new playful cartoon soundEngine SFX safely in Node', () => {
    expect(() => soundEngine.playBoing()).not.toThrow();
    expect(() => soundEngine.playSneeze()).not.toThrow();
    expect(() => soundEngine.playSqueakDuck()).not.toThrow();
    expect(() => soundEngine.playGiggle()).not.toThrow();
    expect(() => soundEngine.playPartyHorn()).not.toThrow();
    expect(() => soundEngine.playWashFoam()).not.toThrow();
    expect(() => soundEngine.playIceCreamJingle()).not.toThrow();
    expect(() => soundEngine.playBurp()).not.toThrow();
    expect(() => soundEngine.playPterodactylCry()).not.toThrow();
  });

  it('enforces per-SFX cooldown gating to prevent rapid audio looping', () => {
    soundEngine.resetCooldowns();
    expect(soundEngine.allowSfx('test_beep', 200, 1000)).toBe(true);
    expect(soundEngine.allowSfx('test_beep', 200, 1050)).toBe(false);
    expect(soundEngine.allowSfx('test_beep', 200, 1199)).toBe(false);
    expect(soundEngine.allowSfx('test_other', 200, 1050)).toBe(true);
    expect(soundEngine.allowSfx('test_beep', 200, 1200)).toBe(true);
    soundEngine.resetCooldowns();
  });

  it('generates valid 6-stage combined Fossil Memory decks with exact pair counts and surprises', () => {
    expect(FOSSIL_STAGES.length).toBe(6);
    let prevTotal = 0;
    for (const stage of FOSSIL_STAGES) {
      const expectedTotal = stage.cols * stage.rows;
      expect(stage.pairCount * 2 + stage.surprises.length).toBe(expectedTotal);
      expect(expectedTotal).toBeGreaterThanOrEqual(prevTotal);
      prevTotal = expectedTotal;

      const deck = generateFossilMemoryDeck(stage.id);
      expect(deck.length).toBe(expectedTotal);

      const pairCounts = new Map<string, number>();
      let surpriseCount = 0;
      for (const card of deck) {
        if (card.kind === 'pair') {
          pairCounts.set(card.pairId, (pairCounts.get(card.pairId) ?? 0) + 1);
        } else {
          surpriseCount += 1;
        }
      }
      expect(pairCounts.size).toBe(stage.pairCount);
      for (const cnt of pairCounts.values()) {
        expect(cnt).toBe(2);
      }
      expect(surpriseCount).toBe(stage.surprises.length);
    }
  });

  it('validates rebuilt Vehicle World data, terrain bounds, and track objects', () => {
    expect(DRIVE_BIOMES.length).toBe(4);
    expect(RAIL_STATIONS.length).toBe(4);
    expect(DEFAULT_CUSTOM_VEHICLE.body).toBe('racer');
    const silly = randomFunnyVehicle();
    expect(['racer', 'dump', 'fire', 'ice_cream', 'police']).toContain(silly.body);

    for (let b = 0; b < DRIVE_BIOMES.length; b++) {
      for (let x = 0; x <= 4600; x += 200) {
        const y = sampleTerrainY(x, b);
        expect(y).toBeGreaterThanOrEqual(430);
        expect(y).toBeLessThanOrEqual(580);
      }
    }

    for (const lv of [1, 2, 3] as const) {
      const len = getTrackLength(lv);
      const objs = generateTrackObjects(len, lv);
      expect(objs.some((o) => o.kind === 'ramp')).toBe(true);
      expect(objs.some((o) => o.kind === 'star')).toBe(true);
      expect(objs.some((o) => o.kind === 'mud')).toBe(true);
      expect(objs.some((o) => o.kind === 'carwash')).toBe(true);
      for (const o of objs) {
        expect(o.x).toBeGreaterThan(200);
        expect(o.x).toBeLessThan(len);
      }
    }

    const monsterStats = getVehiclePhysicsStats({
      ...DEFAULT_CUSTOM_VEHICLE,
      wheel: 'monster',
    });
    const normalStats = getVehiclePhysicsStats({
      ...DEFAULT_CUSTOM_VEHICLE,
      wheel: 'normal',
    });
    expect(monsterStats.mudGrip).toBeGreaterThan(normalStats.mudGrip);
    expect(monsterStats.jumpVel).toBeGreaterThan(normalStats.jumpVel);

    const racerRocket = getVehiclePhysicsStats({
      ...DEFAULT_CUSTOM_VEHICLE,
      body: 'racer',
      roof: 'rocket',
    });
    const dumpStock = getVehiclePhysicsStats({
      ...DEFAULT_CUSTOM_VEHICLE,
      body: 'dump',
      roof: 'none',
    });
    expect(racerRocket.maxSpeed).toBeGreaterThan(dumpStock.maxSpeed);

    for (let b = 0; b < DRIVE_BIOMES.length; b++) {
      for (let x = 0; x <= 4600; x += 200) {
        const pose = sampleTwoWheelPose(x, b);
        expect(pose.groundY).toBeGreaterThanOrEqual(430);
        expect(pose.groundY).toBeLessThanOrEqual(580);
        expect(Number.isFinite(pose.pitch)).toBe(true);
        expect(Math.abs(pose.pitch)).toBeLessThan(0.6);
      }
    }

    const p0 = sampleRailCurve(0, [640, 384], [640, 248], [245, 248]);
    const pMid = sampleRailCurve(0.5, [640, 384], [640, 248], [245, 248]);
    const p1 = sampleRailCurve(1, [640, 384], [640, 248], [245, 248]);
    expect(p0.x).toBeCloseTo(640);
    expect(p0.y).toBeCloseTo(384);
    expect(p1.x).toBeCloseTo(245);
    expect(p1.y).toBeCloseTo(248);
    expect(pMid.x).toBeLessThan(640);
    expect(pMid.x).toBeGreaterThan(245);
    expect(Number.isFinite(pMid.angle)).toBe(true);
  });

  it('validates rebuilt Dino Valley data, terrain bounds, adventure items, and clinic cases', () => {
    expect(DINO_SPECIES.length).toBe(5);
    const ids = new Set(DINO_SPECIES.map((s) => s.id));
    expect(ids.size).toBe(5);
    expect(DINO_SPECIES.some((s) => s.diet === 'herbivore')).toBe(true);
    expect(DINO_SPECIES.some((s) => s.diet === 'carnivore')).toBe(true);
    for (const s of DINO_SPECIES) {
      expect(s.factSpeech.length).toBeGreaterThan(10);
      expect(s.sizeBadge.length).toBeGreaterThan(5);
    }

    expect(DEFAULT_DINO_PARTNER.species).toBe('trex');
    expect(DINO_FOODS.length).toBe(7);
    expect(isFoodFavoriteForSpecies('meat', 'trex')).toBe('love');
    expect(isFoodFavoriteForSpecies('fern', 'trex')).toBe('mismatch');
    expect(isFoodFavoriteForSpecies('fern', 'stego')).toBe('love');
    expect(isFoodFavoriteForSpecies('chili', 'ankylo')).toBe('funny');

    expect(ADVENTURE_BIOMES.length).toBe(3);
    for (let b = 0; b < ADVENTURE_BIOMES.length; b++) {
      for (let x = 0; x <= 4600; x += 200) {
        const y = sampleDinoTerrainY(x, b);
        expect(y).toBeGreaterThanOrEqual(430);
        expect(y).toBeLessThanOrEqual(580);
      }
    }

    const expectedEggs: Record<1 | 2 | 3, number> = { 1: 4, 2: 6, 3: 8 };
    for (const lv of [1, 2, 3] as const) {
      const len = getAdventureLength(lv);
      const items = generateAdventureItems(len, lv);
      expect(items.filter((i) => i.kind === 'egg').length).toBe(expectedEggs[lv]);
      expect(items.some((i) => i.kind === 'mushroom')).toBe(true);
      expect(items.some((i) => i.kind === 'star')).toBe(true);
      expect(items.some((i) => i.kind === 'mud')).toBe(true);
      expect(items.some((i) => i.kind === 'waterfall')).toBe(true);
      expect(items.some((i) => i.kind === 'chili')).toBe(true);
      for (const it of items) {
        expect(it.x).toBeGreaterThan(200);
        expect(it.x).toBeLessThan(len);
      }
    }

    const validTools = new Set(CLINIC_TOOLS.map((t) => t.id));
    for (const lv of [1, 2, 3] as const) {
      for (const sp of DINO_SPECIES) {
        const cc = generateClinicCase(lv, sp.id);
        expect(cc.ailments.length).toBe(lv);
        expect(new Set(cc.ailments).size).toBe(lv);
        for (const a of cc.ailments) {
          expect(validTools.has(CLINIC_AILMENTS[a].requiredTool)).toBe(true);
        }
      }
    }
  });

  it('validates rebuilt Vietnamese Letters World data, diacritic groups, and generators', () => {
    expect(LETTER_GROUPS.length).toBe(8);
    const allIdx = LETTER_GROUPS.flatMap((g) => g.indices);
    expect(allIdx.length).toBe(29);
    expect(new Set(allIdx).size).toBe(29);
    for (let i = 0; i < 29; i++) {
      expect(allIdx).toContain(i);
    }

    for (const ch of ['Ă', 'Â', 'Đ', 'Ê', 'Ô', 'Ơ', 'Ư']) {
      expect(hasVietnameseDiacritic(ch)).toBe(true);
    }
    expect(hasVietnameseDiacritic('A')).toBe(false);
    expect(hasVietnameseDiacritic('B')).toBe(false);
    expect(DIACRITIC_TWINS.A).toEqual(['Ă', 'Â']);

    const expectedCounts: Record<1 | 2 | 3, number> = { 1: 3, 2: 4, 3: 5 };
    for (const lv of [1, 2, 3] as const) {
      for (const idx of [0, 5, 16, 24]) {
        const round = generateMonsterRound(idx, lv);
        expect(round.cookieIndices.length).toBe(expectedCounts[lv]);
        expect(new Set(round.cookieIndices).size).toBe(expectedCounts[lv]);
        expect(round.cookieIndices).toContain(idx);
        for (const ci of round.cookieIndices) {
          expect(ci).toBeGreaterThanOrEqual(0);
          expect(ci).toBeLessThan(29);
        }
      }
    }
    const lv3A = generateMonsterRound(0, 3);
    expect(lv3A.cookieIndices.some((ci) => ci === 1 || ci === 2)).toBe(true);

    expect(TRACE_BUDDIES.length).toBe(4);
    expect(getSkyTargetGoal(1)).toBe(3);
    expect(getSkyTargetGoal(2)).toBe(4);
    expect(getSkyTargetGoal(3)).toBe(5);

    const distractors = generateSkyDistractors(0, 3, 3);
    expect(distractors.length).toBe(3);
    expect(new Set(distractors).size).toBe(3);
    expect(distractors).not.toContain(0);

    expect(EXTRA_WORD_PUZZLES.length).toBe(8);
    expect(ALL_WORD_TRAINS.length).toBe(24);
    for (const p of ALL_WORD_TRAINS) {
      expect(p.letters.join('')).toBe(p.word);
    }

    for (const age of ['3-4', '5-6'] as const) {
      for (const lv of [1, 2, 3] as const) {
        const pool = generateWordTrainPool(lv, age);
        expect(pool.length).toBeGreaterThan(0);
        const sample = pool[0];
        const crates = generateWordCrateOptions(sample, lv);
        expect(crates.length).toBe(sample.letters.length + (lv - 1));
        for (const ch of sample.letters) {
          expect(crates).toContain(ch);
        }
      }
    }
  });
});

describe('Unified Adventure Overhaul (v3.0.0)', () => {
  it('defines 4 cohesive chapters, 9 quests, and valid offline Southern voice clips', () => {
    expect(ADVENTURE_CHAPTERS.length).toBe(4);
    expect(Object.keys(QUEST_VOICE_MAP).length).toBe(9);
    const seenStops = new Set<string>();
    for (const ch of ADVENTURE_CHAPTERS) {
      expect(VOICE_CLIPS[ch.introClipId]).toBeDefined();
      expect(VOICE_CLIPS[ch.introClipId].startsWith('data:audio/mpeg;base64,')).toBe(true);
      expect(ch.stops.length).toBe(2);
      for (const s of ch.stops) {
        seenStops.add(s);
        expect(QUEST_VOICE_MAP[s]).toBeDefined();
      }
    }
    expect(seenStops.size).toBe(8);
    expect(ADVENTURE_CHAPTERS[3].hasFamilyCampFinale).toBe(true);

    for (const meta of Object.values(QUEST_VOICE_MAP)) {
      const uri = VOICE_CLIPS[meta.clipId];
      expect(typeof uri).toBe('string');
      expect(uri.startsWith('data:audio/mpeg;base64,')).toBe(true);
      expect(uri.length).toBeGreaterThan(500);
    }

    for (const id of ['adv_title_intro', 'adv_pitstop_intro', 'adv_drive_tip', 'adv_chapter_clear']) {
      expect(VOICE_CLIPS[id]).toBeDefined();
      expect(VOICE_CLIPS[id].startsWith('data:audio/mpeg;base64,')).toBe(true);
    }

    store.update({ voiceChatter: 'minimal', voiceMode: 'parent_priority' });
    narration.stopSpeak();
    narration.speak(ADVENTURE_CHAPTERS[0].introText, {
      clipId: 'adv_ch1_intro',
      priority: 'intro',
    });
    expect(narration.getCurrentBubble().text).toContain('Chặng một');
  });

  it('keeps terrain bounded, flat at starts/stops, and props clear of quest zones', () => {
    for (let chIdx = 0; chIdx < 4; chIdx++) {
      for (const lv of [1, 2, 3] as const) {
        const len = getChapterRoadLength(lv);
        const stops = getChapterStopPositions(len);
        // Flat start & stops
        expect(Math.abs(sampleAdventureTerrainY(120, chIdx, stops, len) - 530)).toBeLessThan(2);
        for (const sx of stops) {
          expect(Math.abs(sampleAdventureTerrainY(sx, chIdx, stops, len) - 530)).toBeLessThan(2);
        }
        for (let x = 0; x <= len; x += 150) {
          const y = sampleAdventureTerrainY(x, chIdx, stops, len);
          expect(y).toBeGreaterThanOrEqual(460);
          expect(y).toBeLessThanOrEqual(565);
          const pose = sampleAdventureWheelPose(x, chIdx, stops, len);
          expect(Number.isFinite(pose.pitch)).toBe(true);
          expect(Math.abs(pose.pitch)).toBeLessThan(0.5);
        }

        const props = generateRoadProps(len, chIdx, lv, stops);
        expect(props.some((p) => p.kind === 'ramp')).toBe(true);
        expect(props.some((p) => p.kind === 'star')).toBe(true);
        expect(props.some((p) => p.kind === 'duck')).toBe(true);
        expect(props.some((p) => p.kind === 'mud')).toBe(true);
        expect(props.some((p) => p.kind === 'waterfall')).toBe(true);
        for (const p of props) {
          for (const sx of stops) {
            expect(Math.abs(p.x - sx)).toBeGreaterThanOrEqual(180);
          }
        }
      }
    }
  });

  it('creates and loads default AdventureSave safely in Node without localStorage', () => {
    const def = createDefaultAdventureSave();
    expect(def.chapterIdx).toBe(0);
    expect(def.dino).toBe('trex');
    expect(def.rescuedDinos).toContain('trex');
    const loaded = loadAdventureSave();
    expect(loaded.chapterIdx).toBe(0);
    expect(loaded.vehicle.body).toBe('racer');
  });
});
