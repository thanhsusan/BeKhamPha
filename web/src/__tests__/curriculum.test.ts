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
import {
  CAVE_PAIR,
  CRYSTAL_POOL_CENTER,
  MAX_ZOOM,
  MIN_ZOOM,
  SEA_BAY_CENTER,
  SOUTH_ISLAND_CENTER,
  SWAMP_CENTER,
  TAR_PIT_CENTER,
  VOLCANO_CENTER,
  VOLCANO_ERUPTION_STYLES,
  activateCloudRain,
  appendTracePoint,
  canDinoTraverse,
  createDinoIslandState,
  cycleIslandTimeOfDay,
  getBridge2Point,
  getBridge3Point,
  getTerrainAt,
  getWeatherAt,
  panCamera,
  pushBoulder,
  pushDriftwood,
  shakeTree,
  startTracePath,
  stepDinoIsland,
  tapBeachCrab,
  tapCampfire,
  tapCoralReef,
  tapCrystalCluster,
  tapDragonfly,
  tapEggNest,
  tapFossilRock,
  tapGeyser,
  tapGiantBloom,
  tapHollowLog,
  tapJellyfish,
  tapMantaRay,
  tapMushroom,
  tapPearlClam,
  tapSeaTurtle,
  tapStarfish,
  tapStoneTotem,
  tapWhirlpool,
  toggleWeatherZone,
  triggerSeaCreature,
  triggerVolcanoEruption,
  zoomCamera,
} from '../toys/dinoIslandLogic';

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

describe('Dino Island Open World (v5.6.0 - 3 Islands & 6 Volcano Styles)', () => {
  it('classifies 3-island biomes and provides 3 continuous walkable sandbar bridges', () => {
    expect(getTerrainAt(VOLCANO_CENTER.x, VOLCANO_CENTER.y)).toBe('volcano');
    expect(getTerrainAt(TAR_PIT_CENTER.x, TAR_PIT_CENTER.y)).toBe('tar');
    expect(getTerrainAt(SWAMP_CENTER.x, SWAMP_CENTER.y)).toBe('swamp');
    expect(getTerrainAt(CRYSTAL_POOL_CENTER.x, CRYSTAL_POOL_CENTER.y)).toBe('crystal');
    expect(getTerrainAt(SOUTH_ISLAND_CENTER.x, SOUTH_ISLAND_CENTER.y - 210)).toBe('grass');
    expect(getTerrainAt(120, 120)).toBe('ocean');

    // Bridge 1 (West <-> East)
    for (let x = 1500; x <= 1880; x += 20) {
      const y = 995 + Math.sin(x * 0.009) * 18;
      expect(canDinoTraverse('land', getTerrainAt(x, y))).toBe(true);
    }
    // Bridge 2 (West <-> South)
    for (let i = 0; i <= 20; i++) {
      const pt = getBridge2Point(i / 20);
      expect(canDinoTraverse('land', getTerrainAt(pt.x, pt.y))).toBe(true);
    }
    // Bridge 3 (East <-> South)
    for (let i = 0; i <= 24; i++) {
      const pt = getBridge3Point(i / 24);
      expect(canDinoTraverse('land', getTerrainAt(pt.x, pt.y))).toBe(true);
    }
    expect(canDinoTraverse('land', 'ocean')).toBe(false);
    expect(canDinoTraverse('land', 'crystal')).toBe(true);
    expect(canDinoTraverse('amphibious', 'ocean')).toBe(true);
    expect(canDinoTraverse('air', 'ocean')).toBe(true);
  });

  it('traces paths for dinosaurs, hatches baby dinos, erupts volcano, and teleports through caves', () => {
    const st = createDinoIslandState();
    expect(st.dinos.length).toBe(9);

    // Trace path for T-Rex across the valley
    const trex = st.dinos.find((d) => d.species === 'trex')!;
    const startX = trex.x;
    expect(startTracePath(st, trex.id, { x: trex.x + 80, y: trex.y })).toBe(true);
    expect(appendTracePoint(st, trex.id, { x: trex.x + 150, y: trex.y + 10 })).toBe(true);
    for (let i = 0; i < 60; i++) stepDinoIsland(st, 0.03);
    expect(trex.x).toBeGreaterThan(startX + 40);

    // Hatch an egg after 3 taps -> spawns a baby dino
    const nest = st.nests[0];
    expect(tapEggNest(st, nest.id, 0).hatchedDino).toBeNull();
    expect(tapEggNest(st, nest.id, 0).hatchedDino).toBeNull();
    const hatched = tapEggNest(st, nest.id, 0).hatchedDino;
    expect(hatched).not.toBeNull();
    expect(hatched!.isBaby).toBe(true);
    expect(st.dinos.length).toBe(10);

    // Volcano erupts via direct trigger AND via boulder roll into crater
    expect(triggerVolcanoEruption(st)).toBe(true);
    expect(st.volcano.lavaRocks.length).toBeGreaterThan(0);
    st.volcano.tapCooldown = 0;
    const boulder = st.boulders[0];
    boulder.x = VOLCANO_CENTER.x + 40;
    boulder.y = VOLCANO_CENTER.y + 10;
    pushBoulder(st, boulder.id, -260, -40);
    let eruptedByBoulder = false;
    for (let i = 0; i < 30; i++) {
      if (stepDinoIsland(st, 0.03).volcanoErupted) eruptedByBoulder = true;
    }
    expect(eruptedByBoulder).toBe(true);

    // Cave teleportation: enter cave 0 -> exit cave 1
    const tri = st.dinos.find((d) => d.species === 'tricera')!;
    tri.path = [];
    tri.caveCooldown = 0;
    tri.x = CAVE_PAIR[0].x;
    tri.y = CAVE_PAIR[0].y;
    let exited = false;
    for (let i = 0; i < 70; i++) {
      const ev = stepDinoIsland(st, 0.03);
      if (ev.caveExits.some((ce) => ce.dinoId === tri.id)) exited = true;
    }
    expect(exited).toBe(true);
    expect(Math.hypot(tri.x - CAVE_PAIR[1].x, tri.y - CAVE_PAIR[1].y)).toBeLessThan(120);
  });

  it('handles tar pit trap/escape, fossils, mushrooms, rain clouds, sea creature, camera & time-of-day', () => {
    const st = createDinoIslandState();
    const ankylo = st.dinos.find((d) => d.species === 'ankylo')!;
    ankylo.path = [];
    ankylo.tarCooldown = 0;
    ankylo.x = TAR_PIT_CENTER.x;
    ankylo.y = TAR_PIT_CENTER.y;
    const evTar = stepDinoIsland(st, 0.03);
    expect(evTar.tarStucks.some((t) => t.dinoId === ankylo.id)).toBe(true);
    expect(ankylo.state).toBe('stuck_tar');
    expect(startTracePath(st, ankylo.id, { x: 1020, y: 980 })).toBe(true);
    expect(ankylo.state).toBe('walking');

    // Fossil cracks after 2 hits
    const fr = st.fossilRocks[0];
    expect(tapFossilRock(st, fr.id).revealed).toBe(false);
    expect(tapFossilRock(st, fr.id).revealed).toBe(true);

    // Mushroom bounce, cloud rain regrow, sea creature emerge
    expect(tapMushroom(st, st.mushrooms[0].id)).toBe(true);
    expect(st.mushrooms[0].bounce).toBe(1);
    const bush = st.trees.find((t) => t.kind === 'berry')!;
    bush.fruits = 0;
    st.clouds[0].x = bush.x;
    st.clouds[0].y = bush.y;
    activateCloudRain(st, st.clouds[0].id);
    for (let i = 0; i < 160; i++) stepDinoIsland(st, 0.04);
    expect(bush.fruits).toBeGreaterThan(0);

    expect(triggerSeaCreature(st)).toBe(true);
    for (let i = 0; i < 40; i++) stepDinoIsland(st, 0.03);
    expect(st.seaCreature.emerge).toBeGreaterThan(0.5);

    // Camera clamp & zoom bounds
    zoomCamera(st, 99);
    expect(st.camera.zoom).toBe(MAX_ZOOM);
    zoomCamera(st, 0.05);
    expect(st.camera.zoom).toBe(MIN_ZOOM);
    panCamera(st, -99999, -99999);
    expect(st.camera.x).toBeGreaterThanOrEqual(-60);

    // Time of day cycle -> night puts idle dinos to sleep
    expect(cycleIslandTimeOfDay(st)).toBe('sunset');
    expect(cycleIslandTimeOfDay(st)).toBe('night');
    expect(cycleIslandTimeOfDay(st)).toBe('morning');
  });

  it('supports new land objects, cross-interactions, ocean life & 6 regional weather zones', () => {
    const st = createDinoIslandState();
    expect(st.geysers.length).toBe(4);
    expect(st.giantBlooms.length).toBe(7);
    expect(st.hollowLogs.length).toBe(3);
    expect(st.stoneTotems.length).toBe(3);
    expect(st.campfires.length).toBe(3);
    expect(st.crystalClusters.length).toBe(4);
    expect(st.coralReefs.length).toBe(8);
    expect(st.pearlClams.length).toBe(6);
    expect(st.seaTurtles.length).toBe(4);
    expect(st.jellyfishes.length).toBe(7);
    expect(st.beachCrabs.length).toBe(7);
    expect(st.starfishes.length).toBe(8);
    expect(st.whirlpools.length).toBe(3);
    expect(st.driftwoods.length).toBe(4);
    expect(st.mantaRays.length).toBe(3);
    expect(st.dragonflies.length).toBe(5);
    expect(st.weatherZones.length).toBe(6);

    // Palm tree drops coconut
    const palm = st.trees.find((t) => t.kind === 'palm')!;
    const drop = shakeTree(st, palm.id);
    expect(drop?.kind).toBe('coconut');

    // Geyser, bloom, hollow log, stone totem, campfire
    expect(tapGeyser(st, st.geysers[0].id)).toBe(true);
    expect(tapGiantBloom(st, st.giantBlooms[0].id)).toBe(true);
    expect(tapHollowLog(st, st.hollowLogs[0].id).hit).toBe(true);
    expect(tapStoneTotem(st, st.stoneTotems[0].id)).not.toBeNull();
    const fire = st.campfires[1];
    expect(fire.lit).toBe(false);
    expect(tapCampfire(st, fire.id)).toBe(true);

    // Domino mushroom chorus queues nearby mushrooms
    tapMushroom(st, st.mushrooms[0].id);
    expect(st.pendingMushroomChain.length).toBeGreaterThan(0);
    let chainFired = false;
    for (let i = 0; i < 40; i++) {
      if (stepDinoIsland(st, 0.03).mushroomChain.length > 0) chainFired = true;
    }
    expect(chainFired).toBe(true);

    // Boulder rolling into Cave 0 teleports out of Cave 1
    const boulder = st.boulders[0];
    boulder.x = CAVE_PAIR[0].x;
    boulder.y = CAVE_PAIR[0].y;
    pushBoulder(st, boulder.id, 150, 0);
    const evCave = stepDinoIsland(st, 0.03);
    expect(evCave.boulderCaveTeleport.length).toBe(1);
    expect(Math.hypot(boulder.x - CAVE_PAIR[1].x, boulder.y - CAVE_PAIR[1].y)).toBeLessThan(120);

    // Ocean interactions & driftwood waking the Sea Creature
    expect(tapCoralReef(st, st.coralReefs[0].id)).toBe(true);
    expect(tapPearlClam(st, st.pearlClams[0].id)).toBe(true);
    expect(tapSeaTurtle(st, st.seaTurtles[0].id)).toBe(true);
    expect(tapJellyfish(st, st.jellyfishes[0].id)).not.toBeNull();
    expect(tapBeachCrab(st, st.beachCrabs[0].id)).toBe(true);
    expect(tapStarfish(st, st.starfishes[0].id)).toBe(true);
    expect(tapWhirlpool(st, st.whirlpools[0].id)).toBe(true);

    st.seaCreature.targetEmerge = 0;
    st.seaCreature.timer = 0;
    const dw = st.driftwoods[0];
    dw.x = SEA_BAY_CENTER.x + 80;
    dw.y = SEA_BAY_CENTER.y;
    pushDriftwood(st, dw.id, -80, 0);
    let seaWoken = false;
    for (let i = 0; i < 20; i++) {
      if (stepDinoIsland(st, 0.03).seaEmerged) seaWoken = true;
    }
    expect(seaWoken).toBe(true);

    // Regional weather clusters (swamp rain brings rainbow, sea squall glows jellyfish)
    expect(toggleWeatherZone(st, 'swamp_rain')).toBe(true);
    expect(getWeatherAt(st, SWAMP_CENTER.x, SWAMP_CENTER.y)?.id).toBe('swamp_rain');
    let rainbowSeen = false;
    for (let i = 0; i < 90; i++) {
      if (stepDinoIsland(st, 0.03).rainbowAppeared) rainbowSeen = true;
    }
    expect(rainbowSeen).toBe(true);

    expect(toggleWeatherZone(st, 'sea_squall')).toBe(true);
    expect(st.jellyfishes[0].glowBoost).toBe(1);
    expect(toggleWeatherZone(st, 'rock_snow')).toBe(true);
    expect(toggleWeatherZone(st, 'volcano_ash')).toBe(true);
    expect(toggleWeatherZone(st, 'valley_breeze')).toBe(true);
    expect(toggleWeatherZone(st, 'south_blossom')).toBe(true);
    expect(getWeatherAt(st, SOUTH_ISLAND_CENTER.x, SOUTH_ISLAND_CENTER.y)?.id).toBe('south_blossom');

    // New creatures & crystal harp interactions
    expect(st.dinos.some((d) => d.species === 'stego')).toBe(true);
    expect(st.dinos.some((d) => d.species === 'parasaur')).toBe(true);
    expect(st.dinos.some((d) => d.species === 'plesio')).toBe(true);
    expect(tapCrystalCluster(st, st.crystalClusters[0].id)).not.toBeNull();
    expect(tapMantaRay(st, st.mantaRays[0].id)).toBe(true);
    expect(tapDragonfly(st, st.dragonflies[0].id)).toBe(true);

    // Every coral reef, pearl clam, sea turtle & manta ray MUST sit in ocean/shallow/sand, never on grass!
    for (const cr of st.coralReefs) {
      const t = getTerrainAt(cr.x, cr.y);
      expect(t === 'ocean' || t === 'shallow').toBe(true);
    }
    for (const cl of st.pearlClams) {
      const t = getTerrainAt(cl.x, cl.y);
      expect(t === 'ocean' || t === 'shallow' || t === 'sand').toBe(true);
    }
    for (const mr of st.mantaRays) {
      const t = getTerrainAt(mr.x, mr.y);
      expect(t === 'ocean' || t === 'shallow').toBe(true);
    }
    for (const tu of st.seaTurtles) {
      const t = getTerrainAt(tu.centerX, tu.centerY);
      expect(t === 'ocean' || t === 'shallow').toBe(true);
    }
  });

  it('cycles volcano through all 6 distinct eruption styles and enforces tapCooldown', () => {
    const st = createDinoIslandState();
    const seen: string[] = [];
    for (let i = 0; i < 6; i++) {
      const beforeFoods = st.foods.length;
      expect(triggerVolcanoEruption(st)).toBe(true);
      const style = st.volcano.eruptionStyle;
      seen.push(style);
      // Immediate repeat tap without cooldown expiry must be rejected
      expect(triggerVolcanoEruption(st)).toBe(false);
      if (style === 'lava_fountain') {
        expect(st.volcano.lavaRocks.length).toBeGreaterThanOrEqual(9);
      } else if (style === 'fruit_rain') {
        expect(st.foods.length).toBeGreaterThan(beforeFoods);
      } else {
        expect(st.volcano.burstParticles.length).toBeGreaterThan(0);
      }
      st.volcano.tapCooldown = 0;
    }
    expect(seen).toEqual([...VOLCANO_ERUPTION_STYLES]);
    // Wraps cleanly back to style 0
    expect(triggerVolcanoEruption(st)).toBe(true);
    expect(st.volcano.eruptionStyle).toBe(VOLCANO_ERUPTION_STYLES[0]);
  });
});
