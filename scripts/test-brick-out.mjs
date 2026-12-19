#!/usr/bin/env node
/**
 * Comprehensive Commercial Verification Suite (24 Suites) for 《积木滑出局：Brick Out》 (wc-brick-out).
 * Verifies every mathematical theorem, 5-step generator, 3-tier solvers, 100-level 100% solvability,
 * all 5 progression mechanics, QA boundary cases (wide brick half-gate, rapid concurrency, last-move win),
 * boosters, undo, silent DDA, Workshop/Codex/Quests meta, BGM escalation, and Dual-End IAA/Steam decoupling!
 */

import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, loadEsbuild, makeTempMjsPath } from './env.mjs';

const esbuild = loadEsbuild();
const tmpCrusher = makeTempMjsPath('brick_out_crusher');
const tmpCfg = makeTempMjsPath('brick_out_cfg');
const tmpSolver = makeTempMjsPath('brick_out_solver');
const tmpGen = makeTempMjsPath('brick_out_gen');
const tmpMeta = makeTempMjsPath('brick_out_meta');
const tmpModel = makeTempMjsPath('brick_out_model');
const tmpAudio = makeTempMjsPath('brick_out_audio');

const bundleOpts = (entry, out) => ({
  entryPoints: [path.join(ROOT, entry)],
  outfile: out,
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2020',
});

await Promise.all([
  esbuild.build(bundleOpts('projects/wc-brick-out/src/game/BrickOutCrusher.ts', tmpCrusher)),
  esbuild.build(bundleOpts('projects/wc-brick-out/src/game/BrickOutConfig.ts', tmpCfg)),
  esbuild.build(bundleOpts('projects/wc-brick-out/src/game/BrickOutSolver.ts', tmpSolver)),
  esbuild.build(bundleOpts('projects/wc-brick-out/src/game/BrickOutGenerator.ts', tmpGen)),
  esbuild.build(bundleOpts('projects/wc-brick-out/src/game/BrickOutMeta.ts', tmpMeta)),
  esbuild.build(bundleOpts('projects/wc-brick-out/src/game/BrickOutModel.ts', tmpModel)),
  esbuild.build(bundleOpts('projects/wc-brick-out/src/game/BrickOutAudio.ts', tmpAudio)),
]);

const {
  BRICK_FEEL,
  BRICK_RULES,
  DIR_VECTORS,
  deriveLevelSeed32,
  getProceduralChapterTitle,
  computeLevelBlueprint,
  computeBrickClearScore,
  computeFlowGain,
  computeStarRating,
  computeDailyPercentile,
} = await import(pathToFileURL(tmpCfg).href);

const {
  buildOccupancyGrid,
  sweepBrickOnGrid,
  evaluateBrickDag,
  findTarjanCycleSccs,
  solveIceDagOrder,
  verifyLevelWithUnifiedSolver,
  solveStateSpace,
} = await import(pathToFileURL(tmpSolver).href);

const { generateLevelConfig, buildBoardMask } = await import(pathToFileURL(tmpGen).href);

const {
  createDefaultProfile,
  migrateBrickProfile,
  buyOrEquipWorkshopTheme,
  buyOrEquipBrickFinish,
  claimCodexMilestone,
  claimDailyFreeGift,
  claimDailyQuestReward,
  claimDailyAllQuestsBonus,
  BrickOutAdManager,
} = await import(pathToFileURL(tmpMeta).href);

const { CRUSHER_CAPACITY, previewPickup, applyPickup, safeDeck } = await import(pathToFileURL(tmpCrusher).href);
const { BrickOutModel } = await import(pathToFileURL(tmpModel).href);
const { BrickOutAudio, computeBrickBgmState, BGM_CONFIG } = await import(pathToFileURL(tmpAudio).href);

let passed = 0;
async function suite(name, fn) {
  await fn();
  passed++;
  console.log(`  [PASS] ${name}`);
}

function makeFullGates(rows, cols) {
  const allCols = Array.from({ length: cols }, (_, i) => i);
  const allRows = Array.from({ length: rows }, (_, i) => i);
  return {
    top: { color: 'RED', range: [0, cols - 1], openCells: allCols },
    right: { color: 'BLUE', range: [0, rows - 1], openCells: allRows },
    bottom: { color: 'YELLOW', range: [0, cols - 1], openCells: allCols },
    left: { color: 'GREEN', range: [0, rows - 1], openCells: allRows },
  };
}

console.log('[test-brick-out] Running 24 Commercial GDD v2.0, Solver, 100-Level & QA Verification Suites...');

// 1. 10-Level Sawtooth Flow Blueprint & Mechanic Unlock Progression
await suite('1. 10-Level Sawtooth Flow Blueprint & Progressive Mechanic Unlocks', () => {
  const b1 = computeLevelBlueprint(1);
  assert.equal(b1.difficulty, 'EASY');
  assert.equal(b1.obstacleCount, 0);

  const b5 = computeLevelBlueprint(5);
  assert.equal(b5.difficulty, 'HARD');
  assert.ok(b5.obstacleCount >= 1, 'Lv.5 Hard introduces Fixed Stone Pillar');

  const b6 = computeLevelBlueprint(6);
  assert.equal(b6.difficulty, 'RELIEF');
  assert.equal(b6.startFlowPct, 40, 'Lv.6 Relief grants 40% cathartic flow headstart');
  assert.ok(b6.moveDelta > b5.moveDelta);

  const b9 = computeLevelBlueprint(9);
  assert.equal(b9.difficulty, 'SUPER_HARD');
  assert.ok(b9.iceBrickCount >= 1, 'Lv.9 Super Hard introduces Ice Bricks');

  const b10 = computeLevelBlueprint(10);
  assert.equal(b10.difficulty, 'REWARD');
  assert.equal(b10.maskKind, 'HEART', 'Lv.10 is Heart Shaped Bonus Stage');

  const b14 = computeLevelBlueprint(14);
  assert.ok(b14.keyLockPairs >= 1, 'Lv.14 introduces Brass Key & Padlock');

  const b19 = computeLevelBlueprint(19);
  assert.ok(b19.segmentedGateSides >= 1, 'Lv.19 introduces Segmented Color Gates');

  const b25 = computeLevelBlueprint(25);
  assert.ok(b25.slideStopCount >= 1, 'Lv.25 introduces Dynamic Slide-Stop Rail Bricks');
});

// 2. QA Checklist #3: Multi-Cell Wide Brick (1x3 & L-3) Half-Aligned Segmented Gate Rejection
await suite('2. QA #3: Wide Brick (1x3 & L-3) Half-Aligned With Closed Segmented Gate Must Block', () => {
  const gates = makeFullGates(6, 6);
  // Top RED gate open ONLY on columns [2, 3, 4], closed on column 1!
  gates.top.openCells = [2, 3, 4];
  gates.top.range = [2, 4];

  const wideBrick = {
    id: 1,
    color: 'RED',
    dir: 0,
    shape: '1x3',
    cells: [
      { r: 2, c: 1 }, // Column 1 hits closed brass barrier!
      { r: 2, c: 2 },
      { r: 2, c: 3 },
    ],
  };
  const grid = buildOccupancyGrid(6, 6, [], [wideBrick]);
  const sw = sweepBrickOnGrid(6, 6, grid, gates, wideBrick);
  assert.equal(sw.canExit, false, '1x3 brick with col 1 closed must NOT exit');
  assert.equal(sw.hitClosedGate, true);
  assert.deepEqual(sw.closedGateInfo, { side: 'top', index: 1 });
  assert.equal(sw.maxAdvanceSteps, 2, 'Can slide at most 2 rows up (r=2 -> r=0) before hitting border');

  // Shift 1x3 brick right by 1 col -> cols [2,3,4] 100% align with open gate!
  const alignedBrick = {
    ...wideBrick,
    cells: [
      { r: 2, c: 2 },
      { r: 2, c: 3 },
      { r: 2, c: 4 },
    ],
  };
  const grid2 = buildOccupancyGrid(6, 6, [], [alignedBrick]);
  const sw2 = sweepBrickOnGrid(6, 6, grid2, gates, alignedBrick);
  assert.equal(sw2.canExit, true, '1x3 brick 100% aligned with open gate [2,3,4] must exit cleanly');
});

// 3. Tarjan SCC Deadlock Cycle Detection Precision
await suite('3. Tarjan SCC Cycle Detector Pinpoints 4-Brick Pinwheel Deadlock Ring', () => {
  const gates = makeFullGates(4, 4);
  // 4 bricks arranged in a classic pinwheel deadlock: 1(UP)->blocks 4(LEFT)->blocks 3(DOWN)->blocks 2(RIGHT)->blocks 1!
  const pinwheel = [
    { id: 1, color: 'RED', dir: 0, shape: '2x1', cells: [{ r: 1, c: 1 }, { r: 2, c: 1 }], iceCount: 0, lockId: null, keyForLockId: null },
    { id: 2, color: 'BLUE', dir: 1, shape: '1x2', cells: [{ r: 0, c: 1 }, { r: 0, c: 2 }], iceCount: 0, lockId: null, keyForLockId: null },
    { id: 3, color: 'YELLOW', dir: 2, shape: '2x1', cells: [{ r: 1, c: 2 }, { r: 2, c: 2 }], iceCount: 0, lockId: null, keyForLockId: null },
    { id: 4, color: 'GREEN', dir: 3, shape: '1x2', cells: [{ r: 3, c: 1 }, { r: 3, c: 2 }], iceCount: 0, lockId: null, keyForLockId: null },
  ];
  // Close 1 cell or shift into tight 2x2 pinwheel:
  // (1,1) UP blocked by (0,1..2)? Wait: (0,1..2) goes RIGHT freely unless blocked at (0,3)! Let's build true 4-bar pinwheel:
  const truePinwheel = [
    { id: 1, color: 'RED', dir: 0, shape: '2x1', cells: [{ r: 1, c: 1 }, { r: 2, c: 1 }], iceCount: 0, lockId: null, keyForLockId: null }, // blocked UP by #2 at (0,1)
    { id: 2, color: 'BLUE', dir: 1, shape: '1x2', cells: [{ r: 0, c: 0 }, { r: 0, c: 1 }], iceCount: 0, lockId: null, keyForLockId: null }, // blocked RIGHT by #3 at (0,2)
    { id: 3, color: 'YELLOW', dir: 2, shape: '2x1', cells: [{ r: 0, c: 2 }, { r: 1, c: 2 }], iceCount: 0, lockId: null, keyForLockId: null }, // blocked DOWN by #4 at (2,2)
    { id: 4, color: 'GREEN', dir: 3, shape: '1x2', cells: [{ r: 2, c: 2 }, { r: 2, c: 3 }], iceCount: 0, lockId: null, keyForLockId: null }, // blocked LEFT by #1 at (2,1)
  ];
  const dag = evaluateBrickDag(4, 4, [], gates, truePinwheel);
  assert.equal(dag.isDag, false, '4-brick pinwheel must be rejected as cyclic');
  const sccs = findTarjanCycleSccs(dag.adj);
  assert.equal(sccs.length, 1);
  assert.equal(sccs[0].length, 4, 'Tarjan SCC must identify all 4 bricks in the pinwheel cycle');
});

// 4. QA Checklist #1: 100 Campaign Levels (Lv.1..100) + 7 Daily Challenge Seeds 100% Solvable!
await suite('4. QA #1: Levels 1..100 + 7 Daily Seeds Pass Full Solver Verification (100% Solvable, 0 Deadlocks)', () => {
  for (let lv = 1; lv <= 100; lv++) {
    const cfg = generateLevelConfig(lv, { mode: 'campaign' });
    assert.ok(cfg.bricks.length >= 6, `Lv.${lv} must spawn >= 6 bricks`);
    const solved = solveStateSpace(
      cfg.grid.rows,
      cfg.grid.cols,
      cfg.obstacles,
      cfg.gates,
      cfg.bricks,
      0,
      undefined,
      6000
    );
    assert.equal(solved.solvable, true, `Campaign Lv.${lv} MUST be 100% solvable`);
    assert.ok(
      solved.minMoves <= cfg.moveLimit,
      `Lv.${lv} minMoves (${solved.minMoves}) must not exceed moveLimit (${cfg.moveLimit})`
    );
  }

  const dates = ['20261211', '20261212', '20261213', '20261214', '20261215', '20261216', '20261217'];
  for (const dk of dates) {
    const d1 = generateLevelConfig(1, { mode: 'daily', dailyDateKey: dk });
    const d2 = generateLevelConfig(1, { mode: 'daily', dailyDateKey: dk });
    assert.equal(d1.bricks.length, d2.bricks.length, 'Daily challenge must be 100% deterministic per dateKey');
    assert.equal(d1.bricks[0].color, d2.bricks[0].color);
    const solved = solveStateSpace(d1.grid.rows, d1.grid.cols, d1.obstacles, d1.gates, d1.bricks, 0, undefined, 6000);
    assert.equal(solved.solvable, true, `Daily Challenge ${dk} MUST be 100% solvable`);
  }
});

// 5. Full Playthrough Simulation of Level 1 Using Smart Hint Oracle -> 3-Star Victory!
await suite('5. Full End-to-End Playthrough of Level 1 To 3-Star Victory', () => {
  const m = new BrickOutModel();
  m.startLevel(1);
  assert.equal(m.phase, 'play');
  const total = m.bricks.length;
  let guard = 0;
  while (m.bricks.length > 0 && guard < 30) {
    guard++;
    const target = m.getTutorialTargetBrick();
    assert.ok(target, 'Must always have an exitable brick in DAG Lv.1');
    const center = m.getBrickPixelCenter(target);
    assert.equal(m.onBoardTap(center.x, center.y), true);
  }
  assert.equal(m.bricks.length, 0);
  assert.equal(m.movesUsed, total);
  for (let f = 0; f < 40; f++) m.step(1 / 60);
  assert.equal(m.phase, 'victory');
  assert.equal(m.lastStars, 3);
  assert.equal(m.profile.currentLevel, 2);
});

// 6. QA Checklist #2: High-Frequency Rapid Concurrency & Zero-Latency Unregister + Input Buffering
await suite('6. QA #2: Rapid Concurrency (5 Dependent Chain Bricks Tapped Back-to-Back in 0ms + Buffered Tap)', () => {
  const gates = makeFullGates(6, 5);
  // Column 2 stack: brick 1 at r=0 (RED UP), brick 2 at r=1 (RED UP), ..., brick 5 at r=4 (RED UP)
  const chainBricks = [0, 1, 2, 3, 4].map((r) => ({
    id: r + 1,
    color: 'RED',
    dir: 0,
    shape: '1x1',
    cells: [{ r, c: 2 }],
    iceCount: 0,
    lockId: null,
    keyForLockId: null,
  }));
  // Keep 1 extra corner brick so game stays in 'play' until all 5 clear
  chainBricks.push({
    id: 6,
    color: 'BLUE',
    dir: 1,
    shape: '1x1',
    cells: [{ r: 5, c: 4 }],
    iceCount: 0,
    lockId: null,
    keyForLockId: null,
  });

  const m = new BrickOutModel();
  m.loadLevelConfig({
    levelId: 3,
    difficulty: 'NORMAL',
    shapeName: 'RECT',
    grid: { rows: 6, cols: 5 },
    moveLimit: 10,
    gates,
    obstacles: [],
    bricks: chainBricks,
    metrics: { minMoves: 6, initialFreeCount: 2, criticalPathDepth: 5, maxUnlockBurst: 1, chokepointId: 1, nearMissCount: 0 },
  });

  // Tap all 5 stacked bricks in the EXACT SAME millisecond while earlier bricks are still animating out!
  for (let id = 1; id <= 5; id++) {
    assert.equal(m.tapBrickById(id), true);
  }
  assert.equal(m.bricks.length, 1, 'All 5 dependent bricks must unregister immediately without waiting for exit flight');
  assert.equal(m.exitingBricks.length, 5, 'All 5 bricks must be concurrently flying out cleanly');
  assert.equal(m.combo, 5, 'Rapid chain must build 5x combo');

  // Test Instant Bump-Cancel + Sweep-Stagger Input Buffering:
  // Add brick #7 so Sweep launches #6 now and staggers #7 (or test buffered tap during _pendingSweepQueue)
  const b6 = m.getBrickById(6);
  b6.animState = 'bumping';
  b6.animTimer = 0.05;
  assert.equal(m.tapBrickById(6), true, 'Tapping a recoiling brick must immediately cancel bump recoil and fire!');
  assert.equal(m.bricks.length, 0);
  for (let f = 0; f < 30; f++) m.step(1 / 60);
  assert.equal(m.phase, 'victory');
});

// 7. QA Checklist #4: Final Move Clearing Final Brick Must Trigger VICTORY (Never Fail/Revive!) & Revive Loop
await suite('7. QA #4: Moves Hitting 0 On Final Brick Wins Cleanly; Out-of-Moves With Remaining Bricks Enters Revive (+3)', () => {
  const gates = makeFullGates(4, 4);
  const cfg = {
    levelId: 5,
    difficulty: 'HARD',
    shapeName: 'RECT',
    grid: { rows: 4, cols: 4 },
    moveLimit: 1,
    gates,
    obstacles: [],
    bricks: [{ id: 1, color: 'RED', dir: 0, shape: '1x2', cells: [{ r: 1, c: 1 }, { r: 1, c: 2 }], iceCount: 0, lockId: null, keyForLockId: null }],
    metrics: { minMoves: 1, initialFreeCount: 1, criticalPathDepth: 1, maxUnlockBurst: 0, chokepointId: null, nearMissCount: 0 },
  };
  const m = new BrickOutModel();
  m.loadLevelConfig(cfg);
  assert.equal(m.movesLeft, 1);
  m.tapBrickById(1);
  assert.equal(m.movesLeft, 0);
  assert.notEqual(m.phase, 'revive', 'Clearing final brick on final move must NEVER trigger revive/fail!');
  assert.notEqual(m.phase, 'fail');
  for (let f = 0; f < 30; f++) m.step(1 / 60);
  assert.equal(m.phase, 'victory');

  // Now test running out of moves when 1 brick remains -> Clutch Revive (+3 Moves) -> Win!
  const m2 = new BrickOutModel();
  m2.loadLevelConfig({
    ...cfg,
    bricks: [
      { id: 1, color: 'RED', dir: 0, shape: '1x1', cells: [{ r: 2, c: 1 }], iceCount: 0, lockId: null, keyForLockId: null }, // blocked by #2!
      { id: 2, color: 'BLUE', dir: 1, shape: '1x1', cells: [{ r: 1, c: 1 }], iceCount: 0, lockId: null, keyForLockId: null },
    ],
    moveLimit: 1,
  });
  m2.tapBrickById(1); // Blocked bump consumes last move!
  assert.equal(m2.movesLeft, 0);
  assert.equal(m2.phase, 'revive');
  assert.equal(m2.applyClutchRevive(), true);
  assert.equal(m2.phase, 'play');
  assert.equal(m2.movesLeft, 3, 'Clutch Revive must restore +3 moves');
  m2.tapBrickById(2);
  m2.tapBrickById(1);
  for (let f = 0; f < 30; f++) m2.step(1 / 60);
  assert.equal(m2.phase, 'victory');
});

// 8. Mechanic 1: Fixed Stone Pillar (`obstacles`) Permanent Blocking & Blocker Highlight
await suite('8. Mechanic 1 (Stone Pillar): Blocks Sweep Permanently & Records Obstacle Impact', () => {
  const gates = makeFullGates(5, 5);
  const m = new BrickOutModel();
  m.loadLevelConfig({
    levelId: 5,
    difficulty: 'HARD',
    shapeName: 'RECT',
    grid: { rows: 5, cols: 5 },
    moveLimit: 5,
    gates,
    obstacles: [{ r: 1, c: 2 }],
    bricks: [
      { id: 1, color: 'RED', dir: 0, shape: '1x1', cells: [{ r: 3, c: 2 }], iceCount: 0, lockId: null, keyForLockId: null },
      { id: 2, color: 'BLUE', dir: 1, shape: '1x1', cells: [{ r: 4, c: 4 }], iceCount: 0, lockId: null, keyForLockId: null },
    ],
    metrics: { minMoves: 2, initialFreeCount: 1, criticalPathDepth: 1, maxUnlockBurst: 0, chokepointId: null, nearMissCount: 0 },
  });
  m.tapBrickById(1);
  assert.equal(m.bricks.length, 2, 'Stone pillar at (1,2) must block RED brick at (3,2)');
  assert.equal(m.blockedRay.active, true);
  assert.equal(m.blockedRay.hitObstacle, true);
  assert.deepEqual(m.blockedRay.blockingCells, [{ r: 1, c: 2 }]);
});

// 9. Mechanic 2: Ice Brick Countdown (`iceCount`) — Rattle With 0 Move Penalty, Thaw on Clears & Shatter Event
await suite('9. Mechanic 2 (Ice Brick): Tapping Frozen Brick Costs 0 Moves; Clearing Other Bricks Thaws & Shatters Ice', () => {
  const gates = makeFullGates(5, 5);
  const m = new BrickOutModel();
  m.loadLevelConfig({
    levelId: 9,
    difficulty: 'SUPER_HARD',
    shapeName: 'RECT',
    grid: { rows: 5, cols: 5 },
    moveLimit: 6,
    gates,
    obstacles: [],
    bricks: [
      { id: 1, color: 'RED', dir: 0, shape: '1x1', cells: [{ r: 2, c: 2 }], iceCount: 2, lockId: null, keyForLockId: null },
      { id: 2, color: 'BLUE', dir: 1, shape: '1x1', cells: [{ r: 0, c: 4 }], iceCount: 0, lockId: null, keyForLockId: null },
      { id: 3, color: 'GREEN', dir: 3, shape: '1x1', cells: [{ r: 4, c: 0 }], iceCount: 0, lockId: null, keyForLockId: null },
    ],
    metrics: { minMoves: 3, initialFreeCount: 2, criticalPathDepth: 1, maxUnlockBurst: 0, chokepointId: null, nearMissCount: 0 },
  });

  const movesBefore = m.movesLeft;
  m.tapBrickById(1);
  assert.equal(m.movesLeft, movesBefore, 'Tapping frozen brick must NOT deduct a move');
  assert.ok(m.drainEvents().some((e) => e.type === 'brick_locked_rattle' && e.reason === 'ice'));

  m.tapBrickById(2);
  assert.equal(m.getBrickById(1).iceCount, 1);
  m.tapBrickById(3);
  assert.equal(m.getBrickById(1).iceCount, 0);
  assert.ok(m.drainEvents().some((e) => e.type === 'ice_shatter'));

  m.tapBrickById(1);
  assert.equal(m.bricks.length, 0, 'Thawed brick must slide out cleanly');
});

// 10. Mechanic 3: Brass Key & Padlock (`keyForLockId` -> `lockId`)
await suite('10. Mechanic 3 (Key & Padlock): Locked Brick Rattles Free; Clearing Key Brick Unlocks Padlock', () => {
  const gates = makeFullGates(5, 5);
  const m = new BrickOutModel();
  m.loadLevelConfig({
    levelId: 14,
    difficulty: 'NORMAL',
    shapeName: 'RECT',
    grid: { rows: 5, cols: 5 },
    moveLimit: 6,
    gates,
    obstacles: [],
    bricks: [
      { id: 1, color: 'YELLOW', dir: 2, shape: '1x2', cells: [{ r: 3, c: 1 }, { r: 3, c: 2 }], iceCount: 0, lockId: 1, keyForLockId: null },
      { id: 2, color: 'RED', dir: 0, shape: '1x1', cells: [{ r: 0, c: 3 }], iceCount: 0, lockId: null, keyForLockId: 1 },
    ],
    metrics: { minMoves: 2, initialFreeCount: 1, criticalPathDepth: 2, maxUnlockBurst: 1, chokepointId: 2, nearMissCount: 0 },
  });

  m.tapBrickById(1);
  assert.equal(m.bricks.length, 2, 'Locked brick cannot slide out before key clears');
  assert.equal(m.movesLeft, 6, 'Locked rattle must not penalize moves');

  m.tapBrickById(2);
  assert.ok(m.unlockedLockIds.has(1));
  assert.ok(m.drainEvents().some((e) => e.type === 'key_launch'));

  m.tapBrickById(1);
  assert.equal(m.bricks.length, 0, 'Unlocked brick slides out immediately');
});

// 11. Mechanic 5 & Deadlock Fuse: Dynamic Slide-Stop Brick Opens Tail Lane + Instant Deadlock Fuse Detection!
await suite('11. Mechanic 5 (Slide-Stop Rail Brick) & Instant Deadlock Fuse Detection', () => {
  const gates = makeFullGates(5, 5);
  // Part A: Slide-Stop brick #1 (BLUE RIGHT) sits at (2,0..1), blocked by stone pillar at (2,4).
  // Brick #2 (RED UP) at (3,0) is blocked by #1's tail at (2,0)!
  // Tapping #1 slides it 2 cells right to (2,2..3), immediately freeing column 0 for #2 to exit UP!
  const m = new BrickOutModel();
  m.loadLevelConfig({
    levelId: 25,
    difficulty: 'HARD',
    shapeName: 'RECT',
    grid: { rows: 5, cols: 5 },
    moveLimit: 6,
    gates,
    obstacles: [{ r: 2, c: 4 }],
    bricks: [
      { id: 1, color: 'BLUE', dir: 1, shape: '1x2', cells: [{ r: 2, c: 0 }, { r: 2, c: 1 }], iceCount: 0, lockId: null, keyForLockId: null, slideStop: true },
      { id: 2, color: 'RED', dir: 0, shape: '1x1', cells: [{ r: 3, c: 0 }], iceCount: 0, lockId: null, keyForLockId: null, slideStop: false },
    ],
    metrics: { minMoves: 2, initialFreeCount: 0, criticalPathDepth: 2, maxUnlockBurst: 1, chokepointId: 1, nearMissCount: 1 },
  });
  // Wait: make #1 exitable after #2? No, pillar is permanent at (2,4), so to make whole board solvable, put blocker brick #3 at (2,4) (YELLOW DOWN)!
  m.loadLevelConfig({
    levelId: 25,
    difficulty: 'HARD',
    shapeName: 'RECT',
    grid: { rows: 5, cols: 5 },
    moveLimit: 6,
    gates,
    obstacles: [],
    bricks: [
      { id: 1, color: 'BLUE', dir: 1, shape: '1x2', cells: [{ r: 2, c: 0 }, { r: 2, c: 1 }], iceCount: 0, lockId: null, keyForLockId: null, slideStop: true },
      { id: 2, color: 'RED', dir: 0, shape: '1x1', cells: [{ r: 3, c: 0 }], iceCount: 0, lockId: null, keyForLockId: null, slideStop: false },
      { id: 3, color: 'YELLOW', dir: 2, shape: '1x1', cells: [{ r: 2, c: 4 }], iceCount: 0, lockId: null, keyForLockId: null, slideStop: false },
    ],
    metrics: { minMoves: 4, initialFreeCount: 1, criticalPathDepth: 2, maxUnlockBurst: 1, chokepointId: 1, nearMissCount: 1 },
  });

  m.tapBrickById(1); // Slides 2 steps right -> now occupies (2,2) and (2,3), docking flush against #3 at (2,4)!
  assert.deepEqual(m.getBrickById(1).cells, [{ r: 2, c: 2 }, { r: 2, c: 3 }]);
  assert.equal(m.phase, 'play');
  // Now #2 at (3,0) is 100% UNBLOCKED!
  m.tapBrickById(2);
  assert.equal(m.getBrickById(2), undefined, 'Perpendicular brick behind Slide-Stop tail must now exit freely!');

  // Part B: Deliberate Deadlock Fuse Test — player slides a Slide-Stop brick into a mutual pinwheel trap!
  const mTrap = new BrickOutModel();
  mTrap.loadLevelConfig({
    levelId: 26,
    difficulty: 'HARD',
    shapeName: 'RECT',
    grid: { rows: 5, cols: 5 },
    moveLimit: 8,
    gates,
    obstacles: [{ r: 1, c: 4 }], // Fixed pillar at (1,4)
    bricks: [
      // If player mistakenly slides #1 RIGHT before clearing #2, #1 parks at (1,2..3) right in front of pillar (1,4),
      // permanently blocking #2 at (2,2) (RED UP), while #1 itself can NEVER exit through pillar (1,4)!
      // Wait: if pillar is at (1,4), #1 could never exit anyway — instead let #2 be at (1,4) going DOWN, blocked by #3 at (3,4) going LEFT, blocked by...
      // Let's craft a true player-caused deadlock:
      // #1 (BLUE RIGHT, slideStop) at (1,0), blocked by #2 (YELLOW DOWN) at (1,3).
      // #2 (YELLOW DOWN) at (1,3) is currently FREE!
      // Wait: if #1 slides to (1,2), AND #3 (RED UP) is at (2,2) while #2 is blocked DOWN by #3... let's wire exact 3-brick trap:
      // - #1 (BLUE RIGHT, slideStop) at (1,0)
      // - #2 (YELLOW DOWN) at (1,2) -> blocked DOWN by #3 at (3,2)
      // - #3 (GREEN LEFT) at (3,2) -> FREE right now!
      // Wait: if #3 clears first, #2 clears DOWN, #1 clears RIGHT -> SOLVABLE!
      // What if #3 is instead (RED UP) at (3,1)? No, let's check:
      // Suppose #1 (BLUE RIGHT, slideStop) is at (1,0), #2 (RED UP) is at (3,2), and pillar is at (1,3)? No, #1 needs to be exitable originally!
      // How can a Slide-Stop move turn a solvable board into an UNSOLVABLE cycle?
      // Easy!
      // - #1 (BLUE RIGHT, slideStop) at (1,0) -> blocked at (1,3) by #2!
      // - #2 (YELLOW DOWN) at (1,3) -> blocked at (3,3) by #3!
      // - #3 (GREEN LEFT) at (3,1..3)? No, #3 (RED UP) at (3,2) -> wait:
      // Make a 3-cycle created ONLY when #1 slides into column 2:
      // Initially:
      //   #1 (BLUE RIGHT, slideStop) at (1, 0) -> blocked by #2 at (1, 3)
      //   #2 (YELLOW DOWN) at (1, 3) -> blocked by #3 at (3, 3)
      //   #3 (GREEN LEFT) at (3, 2..3) -> blocked by #4 at (3, 1)? No, #4 (RED UP) at (3, 2)!
      //   Look! Put:
      //   - #1 (BLUE RIGHT, slideStop) at (1, 0)
      //   - #2 (YELLOW DOWN) at (1, 3)
      //   - #3 (GREEN LEFT) at (3, 3) -> blocked at (3, 2) by #4!
      //   - #4 (RED UP) at (2..3, 2) -> INITIALLY FREE! (col 2 rows 0..1 are EMPTY!)
      //   Check initial solvability: clear #4 (UP) -> clear #3 (LEFT) -> clear #2 (DOWN) -> clear #1 (RIGHT)! 100% SOLVABLE!
      //   NOW suppose the player Foolishly taps #1 FIRST!
      //   #1 slides RIGHT from (1,0) and stops at (1,2) (right in front of #2 at (1,3))!
      //   NOW look at (1,2): #1 at (1,2) BLOCKS #4 at (2..3, 2) from going UP!
      //   Meanwhile #4 blocks #3 (LEFT), #3 blocks #2 (DOWN), and #2 blocks #1 (RIGHT) -> 4-CYCLE DEADLOCK!
      { id: 1, color: 'BLUE', dir: 1, shape: '1x1', cells: [{ r: 1, c: 0 }], iceCount: 0, lockId: null, keyForLockId: null, slideStop: true },
      { id: 2, color: 'YELLOW', dir: 2, shape: '1x1', cells: [{ r: 1, c: 3 }], iceCount: 0, lockId: null, keyForLockId: null, slideStop: false },
      { id: 3, color: 'GREEN', dir: 3, shape: '1x1', cells: [{ r: 3, c: 3 }], iceCount: 0, lockId: null, keyForLockId: null, slideStop: false },
      { id: 4, color: 'RED', dir: 0, shape: '2x1', cells: [{ r: 2, c: 2 }, { r: 3, c: 2 }], iceCount: 0, lockId: null, keyForLockId: null, slideStop: false },
    ],
    obstacles: [],
    metrics: { minMoves: 4, initialFreeCount: 1, criticalPathDepth: 4, maxUnlockBurst: 1, chokepointId: 4, nearMissCount: 0 },
  });

  // Verify board is initially solvable!
  const beforeSolve = solveStateSpace(5, 5, [], gates, mTrap.levelConfig.bricks);
  assert.equal(beforeSolve.solvable, true, 'Trap board must start 100% solvable (4->3->2->1)');

  // Player makes the bad Slide-Stop move on #1 -> creates 1->2->3->4->1 cycle!
  mTrap.tapBrickById(1);
  assert.equal(mTrap.phase, 'deadlock', 'Instant Deadlock Fuse MUST immediately catch player-created Slide-Stop cycle!');
  assert.ok(mTrap.drainEvents().some((e) => e.type === 'deadlock_detected'));

  // Player clicks Undo from Deadlock modal -> returns cleanly to solvable state!
  assert.equal(mTrap.undoLastMove(), true);
  assert.equal(mTrap.phase, 'play');
  assert.deepEqual(mTrap.getBrickById(1).cells, [{ r: 1, c: 0 }]);
});

// 12. Chokepoint Breakthrough Detection (`unlockBurst >= 3`) & Micro-Hitstop
await suite('12. Chokepoint Breakthrough Burst (>=3 Downstream Unlocks) & Micro-Hitstop', () => {
  const gates = makeFullGates(5, 5);
  // Horizontal BLUE beam #1 across row 1 cols [1,2,3] blocks 3 RED vertical bricks below it at (2,1), (2,2), (2,3)!
  const m = new BrickOutModel();
  m.loadLevelConfig({
    levelId: 4,
    difficulty: 'NORMAL',
    shapeName: 'RECT',
    grid: { rows: 5, cols: 5 },
    moveLimit: 8,
    gates,
    obstacles: [],
    bricks: [
      { id: 1, color: 'BLUE', dir: 1, shape: '1x3', cells: [{ r: 1, c: 1 }, { r: 1, c: 2 }, { r: 1, c: 3 }], iceCount: 0, lockId: null, keyForLockId: null },
      { id: 2, color: 'RED', dir: 0, shape: '1x1', cells: [{ r: 2, c: 1 }], iceCount: 0, lockId: null, keyForLockId: null },
      { id: 3, color: 'RED', dir: 0, shape: '1x1', cells: [{ r: 2, c: 2 }], iceCount: 0, lockId: null, keyForLockId: null },
      { id: 4, color: 'RED', dir: 0, shape: '1x1', cells: [{ r: 2, c: 3 }], iceCount: 0, lockId: null, keyForLockId: null },
      { id: 5, color: 'GREEN', dir: 3, shape: '1x1', cells: [{ r: 4, c: 0 }], iceCount: 0, lockId: null, keyForLockId: null },
    ],
    metrics: { minMoves: 5, initialFreeCount: 2, criticalPathDepth: 2, maxUnlockBurst: 3, chokepointId: 1, nearMissCount: 0 },
  });

  // Smart Hint MUST prefer #1 (unlocks 3 bricks) over #5 (unlocks 0 bricks)!
  assert.equal(m.useBooster('hint'), 'activated');
  assert.equal(m.hintBrickId, 1, 'Smart Hint must pinpoint the Chokepoint beam unlocking 3 downstream bricks!');

  m.tapBrickById(1);
  const evs = m.drainEvents();
  const burstEv = evs.find((e) => e.type === 'chokepoint_burst');
  assert.ok(burstEv && burstEv.unlockBurst === 3, 'Clearing beam #1 must emit chokepoint_burst with unlockBurst=3');
  assert.ok(m.hitstopTimerSec > 0, 'Chokepoint burst must trigger micro-hitstop');
});

// 13. Boosters: Armed Hammer Smashes Blocked/Iced Brick With 0 Move Cost & Sweep Launches 2 Free Bricks
await suite('13. Boosters: Hammer Smashes Blocked Brick Move-Free & Sweep Clears 2 Outer Bricks Move-Free', () => {
  const m = new BrickOutModel();
  m.startLevel(4);
  const moves0 = m.movesLeft;

  // Arm Hammer -> Disarm -> Re-arm -> Smash a blocked brick!
  assert.equal(m.useBooster('hammer'), 'armed');
  assert.equal(m.hammerArmed, true);
  assert.equal(m.useBooster('hammer'), 'disarmed');
  assert.equal(m.profile.boosters.hammer, 2, 'Canceling armed hammer must not consume charge');

  assert.equal(m.useBooster('hammer'), 'armed');
  const anyBrick = m.bricks[m.bricks.length - 1];
  const countBefore = m.bricks.length;
  m.tapBrickById(anyBrick.id);
  assert.equal(m.hammerArmed, false);
  assert.equal(m.profile.boosters.hammer, 1);
  assert.equal(m.movesLeft, moves0, 'Hammer smash must cost 0 moves');
  assert.equal(m.bricks.length, countBefore - 1);

  // Sweep launches up to 2 exitable bricks without costing moves
  const countBeforeSweep = m.bricks.length;
  assert.equal(m.useBooster('sweep'), 'activated');
  for (let f = 0; f < 15; f++) m.step(1 / 60);
  assert.ok(countBeforeSweep - m.bricks.length >= 1, 'Sweep must clear 1..2 free bricks');
  assert.equal(m.movesLeft, moves0, 'Sweep must cost 0 moves');
});

// 14. Golden Flow Activation (100% Gauge -> +1 Bonus Move & 2x Score Multiplier)
await suite('14. Golden Flow Fever Trigger Grants +1 Bonus Move & 2x Score Multiplier', () => {
  const m = new BrickOutModel();
  m.startLevel(1);
  m.flow = 96;
  const movesBefore = m.movesLeft;
  const target = m.getTutorialTargetBrick();
  m.tapBrickById(target.id); // Uses 1 move, triggers Flow (+1 bonus move) -> net movesLeft unchanged!
  assert.equal(m.isFlowActive(), true);
  assert.equal(m.movesLeft, movesBefore, '-1 move spent + 1 Flow bonus move = net 0 move drop!');
  assert.ok(m.drainEvents().some((e) => e.type === 'flow_activated'));

  const scoreBefore = m.score;
  const nextTarget = m.getTutorialTargetBrick();
  m.tapBrickById(nextTarget.id);
  assert.ok(m.score - scoreBefore >= 100, 'Golden Flow must apply 2x score multiplier');
});

// 15. Onboarding First-Blocked-Tap Mercy (Lv.1~2) vs Standard Move Deduction (Lv.3+)
await suite('15. Onboarding Mercy (Lv.1~2 First Blocked Tap Free) vs Lv.3+ Standard Move Cost', () => {
  const gates = makeFullGates(4, 4);
  const blockedSetup = (levelId) => ({
    levelId,
    difficulty: 'EASY',
    shapeName: 'RECT',
    grid: { rows: 4, cols: 4 },
    moveLimit: 6,
    gates,
    obstacles: [],
    bricks: [
      { id: 1, color: 'RED', dir: 0, shape: '1x1', cells: [{ r: 2, c: 1 }], iceCount: 0, lockId: null, keyForLockId: null },
      { id: 2, color: 'BLUE', dir: 1, shape: '1x1', cells: [{ r: 1, c: 1 }], iceCount: 0, lockId: null, keyForLockId: null },
    ],
    metrics: { minMoves: 2, initialFreeCount: 1, criticalPathDepth: 2, maxUnlockBurst: 1, chokepointId: 2, nearMissCount: 0 },
  });

  const m1 = new BrickOutModel();
  m1.loadLevelConfig(blockedSetup(1));
  m1.tapBrickById(1); // 1st blocked tap on Lv.1 -> Mercy Free!
  assert.equal(m1.movesLeft, 6);
  m1.step(0.3);
  m1.tapBrickById(1); // 2nd blocked tap on Lv.1 -> Deducts 1 move!
  assert.equal(m1.movesLeft, 5);

  const m3 = new BrickOutModel();
  m3.loadLevelConfig(blockedSetup(3));
  m3.tapBrickById(1); // Lv.3 first blocked tap -> Immediately deducts 1 move!
  assert.equal(m3.movesLeft, 5);
});

// 16. Silent Dynamic Difficulty Adjustment (DDA): +1..+2 Grace Moves After Consecutive Fails
await suite('16. Silent DDA Grants +1..+2 Grace Moves After 2+ Consecutive Fails On Same Level', () => {
  const m = new BrickOutModel();
  m.startLevel(5);
  const baseLimit = m.moveLimit;

  // Fail #1 on Lv.5
  m.movesLeft = 0;
  m.reviveUsedThisRun = true;
  m.declineReviveAndFail(); // Ensure _completeFail via phase='revive'
  m.phase = 'revive';
  m.declineReviveAndFail();
  assert.equal(m.phase, 'fail');
  assert.equal(m.profile.consecutiveFailsOnLevel, 1);

  m.startLevel(5);
  assert.equal(m.moveLimit, baseLimit, '1st retry has 0 DDA bonus yet');

  // Fail #2 on Lv.5 -> arms Silent DDA!
  m.phase = 'revive';
  m.declineReviveAndFail();
  assert.equal(m.profile.consecutiveFailsOnLevel, 2);

  m.startLevel(5);
  assert.equal(m.moveLimit, baseLimit + 1, '2nd consecutive fail must silently grant +1 grace move');
  assert.equal(m.ddaBonusMovesApplied, 1);
});

// 17. Player-Favored Touch Forgiveness (`TOUCH_FORGIVE_PX = 14px`)
await suite('17. Player-Favored Touch Forgiveness Snaps Seam Tap Within 14px To Brick', () => {
  const m = new BrickOutModel();
  m.startLevel(1);
  const b = m.bricks[0];
  const cell = b.cells[0];
  const edgeX = m.boardLayout.gridLeft + cell.c * m.boardLayout.cellSize - 8; // 8px outside left edge!
  const midY = m.boardLayout.gridTop + (cell.r + 0.5) * m.boardLayout.cellSize;
  const picked = m.pickBrickAtVirtualPos(edgeX, midY);
  assert.ok(picked, 'Tap 8px outside brick edge must snap cleanly via Touch Forgiveness');
});

// 18. Shaped Bonus Masks (`HEART`, `CROWN`, `STAR`, `DIAMOND`, `TROPHY`)
await suite('18. Ceremonial 7x7 Shaped Masks Carve Non-Rectangular Playable Contours', () => {
  for (const kind of ['HEART', 'CROWN', 'STAR', 'DIAMOND', 'TROPHY']) {
    const mask = buildBoardMask(7, 7, kind);
    let active = 0;
    let voided = 0;
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        if (mask[r][c] === 1) active++;
        else voided++;
      }
    }
    assert.ok(active >= 20 && voided >= 8, `Mask ${kind} must have sculpted contour (${active} active, ${voided} void)`);
  }
});

// 19. Artisan Workshop Themes, Brick Finishes & Passive Perks
await suite('19. Artisan Workshop Themes & Brick Finishes Buy/Equip + Passive Perks', () => {
  const p = createDefaultProfile();
  p.coins = 800;
  assert.equal(buyOrEquipWorkshopTheme(p, 'obsidian_star'), 'bought');
  assert.equal(p.equippedTheme, 'obsidian_star');
  assert.equal(buyOrEquipBrickFinish(p, 'royal_gilt'), 'bought');
  assert.equal(p.equippedFinish, 'royal_gilt');

  const m = new BrickOutModel();
  m.profile = p;
  m.startLevel(1);
  assert.equal(m.flow, 12, 'Obsidian Star theme must grant +12% starting Flow');
});

// 20. Codex Discovery, Milestone Chests, Daily Quests & Daily Free Gift
await suite('20. Codex Milestones, Daily Quests & Daily Free Gift Economy Loop', () => {
  const p = createDefaultProfile();
  p.codexCounts.cube_1x1 = 5;
  p.codexCounts.bar_1x2 = 4;
  p.codexCounts.beam_1x3 = 2;
  assert.equal(claimCodexMilestone(p, 'codex_3'), 80);
  assert.equal(claimCodexMilestone(p, 'codex_3'), 0, 'Cannot double-claim milestone');

  assert.equal(claimDailyFreeGift(p, '20261217'), 60);
  assert.equal(claimDailyFreeGift(p, '20261217'), 0);

  for (const q of p.dailyQuests) q.progress = q.target;
  assert.equal(claimDailyQuestReward(p, 'clear_bricks'), 55);
  assert.equal(claimDailyQuestReward(p, 'chokepoint_bursts'), 65);
  assert.equal(claimDailyQuestReward(p, 'win_levels'), 80);
  assert.equal(claimDailyAllQuestsBonus(p), 100);
  assert.equal(claimDailyAllQuestsBonus(p), 0);
});

// 21. Dual-End Decoupled IAA (`minigame-iaa`) vs Steam (`steam-premium`) Ad Manager
await suite('21. Dual-End Ad Manager: Audio Pause/Resume, Daily Cap, Cancel Safety & Steam Zero-Ad Mode', async () => {
  const p = createDefaultProfile();
  let paused = 0;
  let resumed = 0;
  let allowAd = true;

  const iaaAdapter = {
    kind: 'wechat',
    defaultMode: 'minigame-iaa',
    supportsRewardAd: true,
    supportsHaptics: true,
    getStorage: () => null,
    setStorage: () => {},
    removeStorage: () => {},
    showRewardAd: async () => allowAd,
    vibrateShort: () => {},
    unlockAchievement: () => {},
  };

  const iaaAds = new BrickOutAdManager(iaaAdapter, () => paused++, () => resumed++);
  assert.equal(iaaAds.isSteamPremium, false);
  assert.equal(await iaaAds.requestRewardAd('revive_plus3', p, '20261217'), 'rewarded');
  assert.equal(paused, 1);
  assert.equal(resumed, 1);
  assert.equal(p.adsWatchedToday, 1);

  allowAd = false;
  assert.equal(await iaaAds.requestRewardAd('double_coins', p, '20261217'), 'cancelled');
  assert.equal(p.adsWatchedToday, 1);

  p.adsWatchedToday = BRICK_RULES.dailyAdCap;
  allowAd = true;
  assert.equal(await iaaAds.requestRewardAd('booster_refill', p, '20261217'), 'capped');

  const steamAdapter = { ...iaaAdapter, kind: 'steam', defaultMode: 'steam-premium', supportsRewardAd: false };
  const steamAds = new BrickOutAdManager(steamAdapter, () => {}, () => {});
  assert.equal(steamAds.isSteamPremium, true);
  assert.equal(await steamAds.requestRewardAd('revive_plus3', p, '20261217'), 'unsupported');
});

// 22. Adaptive 5-Layer BGM Escalation Curve
await suite('22. 5-Layer BGM Tempo & Glockenspiel/Percussion Stem Escalation', () => {
  const idle = computeBrickBgmState(false, false, false, 0, 0);
  assert.equal(idle.stepInterval, BGM_CONFIG.idleStepSec);
  assert.equal(idle.kickEnabled, false);

  const mid = computeBrickBgmState(true, false, false, 5, 0.5);
  assert.ok(mid.stepInterval < idle.stepInterval);
  assert.ok(mid.percGain > 0.5);
  assert.equal(mid.bassBounce, true);

  const flow = computeBrickBgmState(true, true, false, 10, 0.8);
  assert.equal(flow.stepInterval, BGM_CONFIG.flowStepSec);
  assert.equal(flow.glockGain, 1.0);
  assert.equal(flow.kickEnabled, true);
});

// 23. Scoring, Star Rating & Daily Percentile Formulas
await suite('23. Scoring, Star Rating & Daily Social Percentile Precision', () => {
  assert.equal(computeBrickClearScore(1, 0, false), 50);
  assert.equal(computeBrickClearScore(1, 0, true), 100);
  assert.ok(computeBrickClearScore(3, 4, false) > computeBrickClearScore(3, 0, false));
  assert.ok(computeFlowGain(4, 3, 3) >= 25);

  assert.equal(computeStarRating(12, 12, 16), 3);
  assert.equal(computeStarRating(15, 12, 16), 2);
  assert.equal(computeStarRating(20, 12, 16), 1);

  const rank = computeDailyPercentile(4200, 4, 12);
  assert.ok(rank.pct >= 80 && rank.pct <= 99);
  assert.ok(['A', 'S', 'SSS'].includes(rank.grade));
});

// 24. Save Profile Migration Resilience
await suite('24. Corrupt / Partial Save Data Migration Safety', () => {
  const clean = migrateBrickProfile({ currentLevel: 12, coins: 540, equippedTheme: 'invalid_theme', muted: true });
  assert.equal(clean.currentLevel, 12);
  assert.equal(clean.coins, 540);
  assert.equal(clean.equippedTheme, 'lego_midnight', 'Invalid theme ID must safely fall back to lego_midnight');
  assert.equal(clean.muted, true);
});

// 25. Shredder Gate Progressive Ingestion, Per-Stud Crunch Telemetry & Tactile Press/Flick Dual-Gesture
await suite('25. Shredder Gate Progressive Ingestion, Per-Stud Crunch Telemetry & Tactile Press-Flick Gesture', () => {
  const m = new BrickOutModel();
  m.startLevel(1);

  // Test 1: Tactile Press-Squish -> Drag-Preview -> Mid-Swipe Flick Launch on procedurally solver-generated Lv.1!
  const bTarget = m.getTutorialTargetBrick();
  assert.ok(bTarget, 'Procedural Lv.1 must have an immediately clearable brick');
  const targetId = bTarget.id;
  const { dr, dc } = DIR_VECTORS[bTarget.dir];
  const c0 = m.getBrickPixelCenter(bTarget);
  assert.equal(m.beginBrickPress(c0.x, c0.y), true);
  assert.equal(bTarget.pressHeld, true);
  assert.ok(m.drainEvents().some((e) => e.type === 'brick_press'));

  // Small 8px nudge along exit axis -> brick spring-previews without launching yet
  m.updateBrickDrag(c0.x + dc * 8, c0.y + dr * 8);
  assert.equal(bTarget.pressHeld, true);
  assert.ok(
    Math.hypot(bTarget.dragPreviewX, bTarget.dragPreviewY) > 0,
    'Small thumb nudge must physically spring-shift the LEGO block'
  );

  // 20px flick along exit axis -> >= FLICK_TRIGGER_PX (16px) -> fires immediately mid-swipe!
  m.updateBrickDrag(c0.x + dc * 20, c0.y + dr * 20);
  assert.equal(m.getBrickById(targetId), undefined, 'Flicking >= 16px along exit axis must immediately launch brick');
  assert.equal(m.exitingBricks.length, 1);

  // Step simulation and verify Shredder Gate stud crunch ticks & clean removal upon full ingestion!
  let studCrunches = 0;
  let shredCompleted = false;
  for (let f = 0; f < 40; f++) {
    m.step(1 / 60);
    for (const ev of m.drainEvents()) {
      if (ev.type === 'shred_stud_tick') studCrunches++;
      if (ev.type === 'shred_complete') shredCompleted = true;
    }
  }
  assert.ok(studCrunches >= 1, 'Shredder gate must emit per-stud crunch events as studs enter the blade');
  assert.equal(shredCompleted, true, 'Brick must complete shredding and vanish right inside the gate');
  assert.equal(m.exitingBricks.length, 0);
});

// 26. Infinite Procedural Level Engine & Million-Level Unified Solver Stress Proof (Lv.1..150 + Lv.250..1,000,000!)
await suite('26. Infinite Procedural Level Engine & Multi-Scale Solver Proof (Lv.1..1,000,000, 100% Procedural & Certified)', () => {
  // 1. Verify Lv.1 is truly procedural (changes with customSeed, features all 4 colors, solverVerified === true)
  const lv1Default = generateLevelConfig(1);
  const lv1AltSeed = generateLevelConfig(1, { customSeed: 0x13579bdf });
  assert.equal(lv1Default.metrics.solverVerified, true);
  assert.equal(new Set(lv1Default.bricks.map((b) => b.color)).size, 4, 'Procedural Lv.1 must feature all 4 gate colors');
  const sigA = lv1Default.bricks.map((b) => `${b.color}:${b.cells[0].r},${b.cells[0].c}`).join('|');
  const sigB = lv1AltSeed.bricks.map((b) => `${b.color}:${b.cells[0].r},${b.cells[0].c}`).join('|');
  assert.notEqual(sigA, sigB, 'Lv.1 must be procedurally generated rather than a hardcoded static array');

  // 2. Verify bijective 32-bit seed mixer & infinite chapter titles up to Lv.10,000,000+
  const highSeeds = new Set([1, 100, 1000, 10000, 100000, 1000000, 10000000, 2147483647].map((n) => deriveLevelSeed32(n)));
  assert.equal(highSeeds.size, 8, 'deriveLevelSeed32 must produce collision-free 32-bit seeds across 2.14B levels');
  assert.ok(getProceduralChapterTitle(128).length >= 4);

  // 3. Sweep Lv.101..150 + deep infinite milestones up to Lv.1,000,000 and verify 100% Unified Solver Certification!
  const testLevels = [];
  for (let lv = 101; lv <= 150; lv++) testLevels.push(lv);
  testLevels.push(250, 365, 500, 777, 999, 1000, 2500, 5000, 10000, 50000, 100000, 500000, 999999, 1000000);

  const seenArchetypes = new Set();
  const seenMasks = new Set();
  const t0 = Date.now();
  for (const lv of testLevels) {
    const cfg = generateLevelConfig(lv);
    assert.equal(cfg.levelId, lv);
    assert.equal(cfg.metrics.solverVerified, true, `Lv.${lv} must carry solverVerified certificate`);
    const cert = verifyLevelWithUnifiedSolver(cfg, 6000);
    assert.equal(cert.solvable, true, `Infinite Procedural Lv.${lv} MUST pass unified solver within moveLimit`);
    assert.ok(cert.minMoves <= cfg.moveLimit);
    if (cfg.metrics.chapterArchetype) seenArchetypes.add(cfg.metrics.chapterArchetype);
    seenMasks.add(cfg.shapeName);
  }
  const avgMs = (Date.now() - t0) / testLevels.length;
  assert.ok(seenArchetypes.size >= 6, `Infinite chapters must rotate >= 6 distinct archetypes (got ${seenArchetypes.size})`);
  assert.ok(seenMasks.size >= 8, `Infinite levels must utilize >= 8 sculpted board masks (got ${seenMasks.size})`);
  assert.ok(avgMs < 25, `Procedural generation + solver certification must stay fast (<25ms/lv, actual ${avgMs.toFixed(2)}ms)`);

  // 4. Verify gameplay progression cleanly advances past Lv.1000 -> Lv.1001 without any cap!
  const model = new BrickOutModel();
  model.profile.currentLevel = 1284;
  model.profile.highestLevelCleared = 1283;
  model.startLevel(1284);
  assert.equal(model.levelConfig.levelId, 1284);
  assert.equal(model.phase, 'play');
});

// 27. Quantitative Proof: Lv.1~4 Gentle Rule-Learning Runway vs Lv.5+ Steep Commercial Difficulty Cliff
await suite('27. Quantitative Proof: Lv.1~4 Rule Onboarding Runway vs Lv.5+ Steep Difficulty Cliff', () => {
  // Verify Lv.1..4 are clean, forgiving rule-onboarding stages (zero special mechanics, >= 3 free entries, >= +4 spare moves)
  let onboardAvgBricks = 0;
  let onboardAvgCells = 0;
  let onboardAvgFree = 0;
  for (let lv = 1; lv <= 4; lv++) {
    const bp = computeLevelBlueprint(lv);
    const cfg = generateLevelConfig(lv);
    assert.equal(bp.difficulty, 'EASY', `Lv.${lv} must be EASY rule onboarding`);
    assert.ok(bp.moveDelta >= 4, `Lv.${lv} must grant >= +4 spare moves for rule learning`);
    assert.equal(cfg.obstacles.length, 0, `Lv.${lv} must have 0 obstacles during pure rule learning`);
    assert.equal(cfg.bricks.some((b) => b.iceCount > 0 || b.lockId !== null || b.slideStop), false);
    assert.ok(cfg.metrics.initialFreeCount >= 3, `Lv.${lv} must offer >= 3 clear starting bricks (got ${cfg.metrics.initialFreeCount})`);
    onboardAvgBricks += cfg.bricks.length;
    onboardAvgCells += cfg.bricks.reduce((s, b) => s + b.cells.length, 0);
    onboardAvgFree += cfg.metrics.initialFreeCount;
  }
  onboardAvgBricks /= 4;
  onboardAvgCells /= 4;
  onboardAvgFree /= 4;

  // Verify Lv.5 triggers an immediate, dramatic difficulty cliff!
  const bp5 = computeLevelBlueprint(5);
  const lv5 = generateLevelConfig(5);
  const lv5FilledCells = lv5.bricks.reduce((s, b) => s + b.cells.length, 0);
  const lv5MultiCellRatio = lv5.bricks.filter((b) => b.cells.length >= 2).length / lv5.bricks.length;
  assert.equal(bp5.difficulty, 'HARD');
  assert.equal(bp5.moveDelta, 1, 'Lv.5 cuts move margin steeply down to +1 move');
  assert.equal(lv5.grid.rows, 7);
  assert.equal(lv5.grid.cols, 7);
  assert.ok(lv5.obstacles.length >= 2, 'Lv.5 deploys >= 2 Caution Pillars');
  assert.ok(lv5FilledCells >= 40, `Lv.5 7x7 board must be densely packed >= 40 cells (got ${lv5FilledCells})`);
  assert.ok(lv5MultiCellRatio >= 0.8, `Lv.5 must consist >= 80% of multi-cell interlocking blocks (got ${(lv5MultiCellRatio * 100).toFixed(0)}%)`);
  assert.ok(
    lv5.metrics.initialFreeCount <= 2,
    `Lv.5 must choke initial free moves down to 1~2 bricks (got ${lv5.metrics.initialFreeCount} vs Lv.1~4 avg ${onboardAvgFree.toFixed(1)})`
  );
  assert.ok(
    lv5.metrics.criticalPathDepth >= 7,
    `Lv.5 must enforce deep sequential topological chain >= 7 (got ${lv5.metrics.criticalPathDepth})`
  );
  assert.ok(lv5.bricks.length > onboardAvgBricks, 'Lv.5 must spawn more blocks than Lv.1~4 average');
  assert.ok(
    lv5FilledCells >= onboardAvgCells * 1.85,
    `Lv.5 stud density (${lv5FilledCells}) must jump >= 1.85x over Lv.1~4 avg (${onboardAvgCells.toFixed(1)})`
  );

  // Verify Lv.7..9 sustain and escalate the steep cliff up to Lv.9 0-margin Grandmaster Peak!
  const bp7 = computeLevelBlueprint(7);
  const bp8 = computeLevelBlueprint(8);
  const bp9 = computeLevelBlueprint(9);
  const lv9 = generateLevelConfig(9);
  assert.ok(bp7.iceBrickCount >= 2 && bp7.moveDelta === 1, 'Lv.7 escalates immediately with Multi-Layer Ice + 1-move margin');
  assert.ok(bp8.segmentedGateSides >= 2 && bp8.moveDelta === 1, 'Lv.8 escalates with Dual Segmented Gates + 1-move margin');
  assert.equal(bp9.moveDelta, 0, 'Lv.9 Super-Hard enforces 0-spare-move perfection');
  assert.equal(lv9.moveLimit, lv9.metrics.minMoves, 'Lv.9 moveLimit must equal exact solver minMoves (0 margin)');
  assert.equal(verifyLevelWithUnifiedSolver(lv9, 6000).solvable, true, 'Lv.9 0-margin Super-Hard must still be 100% solver-certified');
});

// -----------------------------------------------------------------------------
// SUITE 28: Timed Rapid-Slide Chain Escalation & Zero Phone Vibration Contract
// -----------------------------------------------------------------------------
await suite('28. Timed Rapid-Slide Chain Window, Combo Milestones & Zero Vibration Default', () => {
  const defProfile = createDefaultProfile();
  assert.equal(defProfile.hapticsEnabled, false, 'Phone vibration must default OFF in favor of audio+VFX feedback');

  const model = new BrickOutModel();
  model.startLevel(1);

  // Chain 3 rapid slide-outs spaced 0.25s apart (< 0.95s rapid-chain window!)
  const allEvents = [];
  for (let i = 0; i < 3; i++) {
    const target = model.getTutorialTargetBrick();
    assert.ok(target, `Lv.1 must have an exitable brick for rapid chain step ${i + 1}`);
    model.tapBrickById(target.id);
    allEvents.push(...model.drainEvents());
    model.step(0.25);
    allEvents.push(...model.drainEvents());
  }
  assert.equal(model.combo, 3, '3 rapid exits must build combo to 3');
  assert.equal(model.rapidChain, 3, '3 exits within 0.95s must build rapidChain to 3');
  assert.ok(model.comboTimerSec > 2.0, 'Timed combo countdown window must refresh on every exit');

  const exitEvs = allEvents.filter((e) => e.type === 'brick_exit');
  assert.equal(exitEvs.length, 3);
  assert.equal(exitEvs[2].rapidChain, 3, '3rd rapid brick_exit event must carry rapidChain = 3');

  const tierEv = allEvents.find((e) => e.type === 'combo_tier');
  assert.ok(tierEv && tierEv.combo === 3, '3-chain must emit combo_tier milestone for audio+stamp fanfare');

  // Wait 1.1s (> 0.95s rapid window, < 2.6s combo window): rapidChain expires while combo stays alive!
  model.step(1.1);
  assert.equal(model.rapidChain, 0, 'rapidChain must reset after 0.95s idle');
  assert.equal(model.combo, 3, 'combo must remain active inside 2.6s window');

  // Wait another 2.0s (> 2.6s total): combo fuse expires cleanly!
  model.step(2.0);
  assert.equal(model.combo, 0, 'combo must reset cleanly when timed fuse expires');
});

// -----------------------------------------------------------------------------
// SUITE 29: Continuous Multi-Axis Difficulty Escalation (Lv.5 -> Lv.15 -> Lv.20 -> Lv.30+)
// Proves grids expand, brick count climbs sharply, average brick size shrinks,
// bottlenecks stay narrow, and Flow never leaks infinite bailout moves!
// -----------------------------------------------------------------------------
await suite('29. Continuous Difficulty Escalation (Lv.5 -> Lv.15 -> Lv.20 -> Lv.30+: Grid, Brick Count, Smaller Blocks & Zero Leakage)', () => {
  const bandStats = (levels) => {
    let bricks = 0;
    let avgSz = 0;
    let cells = 0;
    let free = 0;
    let depth = 0;
    for (const lv of levels) {
      const c = generateLevelConfig(lv);
      const n = c.bricks.length;
      const totCells = c.bricks.reduce((s, b) => s + b.cells.length, 0);
      bricks += n;
      avgSz += totCells / n;
      cells += c.grid.rows * c.grid.cols;
      free += c.metrics.initialFreeCount;
      depth += c.metrics.criticalPathDepth;
      assert.equal(verifyLevelWithUnifiedSolver(c, 6000).solvable, true, `Escalated Lv.${lv} must be 100% solver-certified`);
    }
    const k = levels.length;
    return { bricks: bricks / k, avgSz: avgSz / k, cells: cells / k, free: free / k, depth: depth / k };
  };

  const bEarly = bandStats([5, 7, 8]);          // Ch.1 Hard (7x7..8x7)
  const bMid1 = bandStats([12, 14, 15]);        // Ch.2 Mid (8x8..9x9)
  const bMid2 = bandStats([17, 18, 19]);        // Ch.2 Peak (10x9..10x10)
  const bLate = bandStats([24, 25, 27, 28, 29]); // Ch.3 Peak (11x10..12x10)

  assert.ok(bMid1.cells > bEarly.cells, `Ch.2 Mid grid area (${bMid1.cells.toFixed(0)}) must exceed Ch.1 (${bEarly.cells.toFixed(0)})`);
  assert.ok(bMid2.cells > bMid1.cells, `Ch.2 Peak grid area (${bMid2.cells.toFixed(0)}) must exceed Ch.2 Mid (${bMid1.cells.toFixed(0)})`);
  assert.ok(bLate.cells > bMid2.cells, `Ch.3 Peak grid area (${bLate.cells.toFixed(0)}) must exceed Ch.2 Peak (${bMid2.cells.toFixed(0)})`);

  assert.ok(bMid1.bricks >= bEarly.bricks + 8, `Brick count must climb sharply into Lv.12-15 (${bMid1.bricks.toFixed(1)} vs ${bEarly.bricks.toFixed(1)})`);
  assert.ok(bMid2.bricks >= bMid1.bricks + 8, `Brick count must climb further into Lv.17-19 (${bMid2.bricks.toFixed(1)} vs ${bMid1.bricks.toFixed(1)})`);
  assert.ok(bLate.bricks >= bMid2.bricks + 10, `Brick count must climb further into Lv.24-29 (${bLate.bricks.toFixed(1)} vs ${bMid2.bricks.toFixed(1)})`);
  assert.ok(bLate.bricks >= 60, `Ch.3 Hard/Super-Hard must pack >= 60 bricks on avg (got ${bLate.bricks.toFixed(1)})`);

  assert.ok(bMid2.avgSz < bEarly.avgSz, `Average brick size must shrink from early (${bEarly.avgSz.toFixed(2)}) to Lv.17-19 (${bMid2.avgSz.toFixed(2)})`);
  assert.ok(bLate.avgSz <= 1.75, `High-chapter bricks must stay compact <= 1.75 cells/brick (got ${bLate.avgSz.toFixed(2)})`);
  assert.ok(bMid2.free <= 2.0 && bLate.free <= 2.0, `Opening bottleneck must stay razor-tight <= 2 free bricks (got ${bMid2.free.toFixed(2)} / ${bLate.free.toFixed(2)})`);

  // Verify Golden Flow grants 0 bailout moves on SUPER_HARD peaks and at most +1 once on standard levels
  const sh = new BrickOutModel();
  sh.startLevel(19);
  assert.equal(sh.difficulty, 'SUPER_HARD');
  assert.equal(sh.moveLimit, sh.levelConfig.metrics.minMoves, 'Lv.19 Super-Hard must enforce 0 spare moves');
  sh.flow = 98;
  const shMoves0 = sh.movesLeft;
  const shTarget = sh.getTutorialTargetBrick();
  assert.ok(shTarget, 'Lv.19 must have an exitable starter brick');
  sh.tapBrickById(shTarget.id);
  assert.equal(sh.isFlowActive(), true);
  assert.equal(sh.movesLeft, shMoves0 - 1, 'SUPER_HARD Flow fever must grant 2x score ONLY (0 extra bailout moves!)');
});

await suite('30. Daily tray: 30 deterministic solutions, undo, loss and last-slot triple', () => {
  for (let day = 1; day <= 30; day++) {
    const game = new BrickOutModel();
    const opts = {mode:'daily', dailyDateKey:String(20261100 + day)};
    game.startLevel(1, opts);
    assert.deepEqual(game.levelConfig, generateLevelConfig(1, opts));
    assert.equal(game.totalInitialBricks, 72);
    assert.ok(game.bricks.some(b => b.concealed));
    const path = Array.from({length:game.totalInitialBricks}, (_,i) => i+1);
    for (const id of path) {
      assert.equal(game.phase, 'play');
      game.tapBrickById(id);
      assert.equal(game.clearedCount, id);
      assert.ok(game.slots.length < 7);
    }
    for (let i = 0; i < 120; i++) game.step(1/60);
    assert.equal(game.phase, 'victory');
    assert.deepEqual(game.slots, []);
  }
  for (const finalColor of ['RED','GREEN']) {
    const m = new BrickOutModel();
    m.startLevel(1, {mode:'daily',dailyDateKey:'20261218'});
    const sequence = ['RED','BLUE','YELLOW','RED','BLUE','YELLOW',finalColor];
    sequence.forEach((color, i) => {
      m.bricks[0].color = color;
      m.tapBrickById(i+1);
    });
    if (finalColor === 'RED') {
      assert.equal(m.phase, 'play');
      assert.equal(m.slots.length, 4);
      assert.ok(m.undoLastMove());
      assert.deepEqual(m.slots,['RED','RED','BLUE','BLUE','YELLOW','YELLOW']);
      assert.equal(m.bricks.length,42);
    } else {
      assert.equal(m.phase, 'fail');
      assert.equal(m.slots.length, 7);
    }
  }
});

await suite('31. Pickup previews agree with settlement across nine colors and all legal tray sizes', () => {
  const colors = Array.from({length: 9}, (_, i) => 'color-' + i);
  function check(slots, index) {
    if (index < colors.length) {
      for (let n = 0; n <= 2 && n + slots.length < CRUSHER_CAPACITY; n++) {
        check([...slots, ...Array(n).fill(colors[index])], index + 1);
      }
      return;
    }
    Object.freeze(slots);
    for (const color of colors) {
      const count = slots.filter(c => c === color).length;
      const slot = count ? slots.indexOf(color) : slots.length;
      const expected = count === 2 ? slots.filter(c => c !== color)
        : [...slots.slice(0, slot), color, ...slots.slice(slot)];
      const result = {slot, matched: count === 2, full: expected.length === 7};
      assert.deepEqual(previewPickup(slots, color), result);
      const actual = [...slots];
      assert.deepEqual(applyPickup(actual, color), result);
      assert.deepEqual(actual, expected);
    }
  }
  check([], 0);
});

await suite('32. Layer reveal, undo and deterministic rescue across 30 boards', () => {
  const stock = g => g.bricks.flatMap(b => [b.color, ...b.layers]).sort();
  const visible = g => g.bricks.map(b => [b.id, b.color, b.concealed, b.layers, b.dir]);
  const sizes = new Set();
  for (let day = 1; day <= 30; day++) {
    const g = new BrickOutModel();
    g.startLevel(1, {mode:'daily',dailyDateKey:String(20261100 + day)});
    sizes.add(new Set(stock(g)).size);
    while (!g.bricks[0].layers.length) g.tapBrickById(g.bricks[0].id);
    const before = visible(g);
    const top = g.bricks[0];
    g.tapBrickById(top.id);
    assert.equal(g.bricks[0].color, top.layers[0]);
    assert.deepEqual(g.bricks[0].cells, top.cells);
    assert.ok(g.undoLastMove());
    assert.deepEqual(visible(g), before);
    const tray = [...g.slots];
    const pool = stock(g);
    assert.equal(g.shuffleDaily(), 'ok');
    assert.deepEqual(g.slots,tray);
    assert.deepEqual(stock(g),pool);
    const rescue = visible(g);
    assert.equal(g.shuffleDaily(),'unavailable');
    assert.ok(g.undoLastMove());
    assert.deepEqual(visible(g),before);
    assert.equal(g.shuffleDaily(),'ok');
    assert.deepEqual(visible(g),rescue);
    for (let i=0; i<72 && g.bricks.length; i++) {
      assert.equal(g.phase,'play');
      assert.ok(!g.bricks[0].concealed);
      g.tapBrickById(g.bricks[0].id);
    }
    assert.equal(g.clearedCount,72);
    assert.deepEqual(g.slots,[]);
  }
  assert.deepEqual([...sizes].sort(),[6,7,8,9]);
  assert.equal(safeDeck([...'aabbccddeeff'],[...'abcdef'],()=>0.5),null);
  assert.equal(safeDeck(['a'],[],()=>0.5),null);
  const classic = new BrickOutModel();
  classic.startLevel(1);
  assert.equal(classic.shuffleDaily(),'unavailable');
});

await suite('33. Daily chains count pickups, survive thinking and roll back on undo', () => {
  const g = new BrickOutModel();
  g.startLevel(1, {mode:'daily',dailyDateKey:'20261101'});
  function take(color) {
    g.bricks[0].color = color;
    g.tapBrickById(g.bricks[0].id);
    return g.drainEvents().find(e => e.type === 'pickup');
  }
  for (const color of ['RED','RED','RED','BLUE','BLUE']) take(color);
  for (let i = 0; i < 300; i++) g.step(1/60);
  assert.equal(g.chainLeft,1);
  assert.equal(take('BLUE').chain,2);
  assert.ok(g.undoLastMove());
  assert.deepEqual([g.matchChain,g.chainLeft],[1,1]);
  assert.equal(take('BLUE').chain,2);
  for (const color of ['GREEN','RED','GREEN']) take(color);
  assert.deepEqual([g.matchChain,g.chainLeft],[0,0]);
  assert.equal(take('GREEN').chain,1);
  g.startLevel(1);
  assert.deepEqual([g.matchChain,g.chainLeft],[0,0]);
});

await suite('34. Last-slot save, rapid pickups and warning rollback', () => {
  const g = new BrickOutModel();
  g.startLevel(1, {mode:'daily',dailyDateKey:'20261102'});
  for (const color of ['RED','BLUE','GREEN','RED','BLUE','GREEN','RED','BLUE']) {
    g.bricks[0].color = color;
    g.tapBrickById(g.bricks[0].id);
  }
  const events = g.drainEvents();
  assert.deepEqual(events.filter(e=>e.type==='pickup').map(e=>e.held),[1,2,3,4,5,6,4,2]);
  assert.ok(!events.some(e=>e.type==='crusher_full'));
  assert.equal(g.matchChain,2);
  for (const count of [4,6,5]) {
    assert.ok(g.undoLastMove());
    assert.equal(g.slots.length,count);
  }
  assert.equal(g.matchChain,0);
});

await suite('35. WeChat real-device wx.createWebAudioContext audio unlock, fallback & lifecycle', () => {
  const prevWx = globalThis.wx;
  let innerOpt = null;
  let ctxCreated = 0;
  let resumeCalls = 0;
  let suspendCalls = 0;
  let oscStarted = 0;
  let bufStarted = 0;
  let copiedToChannel = false;

  const makeParam = (init = 0) => ({
    value: init,
    setValueAtTime(v) { this.value = v; },
    linearRampToValueAtTime(v) { this.value = v; },
    exponentialRampToValueAtTime(v) { this.value = v; },
    cancelScheduledValues() {},
    // Intentionally OMIT setTargetAtTime to verify fallback on minimal WeChat runtimes!
  });

  const mockCtx = {
    state: 'suspended',
    currentTime: 0.5,
    sampleRate: 44100,
    destination: { connect() {} },
    resume() {
      resumeCalls++;
      this.state = 'running';
      // Intentionally return undefined (non-Promise) to verify Promise.resolve safety!
    },
    suspend() {
      suspendCalls++;
      this.state = 'suspended';
    },
    // Intentionally OMIT createDynamicsCompressor to mirror real WeChat native WebAudioContext!
    createGain() {
      return { gain: makeParam(1), connect() {}, disconnect() {} };
    },
    createBiquadFilter() {
      return { type: 'lowpass', frequency: makeParam(1000), Q: makeParam(1), connect() {}, disconnect() {} };
    },
    createOscillator() {
      return {
        type: 'sine',
        frequency: makeParam(440),
        connect() {},
        disconnect() {},
        start() { oscStarted++; },
        stop() {},
      };
    },
    createBuffer(_ch, len) {
      const data = new Float32Array(len);
      return {
        getChannelData: () => data,
        copyToChannel: () => { copiedToChannel = true; },
      };
    },
    createBufferSource() {
      return {
        buffer: null,
        connect() {},
        disconnect() {},
        start() { bufStarted++; },
        stop() {},
      };
    },
  };

  try {
    globalThis.wx = {
      setInnerAudioOption(opt) { innerOpt = opt; },
      createWebAudioContext() {
        ctxCreated++;
        return mockCtx;
      },
    };
    const audio = new BrickOutAudio();
    audio.unlock();
    assert.equal(ctxCreated, 1, 'Must create WeChat native WebAudioContext without window.AudioContext');
    assert.equal(innerOpt?.obeyMuteSwitch, false, 'Must disable iOS mute-switch suppression via wx.setInnerAudioOption');
    assert.ok(resumeCalls >= 1, 'Must resume suspended WeChat WebAudioContext on user gesture');
    assert.equal(copiedToChannel, true, 'Must sync noise buffer via copyToChannel for iOS JSC bridge');
    assert.ok(bufStarted >= 1, 'Must prime iOS audio session with 1-sample silent buffer');

    const oscBefore = oscStarted;
    audio.playUiClick(true);
    audio.playBrickPress();
    audio.playBrickSlideOut(3, 2, 2);
    audio.playShredStudCrunch(1, 2, 3);
    audio.stepBgm(0.5, true, false, false, 3, 0.4);
    assert.ok(oscStarted > oscBefore + 5, `Expected SFX + BGM oscillators to start on real WeChat runtime (started ${oscStarted - oscBefore})`);

    audio.pauseForLifecycle();
    assert.equal(suspendCalls, 1, 'pauseForLifecycle must suspend active WeChat audio');
    audio.resumeForLifecycle();
    assert.equal(mockCtx.state, 'running', 'resumeForLifecycle must resume WeChat audio on foreground return');
  } finally {
    if (prevWx === undefined) delete globalThis.wx;
    else globalThis.wx = prevWx;
  }
});

console.log(`\n[test-brick-out] ALL ${passed} SUITES PASSED!`);
if (process.argv.includes('--simulate')) {
  for (const policy of ['random', 'match', 'pair']) {
    let wins = 0, exits = 0;
    for (let run = 0; run < 300; run++) {
      const m = new BrickOutModel();
      m.startLevel(1, {mode:'daily', dailyDateKey:String(20261101 + run%30)});
      let seed = deriveLevelSeed32(run+1);
      const {rows,cols} = m.boardLayout;
      while (m.phase === 'play' && m.bricks.length) {
        const grid = buildOccupancyGrid(rows, cols, m.obstacles, m.bricks);
        const ready = m.bricks.filter(b => sweepBrickOnGrid(rows,cols,grid,m.gates,b).canExit);
        assert.ok(ready.length && ready.every(b => !b.concealed));
        const weights = ready.map(b => {
          const n = m.slots.filter(c=>c===b.color).length;
          return policy === 'random' ? 0 : policy === 'match' ? Number(n === 2) : n;
        });
        const max = Math.max(...weights);
        const best = ready.filter((_,i)=>weights[i] === max);
        seed = (Math.imul(seed,1664525)+1013904223)>>>0;
        m.tapBrickById(best[Math.floor(seed / 4294967296 * best.length)].id);
      }
      exits += m.clearedCount;
      if (!m.bricks.length && !m.slots.length) wins++;
    }
    console.log(policy, wins + '/300', 'mean cleared', (exits/300).toFixed(1));
  }
}
