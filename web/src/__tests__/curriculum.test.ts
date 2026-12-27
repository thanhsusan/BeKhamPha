import { describe, it, expect, beforeEach } from 'vitest';
import { VIETNAMESE_LETTERS, WORD_PUZZLES } from '../data/vietnameseLetters';
import { BONDING_CARDS, EMOTION_CARDS } from '../data/familyData';
import { VOICE_CATALOG } from '../audio/voiceCatalog';
import { VOICE_CLIPS } from '../audio/voiceClips.generated';
import { narration } from '../audio/narration';
import { store } from '../state/store';
import { soundEngine } from '../audio/soundEngine';
import { computeRenderDpr } from '../engine/appShell';
import { MarbleMachineSimulation } from '../toys/marbleMachineLogic';
import {
  createBusyBoardState,
  dragAbacusBead,
  getAbacusTotal,
  getBlendedBulbColor,
  getCurrentSurprise,
  rotateBusyGears,
  setAbacusRow,
  setZipperProgress,
  toggleBusySwitch,
  toggleDoorLatch,
  toggleSecretDoor,
} from '../toys/busyBoardLogic';
import {
  CROSSING_PROGRESS,
  addTrainCar,
  boardPassenger,
  createTrainState,
  getTrainPositions,
  relightCampfire,
  removeTrainCar,
  sampleTrackSpline,
  stepTrainState,
  triggerWaterSpray,
} from '../toys/megaTrainLogic';
import {
  BLOB_SPECS,
  SEQ_ROW_DRUM,
  SEQ_ROW_SHAKER,
  SEQ_ROWS,
  clearSeqGrid,
  createMusicalBlobsState,
  cycleTempo,
  randomizeMusicalGrid,
  releaseBlobStretch,
  setBlobStretch,
  stepMusicalBlobs,
  toggleSeqPeg,
  triggerBlob,
} from '../toys/musicalBlobsLogic';
import {
  SYMMETRY_COLS,
  SYMMETRY_ROWS,
  TANGRAM_PUZZLES,
  createSymmetryBoardState,
  createTangramPuzzleState,
  eraseSymmetryTile,
  getMirroredCoords,
  placeSymmetryTile,
  trySnapTangramPiece,
} from '../toys/woodenTangramLogic';
import {
  addScaleBlock,
  computeProjectedStrokeProgress,
  createBalanceScaleState,
  createWordBoardState,
  getScaleSums,
  stepBalanceScale,
  tryPlaceWordTile,
} from '../toys/woodenBlocksLogic';

describe('Vietnamese Curriculum & Voice Catalog (v5.0.0)', () => {
  it('contains all 29 Vietnamese alphabet letters with valid strokes', () => {
    expect(VIETNAMESE_LETTERS.length).toBe(29);
    const seen = new Set<string>();
    for (const item of VIETNAMESE_LETTERS) {
      expect(seen.has(item.letter)).toBe(false);
      seen.add(item.letter);
      expect(item.spokenName.length).toBeGreaterThan(2);
      expect(item.word.length).toBeGreaterThan(1);
      expect(item.strokes.length).toBeGreaterThan(0);
    }
  });

  it('contains 16 valid Vietnamese word puzzles and bonding cards', () => {
    expect(WORD_PUZZLES.length).toBe(16);
    for (const p of WORD_PUZZLES) {
      expect(p.letters.join('')).toBe(p.word);
      expect(p.spokenWord.length).toBeGreaterThan(0);
    }
    expect(BONDING_CARDS.length).toBe(12);
    expect(EMOTION_CARDS.length).toBe(5);
  });

  it('bundles valid Southern Vietnamese MP3 clips for every catalog entry (no v4 maker_* clips)', () => {
    expect(VOICE_CATALOG.length).toBeGreaterThanOrEqual(95);
    expect(VOICE_CATALOG.some((c) => c.id.startsWith('maker_'))).toBe(false);
    for (const item of VOICE_CATALOG) {
      const uri = VOICE_CLIPS[item.id];
      expect(typeof uri).toBe('string');
      expect(uri.startsWith('data:audio/mpeg;base64,')).toBe(true);
      expect(uri.length).toBeGreaterThan(500);
    }

    store.update({ voiceChatter: 'minimal', voiceMode: 'parent_priority' });
    narration.stopSpeak();
    narration.speak('Chào con đến phòng đồ chơi gỗ!', {
      clipId: 'pok_shelf_welcome',
      priority: 'intro',
    });
    expect(narration.getCurrentBubble().text).toContain('phòng đồ chơi gỗ');
    narration.stopSpeak();
  });
});

describe('Store, Audio & Viewport Hygiene', () => {
  beforeEach(() => {
    store.resetProgress();
    store.update({ childName: 'Minh Khang', dadLabel: 'Ba', momLabel: 'Má' });
  });

  it('records quiet Montessori discoveries without firing level-up events', () => {
    let levelUpFired = false;
    store.onLevelUp(() => {
      levelUpFired = true;
    });
    store.recordDiscovery('logic', 2);
    store.recordDiscovery('math', 1);
    expect(store.getTotalStars()).toBe(3);
    expect(levelUpFired).toBe(false);
    expect(store.formatPrompt('Chào {name}, ôm {dad} {mom}!')).toBe('Chào Minh Khang, ôm Ba Má!');
  });

  it('caps DPR smartly on tablets and gates SFX cooldowns', () => {
    const tabletCssDpr = computeRenderDpr(1280, 800, 2.0);
    expect(tabletCssDpr).toBeGreaterThanOrEqual(1.0);
    expect(tabletCssDpr).toBeLessThanOrEqual(1.65);

    soundEngine.resetCooldowns();
    expect(soundEngine.allowSfx('bell_0', 65, 1000)).toBe(true);
    expect(soundEngine.allowSfx('bell_0', 65, 1020)).toBe(false);
    expect(soundEngine.allowSfx('bell_0', 65, 1100)).toBe(true);
    soundEngine.resetCooldowns();
  });
});

describe('Pok Pok Montessori Toys (v5.0.0)', () => {
  it('simulates Marble Machine physics, module rotation, bells, and elevator loop', () => {
    const sim = new MarbleMachineSimulation('chime_cascade');
    sim.setModule(0, 0, 'ramp_right');
    expect(sim.rotateModuleAt(0, 0)).toBe('ramp_left');
    sim.spawnBall(360, 'glass');
    let sawMovement = false;
    const startY = sim.balls[0].body.position.y;
    for (let i = 0; i < 160; i++) {
      sim.step(1 / 60);
      if (sim.balls[0].body.position.y > startY + 80 || sim.balls[0].inElevator) {
        sawMovement = true;
      }
    }
    expect(sawMovement).toBe(true);
    expect(Number.isFinite(sim.balls[0].body.position.x)).toBe(true);

    // Verify idle gear angularVel decays cleanly to exact 0 so compound bodies stop rotating
    sim.setModule(1, 1, 'gear');
    const gear = sim.getModule(1, 1)!;
    gear.angularVel = 0.05;
    for (let i = 0; i < 80; i++) sim.step(1 / 60);
    expect(gear.angularVel).toBe(0);
    sim.dispose();
  });

  it('handles Busy Board switch color mixing, linked gears, abacus, zipper, and door latch', () => {
    const st = createBusyBoardState();
    // Initially Red ON -> Red light
    expect(getBlendedBulbColor(st.switches).label).toBe('Màu đỏ');
    toggleBusySwitch(st, 1); // Red + Yellow -> Orange
    expect(getBlendedBulbColor(st.switches).label).toBe('Màu cam');
    toggleBusySwitch(st, 2); // Red + Yellow + Blue -> Warm white
    expect(getBlendedBulbColor(st.switches).label).toBe('Trắng ấm');

    const chirped = rotateBusyGears(st, Math.PI * 2.1);
    expect(chirped).toBe(true);
    // Both driven gears MUST rotate OPPOSITE to driver gear 0 per real spur-gear physics!
    const delta0 = st.gearAngles[0];
    expect(st.gearAngles[1] - 0.25).toBeCloseTo(-delta0 * (12 / 9), 3);
    expect(st.gearAngles[2] - 0.12).toBeCloseTo(-delta0 * (12 / 8), 3);

    // Dragging an abacus bead rightward increases its x position & pushes neighbors cleanly
    const beforeX = st.abacusBeadX[0][2];
    dragAbacusBead(st, 1, 2, 0.72);
    expect(st.abacusBeadX[0][2]).toBeGreaterThan(beforeX);
    expect(setAbacusRow(st, 1, 4) + 0).toBe(getAbacusTotal(st));
    expect(setAbacusRow(st, 2, 3)).toBe(7);

    const firstSurprise = getCurrentSurprise(st);
    setZipperProgress(st, 1);
    setZipperProgress(st, 0);
    expect(getCurrentSurprise(st)).not.toBe(firstSurprise);

    // Latch blocks secret door until slid open
    expect(toggleSecretDoor(st)).toBe(false);
    expect(toggleDoorLatch(st)).toBe(true);
    expect(toggleSecretDoor(st)).toBe(true);
  });

  it('drives Mega Train spline cars, passenger boarding, wash arch, and water garden', () => {
    const st = createTrainState();
    const p0 = sampleTrackSpline(0);
    const p1 = sampleTrackSpline(1);
    expect(Math.hypot(p0.x - p1.x, p0.y - p1.y)).toBeLessThan(0.01);

    expect(addTrainCar(st, 'water')).toBe(true);
    expect(getTrainPositions(st).length).toBe(st.cars.length + 1);
    expect(removeTrainCar(st)).toBe('water');
    expect(boardPassenger(st, 'bear')).toBe(true);

    const prevProg = st.progress;
    stepTrainState(st, 0.5);
    expect(st.progress).not.toBe(prevProg);

    triggerWaterSpray(st);
    expect(st.campfireLit).toBe(false);
    expect(st.flowerBloom).toBeGreaterThan(0.5);
    relightCampfire(st);
    expect(st.campfireLit).toBe(true);

    // Train MUST stop before a closed railroad crossing gate, then resume once opened!
    st.speedSetting = 2;
    st.progress = CROSSING_PROGRESS - 0.05;
    st.crossingDown = true;
    for (let i = 0; i < 40; i++) stepTrainState(st, 0.04);
    expect(st.waitingAtCrossing).toBe(true);
    const stoppedAt = st.progress;
    st.crossingDown = false;
    for (let i = 0; i < 20; i++) stepTrainState(st, 0.04);
    expect(st.progress).not.toBe(stoppedAt);
    expect(st.waitingAtCrossing).toBe(false);
  });

  it('sequences 8-blob Musical Blobs choir, harmony, pitch stretch, drum & shaker', () => {
    expect(BLOB_SPECS.length).toBe(8);
    expect(SEQ_ROWS).toBe(8);

    const st = createMusicalBlobsState();
    clearSeqGrid(st);
    expect(toggleSeqPeg(st, 5, 1)).toBe(true); // row 5 -> blob 0 (Đô) on step 1
    expect(toggleSeqPeg(st, 3, 1)).toBe(true); // row 3 -> blob 2 (Mi) on odd step 1 -> harmony blob 7
    expect(toggleSeqPeg(st, SEQ_ROW_DRUM, 1)).toBe(true);
    expect(toggleSeqPeg(st, SEQ_ROW_SHAKER, 1)).toBe(true);
    triggerBlob(st, 2);
    expect(st.blobJump[2]).toBe(1);
    expect(st.blobJump[1]).toBeGreaterThan(0);

    st.currentStep = 0;
    st.harmonyEnabled = true;
    let triggered = false;
    let drumFired = false;
    let shakerFired = false;
    let harmonyFired = false;
    for (let i = 0; i < 45; i++) {
      const res = stepMusicalBlobs(st, 0.02);
      if (res.triggeredBlobs.includes(0)) triggered = true;
      if (res.drumHit) drumFired = true;
      if (res.shakerHit) shakerFired = true;
      if (res.harmonyBlobs.includes(6) || res.harmonyBlobs.includes(7)) harmonyFired = true;
    }
    expect(triggered).toBe(true);
    expect(drumFired).toBe(true);
    expect(shakerFired).toBe(true);
    expect(harmonyFired).toBe(true);

    // Pitch stretch clamps and springs cleanly back to 0 on release
    setBlobStretch(st, 3, 0.85);
    expect(st.blobStretch[3]).toBeCloseTo(0.85, 2);
    expect(releaseBlobStretch(st, 3)).toBeGreaterThan(0.8);
    for (let i = 0; i < 90; i++) stepMusicalBlobs(st, 0.02);
    expect(Math.abs(st.blobStretch[3])).toBeLessThan(0.05);

    // Tempo cycles 112 -> 132 -> 88 -> 112
    st.bpm = 112;
    expect(cycleTempo(st)).toBe(132);
    expect(cycleTempo(st)).toBe(88);
    expect(cycleTempo(st)).toBe(112);

    // Magic composer creates valid melody + percussion pegs
    clearSeqGrid(st);
    randomizeMusicalGrid(st, () => 0.4);
    const activeCount = st.grid.flat().filter(Boolean).length;
    expect(activeCount).toBeGreaterThanOrEqual(8);
  });

  it('snaps all 8 Wooden Tangram puzzles cleanly and mirrors Symmetry Mandala tiles', () => {
    expect(TANGRAM_PUZZLES.length).toBe(8);
    for (let pIdx = 0; pIdx < TANGRAM_PUZZLES.length; pIdx++) {
      const pz = createTangramPuzzleState(pIdx);
      expect(pz.slots.length).toBeGreaterThanOrEqual(5);
      // Verify no two slot centroids overlap tightly
      for (let i = 0; i < pz.slots.length; i++) {
        for (let j = i + 1; j < pz.slots.length; j++) {
          const d = Math.hypot(pz.slots[i].x - pz.slots[j].x, pz.slots[i].y - pz.slots[j].y);
          expect(d).toBeGreaterThanOrEqual(24);
        }
      }
      // Snap every matching piece into its slot and verify completedNow fires exactly once
      let completedCount = 0;
      for (const slot of pz.slots) {
        const piece = pz.pieces.find((pc) => pc.uid === slot.index + 1)!;
        const res = trySnapTangramPiece(pz, piece.uid, slot.x + 8, slot.y - 6);
        expect(res.snapped).toBe(true);
        if (res.completedNow) completedCount += 1;
      }
      expect(pz.completed).toBe(true);
      expect(completedCount).toBe(1);
    }

    // Symmetry mirror coordinate counts
    expect(getMirroredCoords('free', 2, 1).length).toBe(1);
    expect(getMirroredCoords('mirror2', 2, 1).length).toBe(2);
    expect(getMirroredCoords('mirror2', Math.floor(SYMMETRY_COLS / 2), 1).length).toBe(1);
    expect(getMirroredCoords('mandala4', 2, 1).length).toBe(4);
    expect(getMirroredCoords('mandala4', 5, Math.floor(SYMMETRY_ROWS / 2)).length).toBe(1);

    const sym = createSymmetryBoardState();
    sym.mode = 'mandala4';
    sym.selectedColor = '#DC7558';
    sym.selectedShape = 'star';
    expect(placeSymmetryTile(sym, 1, 1)).toBe(4);
    expect(eraseSymmetryTile(sym, 1, 1)).toBe(4);
  });

  it('enforces self-correcting Word Board magnets and balances Montessori Scale (2+3 = 5)', () => {
    const wb = createWordBoardState(0); // "BỐ"
    const wrongTile = wb.tiles.find((t) => t.letter !== wb.puzzle.letters[0])!;
    expect(tryPlaceWordTile(wb, wrongTile.uid, 0).accepted).toBe(false);

    const firstTile = wb.tiles.find((t) => t.letter === wb.puzzle.letters[0])!;
    const secondTile = wb.tiles.find((t) => t.letter === wb.puzzle.letters[1])!;
    expect(tryPlaceWordTile(wb, firstTile.uid, 0).accepted).toBe(true);
    expect(tryPlaceWordTile(wb, secondTile.uid, 1).completedNow).toBe(true);

    const sc = createBalanceScaleState();
    sc.left = [];
    addScaleBlock(sc, 'left', 2);
    addScaleBlock(sc, 'left', 3);
    addScaleBlock(sc, 'right', 5);
    expect(getScaleSums(sc).balanced).toBe(true);
    // MUST celebrate balance EXACTLY ONCE across 180 ticks (zero spam bug!)
    let justBalancedCount = 0;
    for (let i = 0; i < 180; i++) {
      if (stepBalanceScale(sc, 1 / 60).justBalanced) justBalancedCount += 1;
    }
    expect(justBalancedCount).toBe(1);
    expect(Math.abs(sc.angle)).toBeLessThan(0.05);

    // Continuous stroke projection fills 2-point straight lines smoothly at midpoint
    const mid = computeProjectedStrokeProgress([[0.5, 0.2], [0.5, 0.8]], 0.5, 0.35, 0, 0.18);
    expect(mid.advanced).toBe(true);
    expect(mid.nextProgress).toBeGreaterThan(0.15);
    expect(mid.nextProgress).toBeLessThan(0.5);
  });
});
