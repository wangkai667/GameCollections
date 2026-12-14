#!/usr/bin/env node
/**
 * Comprehensive headless commercial verification suite for 《解开耳机线》 (Commercial IAA Edition).
 * Verifies:
 * 1. Exact interior segment intersection geometry (no false endpoint crossings)
 * 2. Hand-crafted showcase levels: Lv 1 (3-rope cascade), Lv 3 (Audio Jacks), Lv 4 (Huarongdao),
 *    Lv 5 (Y-Earphone + Pin), Lv 7 (DJ Rotary Dial + Undo), Lv 9 (Twin-Y Hex Climax Boss!),
 *    Lv 10 (Coiled Short Cable), Lv 15 (Coupled Brass Ring + Snip partner release)
 * 3. 65+ Infinite Staircase Levels (Lv 1..60, 75, 100, 200, 500, 999): all 5 shapes, Dual Rings, 100% solver win!
 * 4. 10 consecutive 100% Offline Deterministic Daily Master Knots (20261210..20261219)
 * 5. Full UntangleAdManager State Machine (mock wx SDK: offline bypass, isEnded=true/false, error recovery,
 *    audio pause/resume hooks, anti-churn Interstitial pacing, Banner show/hide & kill-switch)
 * 6. Full UntangleMetaStore Economy, 6-Skin Cord Workshop, 7-Day Offline Check-In & Legacy Save Migration!
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, loadEsbuild, makeTempMjsPath } from './env.mjs';

const esbuild = loadEsbuild();
const tmpBundle = makeTempMjsPath('untangle_patchbay_v30');
const tmpCfgBundle = makeTempMjsPath('untangle_cfg_v30');
const tmpAdBundle = makeTempMjsPath('untangle_ads_v30');
const tmpMetaBundle = makeTempMjsPath('untangle_meta_v30');
const tmpAudioBundle = makeTempMjsPath('untangle_audio_v30');

const bundleOpts = (entry, out) => ({
  entryPoints: [path.join(ROOT, entry)],
  outfile: out,
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2020',
});

await Promise.all([
  esbuild.build(bundleOpts('projects/wc-untangle-cord/src/game/UntangleModel.ts', tmpBundle)),
  esbuild.build(bundleOpts('projects/wc-untangle-cord/src/game/UntangleConfig.ts', tmpCfgBundle)),
  esbuild.build(bundleOpts('projects/wc-untangle-cord/src/game/UntangleAdManager.ts', tmpAdBundle)),
  esbuild.build(bundleOpts('projects/wc-untangle-cord/src/game/UntangleMetaStore.ts', tmpMetaBundle)),
  esbuild.build(bundleOpts('projects/wc-untangle-cord/src/game/UntangleAudio.ts', tmpAudioBundle)),
]);

const { UntangleModel, segmentIntersectStrict, segmentsCollide } = await import(pathToFileURL(tmpBundle).href);
const {
  THEME_PALETTES,
  resolveEffectiveSkin,
  buildDailyKnotConfig,
  ACHIEVEMENTS,
  TIER_MILESTONES,
  CORD_SKINS,
  DAILY_CHECKIN_REWARDS,
  UNTANGLE_AD_CONFIG,
  ECONOMY_CONFIG,
  SCENE_THEME_UNLOCKS,
  ROPE_COLOR_CHANNEL,
  STREAK_ATMOSPHERE,
  getStreakFlameTier,
  getStreakBpm,
  getVictoryMultiplierForPos,
} = await import(pathToFileURL(tmpCfgBundle).href);
const { UntangleAdManager } = await import(pathToFileURL(tmpAdBundle).href);
const { UntangleMetaStore } = await import(pathToFileURL(tmpMetaBundle).href);
const { UntangleAudio } = await import(pathToFileURL(tmpAudioBundle).href);

function playWithSolverToWin(model, maxSteps = 18) {
  let steps = 0;
  let dialTwists = 0;
  while (model.status === 'playing' && steps < maxSteps) {
    const move = model.computeBestHintMove();
    assert.ok(move, `Lv${model.config.level} step ${steps + 1}: solver/hint returned null while still playing!`);
    if (move.kind === 'rotate_dial') {
      const res = model.rotateInnerDial(move.dir);
      assert.equal(
        res.kind,
        'rotated',
        `Lv${model.config.level} step ${steps + 1}: rotateInnerDial(${move.dir}) failed with ${res.kind}!`
      );
      dialTwists++;
    } else {
      const ok = model.movePlugToSocket(move.ropeId, move.end, move.toSocket);
      assert.equal(
        ok,
        true,
        `Lv${model.config.level} step ${steps + 1}: movePlugToSocket(rope=${move.ropeId}, end=${move.end}, to=${move.toSocket}) failed!`
      );
    }
    steps++;
    for (let f = 0; f < 130; f++) {
      model.stepPhysics(1 / 60);
      if (model.status !== 'playing') break;
    }
  }
  return { steps, dialTwists };
}

try {
  // 1. Exact strict interior intersection geometry
  const hit = segmentIntersectStrict({ x: 0, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }, { x: 100, y: 0 });
  assert.ok(hit && Math.abs(hit.x - 50) < 0.01 && Math.abs(hit.y - 50) < 0.01, 'X crossing must intersect at (50,50)');
  const sharedEnd = segmentIntersectStrict({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 100 });
  assert.equal(sharedEnd, null, 'Shared endpoint must NOT count as crossing');
  const plugOverlap = segmentsCollide({ x: 116, y: 952 }, { x: 375, y: 952 }, { x: 634, y: 322 }, { x: 246, y: 952 });
  assert.ok(plugOverlap !== null, 'Horizontal cord passing straight across another rope plug MUST collide');
  assert.equal(
    segmentsCollide({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 100 }),
    null,
    'Shared endpoint must still NOT falsely collide'
  );

  // 2. Lv 1: 1-move triple-rope domino cascade + live hoverClearCount=3 preview + micro-hitstop + hint copy!
  const lv1 = new UntangleModel(1);
  assert.equal(lv1.ropes.length, 3, 'Lv1 must have 3 ropes');
  assert.equal(lv1.crossings.length, 2, 'Lv1 must start with 2 clean crossings');
  assert.ok(lv1.activeHint, 'Lv1 must open with gentle drag hint');
  assert.ok(lv1.getActiveHintCopyZh().length >= 6, 'Active hint must provide clear Chinese guided copy');

  const s7 = lv1.sockets[7];
  const s4 = lv1.sockets[4];
  assert.equal(lv1.beginDrag(s7.x, s7.y).kind, 'picked');
  const hUpd = lv1.updateDrag(s4.x, s4.y);
  assert.equal(hUpd.hoverSocket, 4, 'Lv1 hover must magnetically snap onto empty socket 4');
  assert.equal(hUpd.hoverClearCount, 3, 'Lv1 hover over socket 4 must live-preview 3-rope cascade!');
  assert.equal(hUpd.dissolvedCrossings.length, 2, 'Sweeping Lv1 cord to socket 4 must emit exact 2 dissolved crossing points!');
  assert.equal(lv1.ropes.every((r) => r.willClearPreview), true, 'All 3 ropes must glow in willClearPreview');
  const endRes = lv1.endDrag();
  assert.equal(endRes.kind, 'moved', 'Lv1 plug release into socket 4 must succeed');
  let totalSnapped = 0;
  let sawHitstop = false;
  for (let k = 0; k < 140; k++) {
    const ev = lv1.stepPhysics(1 / 60);
    totalSnapped += ev.snappedRopes.length;
    if (lv1.hitstopTimer > 0) sawHitstop = true;
    if (lv1.status === 'won') break;
  }
  assert.equal(lv1.status, 'won', 'Lv1 must auto-clear all 3 ropes and reach victory');
  assert.equal(totalSnapped, 3, 'All 3 ropes must snap-clear in cascade');
  assert.equal(sawHitstop, true, 'Snapping cascade must trigger tactile micro-hitstop');
  assert.equal(lv1.getStarsEarned(), 3, '1-move Lv1 clear must award 3 stars');
  const stemMask1 = [false, false, false, false, false, false];
  assert.equal(lv1.fillActiveStemMask(stemMask1), 3, 'All 3 cleared Lv1 ropes must electrify 3 live music stems!');

  // 3. Lv 3 & Lv 4: ⚡ Colored Target Audio Jacks & Huarongdao Swap
  const lv3 = new UntangleModel(3);
  assert.equal(lv3.config.shape, 'studio_grid', 'Lv3 must debut studio_grid');
  assert.equal(lv3.getUnsatisfiedJackCount(), 2, 'Lv3 must start with 2 unsatisfied colored Audio Jacks');
  assert.equal(lv3.movePlugToSocket(1, 'A', 0), true, 'Lv3 move 1: Coral -> Coral⚡ Jack must succeed');
  for (let f = 0; f < 100; f++) lv3.stepPhysics(1 / 60);
  assert.equal(lv3.getActiveRopeCount(), 1, 'After Lv3 move 1, Cobalt must remain active waiting for Blue⚡ Jack!');
  const lv3Steps = 1 + playWithSolverToWin(lv3).steps;
  assert.equal(lv3.status, 'won', 'Lv3 must be cleanly won once Cobalt plugs into Blue⚡ Jack');
  assert.ok(lv3Steps >= 2);

  const lv4 = new UntangleModel(4);
  assert.equal(lv4.verifiedMinMoves, 3, `Lv4 Huarongdao swap must be exact 3 moves (got ${lv4.verifiedMinMoves})`);
  assert.equal(playWithSolverToWin(lv4).steps, 3, 'Lv4 solver must finish in exact 3 moves');
  assert.equal(lv4.status, 'won');

  // 4. Lv 5 (T1·1): 🎧 True 3-End Y-Splitter Earphone + Bolted Metal Anchor
  const lv5 = new UntangleModel(5);
  assert.equal(lv5.config.tier, 1);
  assert.equal(lv5.config.shape, 'double_ring');
  const yRope = lv5.ropes.find((r) => r.kind === 'y_earphone');
  assert.ok(yRope && yRope.socketC !== null, 'Lv5 must contain a 3-end Y-Earphone');
  const pinRope = lv5.ropes.find((r) => r.pinnedA || r.pinnedB || r.pinnedC);
  assert.ok(pinRope, 'Lv5 must include a bolted metal anchor');
  const pinSock = pinRope.pinnedA ? pinRope.socketA : pinRope.pinnedB ? pinRope.socketB : pinRope.socketC;
  assert.equal(lv5.beginDrag(lv5.sockets[pinSock].x, lv5.sockets[pinSock].y).kind, 'pinned');
  const lv5Steps = playWithSolverToWin(lv5).steps;
  assert.equal(lv5.status, 'won');
  assert.ok(lv5Steps >= 3);

  // 4b. Lv 7 (T1·3): 🔄 DJ Turntable Rotary Inner Dial Debut + Free Undo Reversal
  const lv7 = new UntangleModel(7);
  assert.equal(lv7.hasRotaryDial, true);
  const preSockets = lv7.ropes.map((r) => [r.socketA, r.socketB]);
  const rotRes = lv7.rotateInnerDial(1);
  assert.equal(rotRes.kind, 'rotated');
  assert.equal(rotRes.movedEnds, 3);
  for (let f = 0; f < 65; f++) lv7.stepPhysics(1 / 60);
  assert.equal(lv7.getActiveRopeCount(), 2, 'Rotating Lv7 DJ knob must immediately trigger a ×2 double cascade pop!');
  assert.equal(lv7.useUndo(), true, 'Free Undo after DJ dial twist must succeed');
  for (let f = 0; f < 25; f++) lv7.stepPhysics(1 / 60);
  assert.deepEqual(lv7.ropes.map((r) => [r.socketA, r.socketB]), preSockets);
  const lv7Res = playWithSolverToWin(lv7);
  assert.equal(lv7.status, 'won');
  assert.ok(lv7Res.dialTwists >= 1);
  assert.equal(lv7Res.steps, 3);

  // 4c. Lv 9 (T1·5 Boss): 🏆 Hand-Crafted Twin Y-Earphone Hex-Frame Climax Boss!
  const tLv9 = performance.now();
  const lv9 = new UntangleModel(9);
  const lv9LoadMs = performance.now() - tLv9;
  assert.equal(lv9.config.isBoss, true, 'Lv9 must be T1 Climax Boss');
  assert.equal(lv9.config.shape, 'hex_frame', 'Lv9 Boss must be on 12-socket hex_frame');
  assert.equal(lv9.ropes.filter((r) => r.kind === 'y_earphone').length, 2, 'Lv9 Boss must feature Twin 3-End Y-Earphones!');
  assert.equal(lv9.ropes.filter((r) => r.requiresTargetJack).length, 3, 'Lv9 Boss must feature 3-way Colored Audio Jacks!');
  assert.ok(lv9.verifiedMinMoves >= 4 && lv9.verifiedMinMoves <= 5, `Lv9 Boss min moves must be 4..5 (got ${lv9.verifiedMinMoves})`);
  assert.ok(lv9LoadMs < 25, `Hand-crafted Lv9 Boss must instantiate instantaneously (<25ms, got ${lv9LoadMs.toFixed(1)}ms)`);
  const lv9Res = playWithSolverToWin(lv9);
  assert.equal(lv9.status, 'won', 'Lv9 Boss must cleanly solve to victory');
  assert.ok(lv9Res.steps >= 4 && lv9Res.steps <= lv9.moveBudget, `Lv9 Boss solver must solve cleanly within budget (got ${lv9Res.steps}/${lv9.moveBudget})`);

  // 5. Lv 10 (T2·1): 🔌 Coiled Short Cable physical max-reach clamping!
  const lv10 = new UntangleModel(10);
  const shortRope = lv10.ropes.find((r) => r.maxStretch !== null);
  assert.ok(shortRope, 'Lv10 must include Coiled Short Cable with maxStretch');
  const sA = lv10.sockets[shortRope.socketA];
  const sB = lv10.sockets[shortRope.socketB];
  assert.equal(lv10.beginDrag(sA.x, sA.y).kind, 'picked');
  const farX = sB.x < 375 ? 695 : 55;
  const farY = sB.y < 637 ? 1060 : 215;
  const upd = lv10.updateDrag(farX, farY);
  assert.equal(lv10.drag.overstretched, true);
  assert.equal(upd.newlyOverstretched, true);
  const rel = lv10.endDrag();
  assert.equal(rel.kind, 'returned');
  assert.equal(rel.overstretched, true);
  assert.equal(lv10.movesUsed, 0);
  assert.equal(playWithSolverToWin(lv10).steps, 3);
  assert.equal(lv10.status, 'won');

  // 6. Lv 15 (T3·1): 💍 Coupled Brass Ring + Snip partner release
  const lv15 = new UntangleModel(15);
  assert.equal(lv15.getActiveRings().length, 1);
  assert.equal(lv15.movePlugToSocket(3, 'B', 2), true);
  for (let f = 0; f < 100; f++) lv15.stepPhysics(1 / 60);
  assert.equal(lv15.movePlugToSocket(1, 'A', 5), true);
  for (let f = 0; f < 100; f++) lv15.stepPhysics(1 / 60);
  assert.equal(lv15.getRopeById(1).waitingOnRingPartner, true);
  assert.equal(lv15.movePlugToSocket(2, 'A', 1), true);
  let ringShatterEventCount = 0;
  for (let f = 0; f < 120; f++) {
    const ev = lv15.stepPhysics(1 / 60);
    for (const sn of ev.snappedRopes) {
      if (sn.ringBroken && Number.isFinite(sn.ringX) && Number.isFinite(sn.ringY)) {
        ringShatterEventCount++;
      }
    }
  }
  assert.equal(ringShatterEventCount, 1, 'Coupled Brass Ring must fire EXACTLY 1 ringBroken shatter event per ring!');
  assert.equal(lv15.status, 'won');

  const lv15Snip = new UntangleModel(15);
  const targetRingRope = lv15Snip.ropes.find((r) => r.ringGroupId === 1);
  const partnerRope = lv15Snip.ropes.find((r) => r.ringGroupId === 1 && r.id !== targetRingRope.id);
  assert.equal(lv15Snip.toggleSnipMode(), true);
  const midPt = targetRingRope.nodes[Math.floor(targetRingRope.nodes.length / 2)];
  assert.equal(lv15Snip.beginDrag(midPt.x, midPt.y).kind, 'snipped');
  assert.equal(partnerRope.ringGroupId, null);

  // 7. 65-Level Infinite Staircase Stress Audit (Lv 1..60 + Lv 75, 100, 200, 500, 999)
  const testLevels = [...Array.from({ length: 60 }, (_, i) => i + 1), 75, 100, 200, 500, 999];
  const seenShapes = new Set();
  let maxLoadMs = 0;
  const sampleReport = [];
  for (const lv of testLevels) {
    const t0 = performance.now();
    const m = new UntangleModel(lv);
    const loadMs = performance.now() - t0;
    if (loadMs > maxLoadMs) maxLoadMs = loadMs;
    seenShapes.add(m.config.shape);

    const expTier = lv < 5 ? 0 : Math.floor((lv - 5) / 5) + 1;
    const expSub = lv < 5 ? lv : ((lv - 5) % 5) + 1;
    assert.equal(m.config.tier, expTier, `Lv${lv} tier mismatch`);
    assert.equal(m.config.subStep, expSub, `Lv${lv} subStep mismatch`);
    assert.equal(m.config.isBoss, lv >= 5 && expSub === 5, `Lv${lv} isBoss mismatch`);
    assert.ok(m.sockets.some((s) => s.occupantRopeId === null), `Lv${lv} must have >= 1 empty socket`);
    assert.ok(m.getActiveRopeCount() === m.totalRopes, `Lv${lv} must open with 0 prematurely cleared ropes`);
    assert.ok(loadMs < 240, `Lv${lv} generation took too long: ${loadMs.toFixed(1)}ms`);

    for (let f = 0; f < 20; f++) m.stepPhysics(1 / 60);
    for (const r of m.ropes) {
      const chains = r.kind === 'y_earphone' ? [r.nodes, r.branchB, r.branchC] : [r.nodes];
      for (const ch of chains) {
        for (const nd of ch) {
          assert.ok(Number.isFinite(nd.x) && Number.isFinite(nd.y), `Lv${lv} Verlet NaN`);
          assert.ok(nd.x > 10 && nd.x < 740 && nd.y > 150 && nd.y < 1180, `Lv${lv} Verlet escaped bounds`);
        }
      }
    }

    const rCount = m.getActiveRings().length;
    if (lv >= 32) assert.equal(rCount, 2, `Lv${lv} (T6+ Master) must activate Dual Coupled Rings!`);
    const initMin = m.verifiedMinMoves;
    const budget = m.moveBudget;
    const wonRes = playWithSolverToWin(m, 18);
    assert.equal(
      m.status,
      'won',
      `Lv${lv} (${m.config.shape}) failed to reach victory via solver! rem=${m.getActiveRopeCount()}, steps=${wonRes.steps}/${budget}`
    );
    if (lv <= 15 || lv % 10 === 0 || lv >= 75) {
      const tierTag = `T${m.config.tier}·${m.config.subStep}${m.config.isBoss ? '🏆' : '  '}`;
      sampleReport.push(
        `Lv${String(lv).padStart(3, ' ')} ${tierTag} [${m.config.shape.padEnd(11, ' ')}] ropes=${m.totalRopes} min=${initMin} par=${m.parMoves} solved=${wonRes.steps}/${budget} (${loadMs.toFixed(1)}ms)`
      );
    }
  }
  assert.equal(seenShapes.size, 5);

  // 7b. Helper Refill + Silent DDA + Undo + Revive + Tap-to-Select
  const refillModel = new UntangleModel(3);
  refillModel.helpersRemaining.hint = 0;
  refillModel.helpersRemaining.snip = 0;
  refillModel.refillHelper('hint', 2);
  refillModel.refillHelper('snip', 1);
  assert.equal(refillModel.helpersRemaining.hint, 2, 'refillHelper must refill hints');
  assert.equal(refillModel.helpersRemaining.snip, 1, 'refillHelper must refill snips');

  const baseLv10 = new UntangleModel(10);
  const ddaCap = new UntangleModel(10);
  ddaCap.loadLevel(10, undefined, 99);
  assert.equal(ddaCap.moveBudget, baseLv10.moveBudget + 2);

  const undoTest = new UntangleModel(1);
  undoTest.movePlugToSocket(3, 'B', 4);
  for (let f = 0; f < 14; f++) undoTest.stepPhysics(1 / 60);
  assert.equal(undoTest.useUndo(), true);
  assert.equal(undoTest.getActiveRopeCount(), 3);
  assert.ok(undoTest.plugFlight !== null);

  const revTest = new UntangleModel(3);
  const hintsBeforeRev = revTest.helpersRemaining.hint;
  revTest.movesUsed = revTest.moveBudget;
  revTest.stepPhysics(1 / 60);
  assert.equal(revTest.status, 'failed');
  assert.equal(revTest.useRevive(), true);
  assert.equal(revTest.getRemainingMoves(), 5);
  assert.ok(revTest.activeHint !== null, 'Revive combo pack must auto-illuminate the next winning Smart Hint!');
  assert.equal(revTest.helpersRemaining.hint, hintsBeforeRev, 'Bonus revive hint must NOT consume player owned hints!');

  // 8. 5 Real-Life Procedural Scene Themes + 10 Consecutive Offline Daily Master Knots
  assert.deepEqual(Object.keys(THEME_PALETTES).sort(), ['denim', 'djdeck', 'powerstrip', 'toy', 'wood']);
  assert.equal(resolveEffectiveSkin('auto', 1, false), 'toy');
  assert.equal(resolveEffectiveSkin('auto', 2, false), 'denim');
  assert.equal(resolveEffectiveSkin('auto', 3, false), 'wood');
  assert.equal(resolveEffectiveSkin('auto', 4, false), 'powerstrip');
  assert.equal(resolveEffectiveSkin('auto', 5, false), 'djdeck');
  assert.equal(resolveEffectiveSkin('auto', 1, true), 'djdeck');

  const dailyDates = Array.from({ length: 10 }, (_, i) => `202612${String(10 + i).padStart(2, '0')}`);
  for (const dKey of dailyDates) {
    const d1 = new UntangleModel(1);
    d1.loadDailyKnot(dKey);
    const d2 = new UntangleModel(1);
    d2.loadDailyKnot(dKey);
    assert.deepEqual(
      d1.ropes.map((r) => [r.color, r.socketA, r.socketB, r.socketC]),
      d2.ropes.map((r) => [r.color, r.socketA, r.socketB, r.socketC]),
      `Daily Knot ${dKey} must be 100% deterministic offline!`
    );
    const cfg = buildDailyKnotConfig(dKey);
    playWithSolverToWin(d1, 18);
    assert.equal(d1.status, 'won', `Daily Knot ${dKey} (${cfg.shape}) must be 100% solvable!`);
  }

  // One-handed Tap-to-Select + Out-of-reach rejection
  const tapLv1 = new UntangleModel(1);
  assert.equal(tapLv1.selectPlug(3, 'B'), true);
  const tapMove = tapLv1.tryTapEmptySocketForSelected(tapLv1.sockets[4].x, tapLv1.sockets[4].y);
  assert.equal(tapMove.kind, 'moved');
  for (let f = 0; f < 130; f++) tapLv1.stepPhysics(1 / 60);
  assert.equal(tapLv1.status, 'won');

  const tapLv10 = new UntangleModel(10);
  assert.equal(tapLv10.selectPlug(1, 'A'), true);
  assert.equal(tapLv10.tryTapEmptySocketForSelected(tapLv10.sockets[0].x, tapLv10.sockets[0].y).kind, 'out_of_reach');

  // 9. Commercial Switch-Controlled WeChat IAA Ad Manager State Machine Tests
  assert.equal(UNTANGLE_AD_CONFIG.enabled, false, 'Production default MUST ship with UNTANGLE_AD_CONFIG.enabled = false (offline review-safe!)');
  assert.equal(CORD_SKINS.length, 6, 'Must define 6 procedural cord material skins');
  assert.equal(DAILY_CHECKIN_REWARDS.length, 7, 'Must define 7 offline check-in rewards');
  assert.equal(ACHIEVEMENTS.length, 8);
  assert.equal(TIER_MILESTONES.length, 8);

  // 9a. Offline Mode (`enabled: false`): zero wx calls, instant offline_bypass!
  let wxCreateCount = 0;
  const mockRuntimeIdle = {
    createRewardedVideoAd: () => {
      wxCreateCount++;
      throw new Error('Must NOT call wx.createRewardedVideoAd while enabled=false!');
    },
    createInterstitialAd: () => {
      wxCreateCount++;
      throw new Error('Must NOT call wx.createInterstitialAd while enabled=false!');
    },
    createBannerAd: () => {
      wxCreateCount++;
      throw new Error('Must NOT call wx.createBannerAd while enabled=false!');
    },
  };
  const offlineAds = new UntangleAdManager({ ...UNTANGLE_AD_CONFIG, enabled: false }, {}, () => mockRuntimeIdle);
  offlineAds.preload();
  offlineAds.showBanner();
  assert.equal(offlineAds.maybeShowInterstitialOnVictory(10, 100_000), false);
  const bypassRes = await offlineAds.requestRewarded('hint_refill');
  assert.equal(bypassRes.granted, true);
  assert.equal(bypassRes.status, 'offline_bypass');
  assert.equal(wxCreateCount, 0, 'Offline mode must make ZERO WeChat ad SDK calls!');

  // 9b. Live Traffic-Owner Mode (`enabled: true`) with realistic mock `wx` SDK!
  let audioPaused = 0;
  let audioResumed = 0;
  let bannerShown = 0;
  let bannerHidden = 0;
  let interShown = 0;
  let nextRewardMode = 'ended'; // 'ended' | 'cancelled' | 'error'

  const mockWx = {
    getWindowInfo: () => ({ windowWidth: 390, windowHeight: 844 }),
    createRewardedVideoAd: () => {
      let closeCb = null;
      let errCb = null;
      return {
        onClose: (cb) => (closeCb = cb),
        offClose: () => (closeCb = null),
        onError: (cb) => (errCb = cb),
        offError: () => (errCb = null),
        load: () => (nextRewardMode === 'error' ? Promise.reject(new Error('no_fill')) : Promise.resolve()),
        show: () => {
          if (nextRewardMode === 'error') return Promise.reject(new Error('show_fail'));
          queueMicrotask(() => closeCb?.({ isEnded: nextRewardMode === 'ended' }));
          return Promise.resolve();
        },
      };
    },
    createInterstitialAd: () => ({
      onError: () => {},
      load: () => Promise.resolve(),
      show: () => {
        interShown++;
        return Promise.resolve();
      },
    }),
    createBannerAd: () => ({
      style: { top: 0, left: 0, width: 320 },
      onResize: () => {},
      onError: () => {},
      show: () => {
        bannerShown++;
        return Promise.resolve();
      },
      hide: () => {
        bannerHidden++;
      },
      destroy: () => {},
    }),
  };

  const liveCfg = {
    ...UNTANGLE_AD_CONFIG,
    enabled: true,
    rewardedEnabled: true,
    interstitialEnabled: true,
    bannerEnabled: true,
    rewardedVideoUnitId: 'adunit-test-reward-01',
    interstitialUnitId: 'adunit-test-inter-01',
    bannerUnitId: 'adunit-test-banner-01',
    rewardedSlotUnitIds: {},
  };
  const liveAds = new UntangleAdManager(
    liveCfg,
    { onAdWillShow: () => audioPaused++, onAdDidClose: () => audioResumed++ },
    () => mockWx
  );
  liveAds.preload();

  // Full video watched -> granted + audio pause/resume!
  nextRewardMode = 'ended';
  const rOk = await liveAds.requestRewarded('victory_double_coins');
  assert.equal(rOk.granted, true);
  assert.equal(rOk.status, 'rewarded');
  assert.equal(audioPaused, 1);
  assert.equal(audioResumed, 1);

  // Video closed early (`isEnded: false`) -> MUST NOT grant!
  nextRewardMode = 'cancelled';
  const rCancel = await liveAds.requestRewarded('revive_moves');
  assert.equal(rCancel.granted, false);
  assert.equal(rCancel.status, 'cancelled');
  assert.ok(rCancel.messageZh && rCancel.messageZh.includes('完整观看'));
  assert.equal(audioPaused, 2);
  assert.equal(audioResumed, 2);

  // Network/no-fill error -> MUST recover `_busy=false` and resume audio!
  nextRewardMode = 'error';
  const rErr = await liveAds.requestRewarded('hint_refill');
  assert.equal(rErr.granted, false);
  assert.equal(rErr.status, 'error');
  assert.equal(liveAds.isBusy, false, 'Error must cleanly unlock isBusy');
  assert.equal(audioResumed, 3);

  // Anti-churn Interstitial pacing: minLevel=4, everyNLevels=3, cooldownSec=90
  assert.equal(liveAds.maybeShowInterstitialOnVictory(2, 100_000), false, 'Lv2 (< minLevel 4) must NEVER show interstitial');
  assert.equal(liveAds.maybeShowInterstitialOnVictory(4, 100_000), false, 'Clear #1 must not show');
  assert.equal(liveAds.maybeShowInterstitialOnVictory(5, 110_000), false, 'Clear #2 must not show');
  assert.equal(liveAds.maybeShowInterstitialOnVictory(6, 120_000), true, 'Clear #3 on Lv>=4 must trigger interstitial');
  assert.equal(interShown, 1);
  assert.equal(liveAds.maybeShowInterstitialOnVictory(7, 130_000), false);
  assert.equal(liveAds.maybeShowInterstitialOnVictory(8, 140_000), false);
  assert.equal(liveAds.maybeShowInterstitialOnVictory(9, 150_000), false, 'Clear #3 inside 90s cooldown must NOT trigger!');
  assert.equal(liveAds.maybeShowInterstitialOnVictory(10, 215_000), true, 'Once >= 90s elapsed, interstitial may fire');
  assert.equal(interShown, 2);

  // Banner show/hide & master kill-switch
  liveAds.showBanner();
  assert.equal(bannerShown, 1);
  liveAds.setEnabled(false);
  assert.equal(bannerHidden, 1, 'Kill-switch setEnabled(false) must immediately hide active banner!');

  // 10. Soft-Currency Economy, 6-Skin Cord Workshop, 7-Day Offline Check-In & Save Migration Tests
  const meta = new UntangleMetaStore();
  assert.equal(meta.coins, ECONOMY_CONFIG.START_COINS);
  const bd = meta.awardVictoryCoins(3, 3, true, false);
  const expectedBossCoins =
    ECONOMY_CONFIG.COIN_BASE_WIN +
    3 * ECONOMY_CONFIG.COIN_PER_STAR +
    2 * ECONOMY_CONFIG.COIN_PER_COMBO +
    ECONOMY_CONFIG.COIN_BOSS_BONUS;
  assert.equal(bd.total, expectedBossCoins, `Expected ${expectedBossCoins} boss 3-star 3x-combo coins, got ${bd.total}`);
  assert.equal(meta.coins, ECONOMY_CONFIG.START_COINS + expectedBossCoins);
  // Strict 1-time 2× double-claim guard!
  assert.equal(meta.claimVictoryDoubleCoins(), expectedBossCoins);
  assert.equal(meta.claimVictoryDoubleCoins(), 0, 'Second 2× double-claim on same victory MUST return 0!');
  assert.equal(meta.coins, ECONOMY_CONFIG.START_COINS + expectedBossCoins * 2);

  // Helper coin refill
  const prevCoins = meta.coins;
  const hBuy = meta.spendCoinsForHelper('hint');
  assert.equal(hBuy.ok, true);
  assert.equal(hBuy.granted, ECONOMY_CONFIG.HINT_REFILL_AMOUNT);
  assert.equal(meta.coins, prevCoins - ECONOMY_CONFIG.HINT_REFILL_COINS);

  // Cord Workshop purchase, equip & insufficient coin check
  meta.coins = 200;
  assert.equal(meta.buyOrEquipCordSkin('neon').status, 'insufficient_coins', '200 coins cannot buy 280-coin Neon cord');
  const braidedCost = CORD_SKINS.find((s) => s.id === 'braided').costCoins;
  const buyBraided = meta.buyOrEquipCordSkin('braided');
  assert.equal(buyBraided.status, 'bought_and_equipped');
  assert.equal(meta.cordSkin, 'braided');
  assert.equal(meta.coins, 200 - braidedCost);
  assert.equal(meta.buyOrEquipCordSkin('silicone').status, 'equipped');
  assert.equal(meta.coins, 200 - braidedCost, 'Re-equipping already owned skin must cost 0 coins');

  // 7-Day Offline Check-In progression (same-day guard + Day 6 braided + Day 7 rainbow!)
  const ckMeta = new UntangleMetaStore();
  assert.equal(ckMeta.canCheckInToday('20261210'), true);
  for (let d = 0; d < 7; d++) {
    const key = `202612${String(10 + d).padStart(2, '0')}`;
    const rw = ckMeta.claimDailyCheckIn(key);
    assert.ok(rw && rw.day === d + 1, `Day ${d + 1} check-in must succeed`);
    assert.equal(ckMeta.claimDailyCheckIn(key), null, `Duplicate same-day check-in (${key}) MUST be blocked!`);
  }
  assert.equal(ckMeta.ownedCordSkins.has('braided'), true, 'Day 6 check-in must unlock braided cord');
  assert.equal(ckMeta.ownedCordSkins.has('rainbow'), true, 'Day 7 check-in must unlock rainbow cord');
  assert.equal(ckMeta.cordSkin, 'rainbow', 'Day 7 check-in must auto-equip rainbow cord');

  // JSON Round-Trip + Legacy Save Migration (`muted: true`, `skin: 'wood'`)
  const savedJson = ckMeta.serialize();
  const restored = new UntangleMetaStore();
  restored.loadFromJson(savedJson);
  assert.equal(restored.coins, ckMeta.coins);
  assert.equal(restored.cordSkin, 'rainbow');
  assert.equal(restored.checkInCount, 7);

  const migrated = new UntangleMetaStore();
  migrated.loadFromJson(JSON.stringify({ bestLevel: 12, skin: 'wood', muted: true }));
  assert.equal(migrated.bestLevel, 12);
  assert.equal(migrated.skinPref, 'wood');
  assert.equal(migrated.sfxEnabled, false);
  assert.equal(migrated.musicEnabled, false);

  // 11. High-Conversion IAA Features 1, 3 & 4 Verification!
  // 11a. Feature 1: Board Extra Reserve Socket (Lv 1-2 clean; Lv 3+/7/9/25 unlocked, safe from DJ dial, Undo & Solver compatible!)
  assert.equal(new UntangleModel(1).extraSocketPos, null, 'Lv1 onboarding must stay pure (no extra socket)');
  assert.equal(new UntangleModel(2).extraSocketPos, null, 'Lv2 onboarding must stay pure');
  for (const checkLv of [3, 7, 9, 10, 25]) {
    const em = new UntangleModel(checkLv);
    assert.ok(em.extraSocketPos !== null, `Lv${checkLv} must place a Reserve Extra Socket`);
    for (const s of em.sockets) {
      const dist = Math.hypot(em.extraSocketPos.x - s.x, em.extraSocketPos.y - s.y);
      assert.ok(dist >= 85, `Lv${checkLv} Reserve Extra Socket too close to socket ${s.id} (${dist.toFixed(1)}px)`);
    }
    const prevCount = em.sockets.length;
    const newSockId = em.unlockExtraSocket();
    assert.equal(newSockId, prevCount);
    assert.equal(em.sockets[newSockId].isExtraSocket, true);
    assert.equal(em.canUnlockExtraSocket(), false, 'Cannot unlock extra socket twice');
    // On double_ring (Lv 7), DJ dial rotation must NOT displace the unlocked extra socket!
    if (checkLv === 7) {
      const visBefore = em.getSocketVisualPos(newSockId);
      em.rotateInnerDial(1);
      const visAfter = em.getSocketVisualPos(newSockId);
      assert.deepEqual(visAfter, visBefore, 'DJ inner dial rotation must NEVER move unlocked Reserve Extra Socket!');
    }
  }
  const extraMoveTest = new UntangleModel(9);
  const extraId = extraMoveTest.unlockExtraSocket();
  assert.equal(extraMoveTest.movePlugToSocket(3, 'A', extraId), true, 'Plug must cleanly move into unlocked Extra Socket');
  assert.equal(extraMoveTest.useUndo(), true, 'Undo must cleanly vacate unlocked Extra Socket');
  assert.equal(extraMoveTest.sockets[extraId].occupantRopeId, null);

  // 11b. Feature 3: 1-Level Skin Trial + Cumulative Ad Unlock (k/N) + Persistence!
  const skinMeta = new UntangleMetaStore();
  assert.ok(skinMeta.getSuggestedTrialSkin(9) !== null, 'Lv9 must suggest an unowned flashy skin for trial');
  skinMeta.startSkinTrial('neon');
  assert.equal(skinMeta.getEffectiveCordSkin(), 'neon');
  assert.equal(skinMeta.ownedCordSkins.has('neon'), false, 'Trial must NOT permanently grant skin');
  skinMeta.clearSkinTrial();
  assert.equal(skinMeta.getEffectiveCordSkin(), 'silicone', 'Clearing trial must cleanly restore owned skin');

  const p1 = skinMeta.recordSkinAdWatch('pearl'); // pearl requires 3 watches
  assert.equal(p1.progress, 1);
  assert.equal(p1.required, 3);
  assert.equal(p1.unlocked, false);
  assert.equal(skinMeta.getEffectiveCordSkin(), 'pearl', 'Partial ad progress must immediately grant 1-level trial!');
  const p2 = skinMeta.recordSkinAdWatch('pearl');
  assert.equal(p2.progress, 2);
  assert.equal(p2.unlocked, false);
  // Save & restore partial progress
  const skinMetaRestored = new UntangleMetaStore();
  skinMetaRestored.loadFromJson(skinMeta.serialize());
  assert.equal(skinMetaRestored.getSkinAdProgress('pearl'), 2);
  const p3 = skinMetaRestored.recordSkinAdWatch('pearl');
  assert.equal(p3.unlocked, true, '3rd video watch must permanently unlock & equip pearl!');
  assert.equal(skinMetaRestored.ownedCordSkins.has('pearl'), true);
  assert.equal(skinMetaRestored.cordSkin, 'pearl');

  // 11c. Feature 4: 2×~5× Dynamic Victory Multiplier Gauge + 2× Double Check-In!
  assert.equal(getVictoryMultiplierForPos(0.08), 2);
  assert.equal(getVictoryMultiplierForPos(0.30), 3);
  assert.equal(getVictoryMultiplierForPos(0.50), 5);
  assert.equal(getVictoryMultiplierForPos(0.70), 3);
  assert.equal(getVictoryMultiplierForPos(0.92), 2);

  const multMeta = new UntangleMetaStore();
  multMeta.coins = 100;
  const baseWin = multMeta.awardVictoryCoins(3, 1, false, false).total; // 50
  assert.equal(multMeta.claimVictoryMultiplierCoins(5), baseWin * 4, '5× gauge must award 4× extra (total 5×!)');
  assert.equal(multMeta.claimVictoryMultiplierCoins(5), 0, 'Duplicate multiplier claim must return 0');
  assert.equal(multMeta.coins, 100 + baseWin * 5);

  const dblCkMeta = new UntangleMetaStore();
  const startCkCoins = dblCkMeta.coins;
  const dblDay1 = dblCkMeta.claimDailyCheckIn('20261210', 2);
  assert.equal(dblDay1.grantedCoins, DAILY_CHECKIN_REWARDS[0].coins * 2, '2× Check-In must double coins!');
  assert.equal(dblCkMeta.coins, startCkCoins + DAILY_CHECKIN_REWARDS[0].coins * 2);
  dblCkMeta.claimDailyCheckIn('20261211', 1);
  const dblDay3 = dblCkMeta.claimDailyCheckIn('20261212', 2);
  assert.equal(dblDay3.grantedHints, DAILY_CHECKIN_REWARDS[2].bonusHints * 2, '2× Check-In must double bonus hints!');
  const expectedHintsAfterD3 =
    ECONOMY_CONFIG.START_HINTS +
    (DAILY_CHECKIN_REWARDS[0].bonusHints ?? 0) * 2 +
    (DAILY_CHECKIN_REWARDS[1].bonusHints ?? 0) +
    (DAILY_CHECKIN_REWARDS[2].bonusHints ?? 0) * 2;
  assert.equal(
    dblCkMeta.hintStock,
    expectedHintsAfterD3,
    'Check-In pass-level helper supplies must immediately persist in MetaStore.hintStock!'
  );

  // 12. Phase A/B/C Regression Guards: Extra-Move Exploit Block, WeChat WebAudio, Persistent Inventory & Scene Unlocks!
  // 12a. Extra-move exploit strictly blocked once movesUsed >= moveBudget (even during settle window!)
  const exploitModel = new UntangleModel(3);
  exploitModel.movesUsed = exploitModel.moveBudget;
  const r0Sock = exploitModel.sockets[exploitModel.ropes[0].socketA];
  assert.equal(exploitModel.beginDrag(r0Sock.x, r0Sock.y).kind, 'none', 'Must block drag past moveBudget');
  assert.equal(exploitModel.selectPlug(exploitModel.ropes[0].id, 'A'), false, 'Must block tap-select past moveBudget');
  assert.equal(exploitModel.toggleSnipMode(), false, 'Must block arming snip past moveBudget');

  const exploitDial = new UntangleModel(7);
  exploitDial.movesUsed = exploitDial.moveBudget;
  assert.equal(exploitDial.rotateInnerDial(1).kind, 'disabled', 'Must block DJ dial past moveBudget');

  // 12b. WeChat native wx.createWebAudioContext() + 'interrupted' state recovery + master compressor wiring!
  let wxAudioCreated = 0;
  let wxAudioResumed = 0;
  let wxCompressorCreated = 0;
  const fakeParam = () => ({
    value: 0,
    setValueAtTime: () => {},
    setTargetAtTime: () => {},
    cancelScheduledValues: () => {},
    linearRampToValueAtTime: () => {},
    exponentialRampToValueAtTime: () => {},
  });
  const fakeNode = () => ({
    connect: () => {},
    gain: fakeParam(),
    frequency: fakeParam(),
    Q: fakeParam(),
    threshold: fakeParam(),
    knee: fakeParam(),
    ratio: fakeParam(),
    attack: fakeParam(),
    release: fakeParam(),
    start: () => {},
    stop: () => {},
    type: 'sine',
    buffer: null,
  });
  const fakeWxCtx = {
    state: 'suspended',
    currentTime: 0,
    sampleRate: 44100,
    destination: fakeNode(),
    resume: () => {
      wxAudioResumed++;
      fakeWxCtx.state = 'running';
      return Promise.resolve();
    },
    suspend: () => {
      fakeWxCtx.state = 'suspended';
      return Promise.resolve();
    },
    createGain: () => fakeNode(),
    createOscillator: () => fakeNode(),
    createBiquadFilter: () => fakeNode(),
    createBuffer: (_c, len) => ({ sampleRate: 44100, getChannelData: () => new Float32Array(len) }),
    createBufferSource: () => fakeNode(),
    createDynamicsCompressor: () => {
      wxCompressorCreated++;
      return fakeNode();
    },
  };
  const prevWx = globalThis.wx;
  try {
    globalThis.wx = {
      createWebAudioContext: () => {
        wxAudioCreated++;
        return fakeWxCtx;
      },
    };
    const wxAudio = new UntangleAudio();
    wxAudio.unlock();
    assert.equal(wxAudioCreated, 1, 'UntangleAudio MUST use wx.createWebAudioContext() in WeChat Mini-Game!');
    assert.equal(wxCompressorCreated, 1, 'UntangleAudio MUST route through master DynamicsCompressorNode!');
    wxAudio.playPlugPick(0);
    // Simulate iOS/WeChat audio interruption (state === 'interrupted') and verify clean recovery!
    fakeWxCtx.state = 'interrupted';
    wxAudio.resumeAfterAdOrForeground();
    assert.equal(fakeWxCtx.state, 'running', 'UntangleAudio MUST recover from iOS/WeChat interrupted AudioContext state!');
    assert.ok(wxAudioResumed >= 2);
  } finally {
    if (prevWx === undefined) delete globalThis.wx;
    else globalThis.wx = prevWx;
  }

  // 12c. Persistent Helper Stock, Current Streak, Boss Supply Chest & Progressive Scene Theme Unlocks!
  assert.equal(SCENE_THEME_UNLOCKS.length, 5);
  assert.equal(Object.keys(ROPE_COLOR_CHANNEL).length, 8);
  const ecoMeta = new UntangleMetaStore();
  assert.equal(ecoMeta.isSceneThemeUnlocked('toy'), true);
  assert.equal(ecoMeta.isSceneThemeUnlocked('denim'), false, 'Lv1 player must not have T2 denim unlocked by default');
  assert.equal(ecoMeta.buyOrSelectSceneTheme('denim').status, 'insufficient_coins', '80 start coins cannot buy 180-coin denim');
  ecoMeta.coins = 250;
  assert.equal(ecoMeta.buyOrSelectSceneTheme('denim').status, 'bought_and_selected');
  assert.equal(ecoMeta.coins, 70);
  assert.equal(ecoMeta.skinPref, 'denim');
  assert.equal(ecoMeta.isSceneThemeUnlocked('denim'), true);
  ecoMeta.bestLevel = 15;
  const newlyAutoUnlocked = ecoMeta.syncTierSceneUnlocks();
  assert.deepEqual(newlyAutoUnlocked, ['wood'], 'Reaching Lv15 must auto-unlock wood tabletop theme!');
  ecoMeta.currentStreak = 4;
  const chest1 = ecoMeta.awardBossSupplyChest(1);
  assert.deepEqual(chest1, { hints: 1, snips: 0 });
  const chest2 = ecoMeta.awardBossSupplyChest(2);
  assert.deepEqual(chest2, { hints: 1, snips: 1 });
  const ecoRestored = new UntangleMetaStore();
  ecoRestored.loadFromJson(ecoMeta.serialize());
  assert.equal(ecoRestored.hintStock, ecoMeta.hintStock, 'hintStock must survive JSON save round-trip');
  assert.equal(ecoRestored.snipStock, ecoMeta.snipStock, 'snipStock must survive JSON save round-trip');
  assert.equal(ecoRestored.currentStreak, 4, 'currentStreak must survive JSON save round-trip');
  assert.equal(ecoRestored.isSceneThemeUnlocked('denim'), true, 'Purchased scene theme must survive JSON save round-trip');
  assert.equal(ecoRestored.isSceneThemeUnlocked('wood'), true, 'Tier-unlocked scene theme must survive JSON save round-trip');

  // 12d. Interstitial ad audio pause/resume hook verification when onClose is supported
  let interPaused = 0;
  let interResumed = 0;
  let interCloseCb = null;
  const mockWxInterClose = {
    createInterstitialAd: () => ({
      onError: () => {},
      onClose: (cb) => (interCloseCb = cb),
      offClose: () => (interCloseCb = null),
      load: () => Promise.resolve(),
      show: () => Promise.resolve(),
    }),
  };
  const interAds = new UntangleAdManager(
    { ...liveCfg, enabled: true, interstitialEveryNLevels: 1, interstitialCooldownSec: 0 },
    { onAdWillShow: () => interPaused++, onAdDidClose: () => interResumed++ },
    () => mockWxInterClose
  );
  assert.equal(interAds.maybeShowInterstitialOnVictory(6, 500_000), true);
  assert.equal(interPaused, 1, 'Interstitial show must invoke onAdWillShow to suspend victory audio');
  interCloseCb?.();
  assert.equal(interResumed, 1, 'Interstitial close must invoke onAdDidClose to resume audio');

  // 12e. Pass-Level-First Lifelines: Mid-Game +3 Bonus Moves (1x/level) + `add_moves` / `skip_level` Reward Slots!
  const addMvModel = new UntangleModel(3);
  const origBudget = addMvModel.moveBudget;
  assert.equal(addMvModel.canAddBonusMoves(), true);
  assert.equal(addMvModel.useAddBonusMoves(3), true);
  assert.equal(addMvModel.moveBudget, origBudget + 3, 'useAddBonusMoves(3) must add +3 moves');
  assert.equal(addMvModel.canAddBonusMoves(), false, 'Cannot use mid-game +3 moves twice on same level');
  assert.equal(addMvModel.useAddBonusMoves(3), false);
  addMvModel.loadLevel(4);
  assert.equal(addMvModel.canAddBonusMoves(), true, 'Mid-game +3 moves must reset cleanly on next level');

  const addMoveAdRes = await offlineAds.requestRewarded('add_moves');
  const skipLvAdRes = await offlineAds.requestRewarded('skip_level');
  assert.equal(addMoveAdRes.granted, true);
  assert.equal(skipLvAdRes.granted, true);

  // ============================================================================
  // 13. Differentiation Pillars: Audio DSP Coupling, Lossless Knot Codec & UGC Creator Mode!
  // ============================================================================
  // 13a. Real-Time Audio-Topology DSP Filter, Drag Pitch Bend, DJ Ducking & Clear Drop Climax
  const prevWxDsp = globalThis.wx;
  try {
    globalThis.wx = { createWebAudioContext: () => fakeWxCtx };
    const dspAudio = new UntangleAudio();
    dspAudio.unlock();
    dspAudio.setTangleRatio(1);
    assert.ok(dspAudio.currentFilterHz <= 700, `Full tangle must muffle lowpass <=700Hz, got ${dspAudio.currentFilterHz}`);
    dspAudio.setTangleRatio(0.5);
    assert.ok(
      dspAudio.currentFilterHz > 1500 && dspAudio.currentFilterHz < 6000,
      `Half tangle should sit in mid-band, got ${dspAudio.currentFilterHz}`
    );
    dspAudio.setTangleRatio(0);
    assert.equal(dspAudio.currentFilterHz, 18000, '0 tangle must restore crystal-clear 18kHz lowpass');

    dspAudio.setDragBend(1);
    assert.ok(Math.abs(dspAudio.currentBendSemitones - 2.2) < 0.01, 'Full drag bend must reach +2.2 semitones');
    dspAudio.setTangleRatio(0.85);
    // Exercise muffled bad-contact groove + static crackle & DJ dial ducking under mock WeChat AudioContext
    dspAudio.stepMusicLoop(0.2, [false, false, false, false, false, false], true, false, 'toy');
    dspAudio.stepMusicLoop(0.2, [true, true, true, false, false, false], true, true, 'djdeck');
    dspAudio.playDialClick();

    // Clear-board Drop Climax snaps filter wide open to 18kHz, resets pitch bend, and spikes all 6 EQ meters to 1.0!
    dspAudio.playDropClimax();
    assert.equal(dspAudio.currentFilterHz, 18000);
    assert.equal(dspAudio.currentBendSemitones, 0);
    assert.ok(dspAudio.eqLevels.every((lv) => lv === 1), 'playDropClimax must spike all 6 EQ bars to 1.0');
  } finally {
    if (prevWxDsp === undefined) delete globalThis.wx;
    else globalThis.wx = prevWxDsp;
  }

  // 13b. Zero-Server Custom Knot Codec 100% Lossless Round-Trip across all signature mechanics!
  const codecAuditLevels = [5, 7, 9, 10, 15];
  for (const lv of codecAuditLevels) {
    const src = new UntangleModel(lv);
    if (lv === 10) src.unlockExtraSocket();
    const code = src.encodeCurrentBoardAsKnot();
    assert.ok(/^k1-[0-9a-f]{5}-[0-9a-f_]+-[0-9a-fz]+$/i.test(code), `Lv${lv} knot code must be compact URL-safe: ${code}`);

    const dst = new UntangleModel(1);
    assert.equal(dst.loadCustomKnot(code, lv === 15 ? 'help' : 'friend'), true, `Lv${lv} knot code must decode cleanly`);
    assert.equal(dst.isCustomKnotMode, true);
    assert.equal(dst.customKnotKind, lv === 15 ? 'help' : 'friend');
    assert.equal(dst.config.shape, src.config.shape);
    assert.equal(dst.sockets.length, src.sockets.length);
    assert.equal(dst.hasRotaryDial, src.hasRotaryDial);
    assert.equal(dst.extraSocketUnlocked, src.extraSocketUnlocked);
    for (let s = 0; s < src.sockets.length; s++) {
      assert.equal(dst.sockets[s].targetColor, src.sockets[s].targetColor, `Lv${lv} socket ${s} targetColor mismatch`);
    }
    const srcActive = src.ropes.filter((r) => r.state === 'active');
    assert.equal(dst.ropes.length, srcActive.length);
    for (let i = 0; i < srcActive.length; i++) {
      const a = srcActive[i];
      const b = dst.ropes[i];
      assert.equal(b.color, a.color);
      assert.equal(b.kind, a.kind);
      assert.equal(b.socketA, a.socketA);
      assert.equal(b.socketB, a.socketB);
      assert.equal(b.socketC, a.socketC);
      assert.equal(b.pinnedA, a.pinnedA);
      assert.equal(b.pinnedB, a.pinnedB);
      assert.equal(b.pinnedC, a.pinnedC);
      assert.equal(b.requiresTargetJack, a.requiresTargetJack);
      assert.equal(b.maxStretch, a.maxStretch);
      assert.equal(b.ringGroupId, a.ringGroupId);
    }
    const solvedDecoded = dst.solveCurrentBoard(10);
    assert.ok(solvedDecoded, `Decoded Lv${lv} custom knot MUST remain solver-solvable!`);
  }

  // Malformed knot codes must fail safely without corrupting current model state
  const safeModel = new UntangleModel(3);
  const safeRopeCount = safeModel.ropes.length;
  for (const bad of ['', 'not-a-knot', 'k1-9a05a-_-001z00', 'k1-1a05a-_-000z00', 'k1-1a05a-_-001z00102z00']) {
    assert.equal(safeModel.loadCustomKnot(bad), false, `Malformed knot code "${bad}" must be rejected`);
  }
  assert.equal(safeModel.ropes.length, safeRopeCount, 'Rejected knot code must not mutate active board');

  // 13c. UGC Creator Mode ("亲手拧结出题") -> Twist without auto-clear -> A* Verify -> Export -> Friend Solves!
  const creator = new UntangleModel(1);
  creator.loadCreatorCanvas('studio_grid');
  assert.equal(creator.isCreatorMode, true);
  assert.equal(creator.crossings.length, 0, 'Creator studio_grid canvas must start cleanly at 0 crossings');
  assert.equal(creator.verifyAndExportCreatorKnot().ok, false, '0-crossing creator board must not export');

  // Weave all 4 ropes across each other cleanly using the 2 empty mid sockets [4, 5]
  // Start: R1(coral,0-6), R2(cobalt,1-7), R3(sun,2-8), R4(mint,3-9), empty: 4, 5
  assert.equal(creator.movePlugToSocket(1, 'A', 5), true); // coral: 5-6 (crosses cobalt 1-7 & sun 2-8!)
  assert.equal(creator.movePlugToSocket(4, 'A', 4), true); // mint: 4-9 (crosses cobalt 1-7 & sun 2-8!)
  assert.equal(creator.movePlugToSocket(2, 'A', 3), true); // cobalt: 3-7 (crosses sun 2-8 & mint 4-9!)
  assert.equal(creator.movePlugToSocket(3, 'A', 0), true); // sun: 0-8 (steals coral target jack 0!)
  for (let f = 0; f < 60; f++) creator.stepPhysics(1 / 60);
  assert.equal(creator.getActiveRopeCount(), 4, 'Creator mode MUST NEVER auto-clear ropes while weaving!');
  assert.equal(creator.status, 'playing');

  const exported = creator.verifyAndExportCreatorKnot();
  assert.equal(exported.ok, true, `Tangled creator knot should verify & export cleanly: ${JSON.stringify(exported)}`);
  assert.ok(exported.minMoves >= 1 && exported.crossings >= 2);

  // Friend opens the exported code and solves it to victory!
  const friendModel = new UntangleModel(1);
  assert.equal(friendModel.loadCustomKnot(exported.code, 'friend'), true);
  assert.equal(friendModel.isCustomKnotMode, true);
  assert.equal(friendModel.isCreatorMode, false);
  for (let step = 0; step < 12 && friendModel.status === 'playing'; step++) {
    const mv = friendModel.computeBestHintMove();
    assert.ok(mv, `Friend custom knot must always have a valid solver move at step ${step}`);
    if (mv.kind === 'rotate_dial') friendModel.rotateInnerDial(mv.dir);
    else assert.equal(friendModel.movePlugToSocket(mv.ropeId, mv.end, mv.toSocket), true);
    for (let f = 0; f < 90 && friendModel.status === 'playing'; f++) friendModel.stepPhysics(1 / 60);
  }
  assert.equal(friendModel.status, 'won', 'Friend MUST be able to solve player-created knot cleanly to victory!');

  // Also test double_ring Creator Canvas with live DJ Rotary Dial twist!
  creator.loadCreatorCanvas('double_ring');
  assert.equal(creator.hasRotaryDial, true);
  assert.equal(creator.crossings.length, 0, 'Creator double_ring canvas must start cleanly at 0 crossings');
  assert.equal(creator.rotateInnerDial(1).kind, 'rotated', 'Creator double_ring must allow live DJ platter twisting!');
  for (let f = 0; f < 60; f++) creator.stepPhysics(1 / 60);
  assert.equal(creator.getActiveRopeCount(), 4, 'Creator double_ring must not auto-clear after dial twist');
  assert.equal(creator.movesUsed, 0, 'Creator studio edits must never burn movesUsed toward lockout!');

  // ============================================================================
  // 14. P0/P1 Bug-Fix Regression Guards (Y-Hub, Hint Flush, Ad Retry Race, Hi-Hat DSP, Share Card)
  // ============================================================================
  // 14a. Coincident Y-Earphone Hub Blind Spot: symmetric Twin-Y (0,4,8) & (2,6,10) on hex_frame(12) MUST collide!
  const yHubModel = new UntangleModel(1);
  // Header: shape=4 (hex_frame), baseSock=c (12), flags=0, reach=5a (390) -> k1-4c05a-_-<2 Y-ropes>
  const yHubCode = 'k1-4c05a-_-004800126a00';
  assert.equal(yHubModel.loadCustomKnot(yHubCode, 'friend'), true, 'Coincident Twin-Y test knot must load');
  assert.equal(
    yHubModel.crossings.length,
    1,
    `Coincident Y-Earphone hubs (0,4,8) & (2,6,10) MUST report 1 crossing (got ${yHubModel.crossings.length})!`
  );

  // 14b. Custom Knot semantic guard: requiresTargetJack rope with no matching jack on board must be rejected
  const badJackModel = new UntangleModel(1);
  assert.equal(
    badJackModel.loadCustomKnot('k1-1805a-_-001z80', 'friend'),
    false,
    'Custom knot with requiresTargetJack=1 and zero matching jacks must be rejected!'
  );

  // 14c. useHint() during settle window after winning move must flush clears & NEVER waste a hint charge!
  const hintFlushModel = new UntangleModel(1);
  const hintsBeforeWin = hintFlushModel.helpersRemaining.hint;
  assert.equal(hintFlushModel.movePlugToSocket(3, 'B', 4), true);
  assert.equal(hintFlushModel.useHint(), null, 'useHint() during winning settle window must return null');
  assert.equal(
    hintFlushModel.helpersRemaining.hint,
    hintsBeforeWin,
    'useHint() during winning settle window must NOT deduct hint charge!'
  );

  // 14d. UntangleAdManager real-world WeChat race: uncached initial show() fires onError + rejects -> load() -> show() succeeds!
  let raceShowAttempt = 0;
  let raceCloseCb = null;
  let raceErrCb = null;
  const mockWxRace = {
    createRewardedVideoAd: () => ({
      onClose: (cb) => (raceCloseCb = cb),
      offClose: () => (raceCloseCb = null),
      onError: (cb) => (raceErrCb = cb),
      offError: () => (raceErrCb = null),
      load: () => Promise.resolve(),
      show: () => {
        raceShowAttempt++;
        if (raceShowAttempt === 1) {
          // Simulate WeChat firing onError synchronously right as uncached show() rejects
          raceErrCb?.({ errCode: 1004 });
          return Promise.reject(new Error('not_loaded_yet'));
        }
        queueMicrotask(() => raceCloseCb?.({ isEnded: true }));
        return Promise.resolve();
      },
    }),
  };
  const raceAds = new UntangleAdManager({ ...liveCfg, enabled: true }, {}, () => mockWxRace);
  const raceRes = await raceAds.requestRewarded('revive_moves');
  assert.equal(raceShowAttempt, 2, 'Uncached rewarded ad must retry load()->show() once');
  assert.equal(raceRes.granted, true, 'Rewarded retry after initial onError must still grant on full watch!');
  assert.equal(raceRes.status, 'rewarded');
  assert.equal(raceAds.isBusy, false);

  // 14e. Interstitial sets isBusy=true until onClose fires
  let busyInterCloseCb = null;
  const busyInterAds = new UntangleAdManager(
    { ...liveCfg, enabled: true, interstitialEveryNLevels: 1, interstitialCooldownSec: 0 },
    {},
    () => ({
      createInterstitialAd: () => ({
        onError: () => {},
        onClose: (cb) => (busyInterCloseCb = cb),
        offClose: () => (busyInterCloseCb = null),
        show: () => Promise.resolve(),
      }),
    })
  );
  assert.equal(busyInterAds.maybeShowInterstitialOnVictory(6, 900_000), true);
  assert.equal(busyInterAds.isBusy, true, 'Active interstitial must mark AdManager isBusy=true');
  busyInterCloseCb?.();
  assert.equal(busyInterAds.isBusy, false, 'Closing interstitial must release isBusy=false');

  // 14f. UntangleAudio DSP dirty-check, smooth setTargetAtTime & Stem 3 Hi-Hat routing through _musicBus + dispose()
  let filterSetTargetCalls = 0;
  let hiHatConnectedToMusicBus = false;
  let audioClosed = false;
  let busNodeRef = null;
  const makeDspParam = (trackTarget = false) => ({
    value: 0,
    setValueAtTime: () => {},
    setTargetAtTime: () => {
      if (trackTarget) filterSetTargetCalls++;
    },
    cancelScheduledValues: () => {},
    linearRampToValueAtTime: () => {},
    exponentialRampToValueAtTime: () => {},
  });
  const makeDspNode = (kind) => {
    const node = {
      _kind: kind,
      connect: (dest) => {
        if (kind === 'gain' && dest === busNodeRef) hiHatConnectedToMusicBus = true;
      },
      disconnect: () => {},
      gain: makeDspParam(false),
      frequency: makeDspParam(kind === 'filter'),
      Q: makeDspParam(false),
      threshold: makeDspParam(false),
      knee: makeDspParam(false),
      ratio: makeDspParam(false),
      attack: makeDspParam(false),
      release: makeDspParam(false),
      start: () => {},
      stop: () => {},
      onended: null,
      type: 'sine',
      buffer: null,
    };
    return node;
  };
  let gainIndex = 0;
  const fakeDspCtx = {
    state: 'running',
    currentTime: 0,
    sampleRate: 44100,
    destination: makeDspNode('dest'),
    resume: () => Promise.resolve(),
    suspend: () => Promise.resolve(),
    close: () => {
      audioClosed = true;
      return Promise.resolve();
    },
    createGain: () => {
      const n = makeDspNode('gain');
      gainIndex++;
      // Gain #1 = masterGain, Gain #2 = _musicBus
      if (gainIndex === 2) busNodeRef = n;
      return n;
    },
    createOscillator: () => makeDspNode('osc'),
    createBiquadFilter: () => makeDspNode('filter'),
    createBuffer: (_c, len) => ({ sampleRate: 44100, getChannelData: () => new Float32Array(len) }),
    createBufferSource: () => makeDspNode('src'),
    createDynamicsCompressor: () => makeDspNode('comp'),
  };
  const prevWx14 = globalThis.wx;
  try {
    globalThis.wx = { createWebAudioContext: () => fakeDspCtx };
    const a14 = new UntangleAudio();
    a14.unlock();
    // Advance 3 16th-note steps to trigger Stem 3 Hi-Hat on step=2
    for (let st = 0; st < 3; st++) {
      a14.stepMusicLoop(0.14, [false, false, false, true, false, false], true, false, 'toy');
    }
    assert.equal(hiHatConnectedToMusicBus, true, 'Stem 3 Hi-Hat MUST route through _musicBus/_musicFilter!');
    const beforeCalls = filterSetTargetCalls;
    a14.setTangleRatio(0.6);
    a14.setTangleRatio(0.6); // Identical value must be dirty-checked out!
    a14.setTangleRatio(0.601); // Below 0.004 delta must be dirty-checked out!
    assert.equal(filterSetTargetCalls, beforeCalls + 1, 'setTangleRatio must smooth via setTargetAtTime & skip duplicate writes!');
    a14.dispose();
    assert.equal(audioClosed, true, 'UntangleAudio.dispose() must cleanly close AudioContext');
  } finally {
    if (prevWx14 === undefined) delete globalThis.wx;
    else globalThis.wx = prevWx14;
  }

  // 14g. Real Share Cover Card Asset Exists for WeChat Share Payload
  const coverPath = path.join(ROOT, 'assets', 'portal', 'cover-untangle.jpg');
  assert.equal(fs.existsSync(coverPath), true, 'WeChat share card source assets/portal/cover-untangle.jpg must exist!');
  assert.ok(fs.statSync(coverPath).size > 10_000, 'Share card JPEG must be a valid non-empty image (>10 KB)');

  // ============================================================================
  // 15. Round-2 Polish Guards: Dust-Cap Sockets (T7+), High-Tier Dual-Rail, Snip 2★ Cap & Lookahead Audio!
  // ============================================================================
  // 15a. Lv 35 (T7·1): Dust-Cap Locked Socket debut, block-before-clear, pop-open event, Undo re-cap & 5-part codec!
  const lv35 = new UntangleModel(35);
  const capSock = lv35.sockets.find((s) => (s.unlockAfterClears ?? 0) > 0);
  assert.ok(capSock, 'Lv 35 (T7·1) MUST feature a Dust-Cap Locked Socket!');
  assert.equal(lv35.isSocketCapped(capSock.id), true, 'Dust-Cap socket must start sealed');
  assert.equal(lv35.getSocketCapRemaining(capSock.id), 1);
  // Attempting to plug into a sealed Dust-Cap socket must be rejected
  const anyMovable = lv35.ropes.find((r) => !r.pinnedA);
  assert.ok(anyMovable);
  assert.equal(
    lv35.movePlugToSocket(anyMovable.id, 'A', capSock.id),
    false,
    'Plugging into a sealed Dust-Cap socket before clearing MUST be blocked!'
  );
  // 5-part lossless codec round-trip preserving Dust-Cap socket
  const lv35Code = lv35.encodeCurrentBoardAsKnot();
  assert.equal(lv35Code.split('-').length, 5, `Dust-Cap board must encode as 5-part k1 code: ${lv35Code}`);
  const lv35Decoded = new UntangleModel(1);
  assert.equal(lv35Decoded.loadCustomKnot(lv35Code, 'friend'), true, '5-part Dust-Cap k1 code must decode cleanly');
  assert.equal(
    lv35Decoded.sockets[capSock.id].unlockAfterClears,
    capSock.unlockAfterClears,
    'Decoded Dust-Cap socket must preserve unlockAfterClears!'
  );
  // Play Lv 35 to victory via solver and confirm unlockedSockets event fires as soon as 1st rope clears!
  let sawDustCapUnlockEv = false;
  let lv35Steps = 0;
  while (lv35.status === 'playing' && lv35Steps < 18) {
    const mv = lv35.computeBestHintMove();
    assert.ok(mv, `Lv35 step ${lv35Steps + 1}: solver returned null`);
    if (mv.kind === 'rotate_dial') assert.equal(lv35.rotateInnerDial(mv.dir).kind, 'rotated');
    else assert.equal(lv35.movePlugToSocket(mv.ropeId, mv.end, mv.toSocket), true);
    lv35Steps++;
    for (let f = 0; f < 130; f++) {
      const ev = lv35.stepPhysics(1 / 60);
      if (ev.unlockedSockets.some((u) => u.socketId === capSock.id)) sawDustCapUnlockEv = true;
      if (lv35.status !== 'playing') break;
    }
  }
  assert.equal(lv35.status, 'won', 'Lv 35 Dust-Cap puzzle must solve cleanly to victory');
  assert.equal(sawDustCapUnlockEv, true, 'Clearing 1st rope on Lv 35 must fire unlockedSockets physics event!');
  assert.equal(lv35.isSocketCapped(capSock.id), false, 'Dust-Cap socket must remain unlocked after clearing');

  // High-tier dual_rail return check (Lv 40 T8·1)
  const lv40 = new UntangleModel(40);
  assert.equal(lv40.config.shape, 'dual_rail', 'T7+ rotation must bring dual_rail back into high-tier play (Lv 40)!');

  // 15b. Snip Star Cap (max 2★ when snip used) & T9+ Boss Par Calibration
  const snipStarModel = new UntangleModel(1);
  assert.equal(snipStarModel.toggleSnipMode(), true);
  const topCrossingRope = snipStarModel.ropes.reduce((best, r) => (r.crossingCount > best.crossingCount ? r : best));
  const rMid = topCrossingRope.nodes[Math.floor(topCrossingRope.nodes.length / 2)];
  assert.equal(snipStarModel.beginDrag(rMid.x, rMid.y).kind, 'snipped');
  for (let f = 0; f < 140 && snipStarModel.status === 'playing'; f++) snipStarModel.stepPhysics(1 / 60);
  assert.equal(snipStarModel.status, 'won');
  assert.equal(snipStarModel.getStarsEarned(), 2, 'Using Snip Scissors must cap max stars at 2★!');

  const lv999Boss = new UntangleModel(999);
  assert.equal(lv999Boss.config.moveSlack, 1);
  assert.equal(
    lv999Boss.parMoves,
    lv999Boss.verifiedMinMoves,
    'Tight Master Boss (moveSlack=1) must require exact verifiedMinMoves for 3★!'
  );
  assert.ok(lv999Boss.parMoves < lv999Boss.moveBudget, 'Master Boss must differentiate 3★ parMoves from 2★ moveBudget!');

  // 15c. Lookahead Audio Scheduler & playDustCapPop() verification under advancing hardware AudioContext clock
  let lookaheadStarts = [];
  const fakeAdvCtx = {
    state: 'running',
    currentTime: 0.0,
    sampleRate: 44100,
    destination: fakeNode(),
    resume: () => Promise.resolve(),
    suspend: () => Promise.resolve(),
    close: () => Promise.resolve(),
    createGain: () => fakeNode(),
    createOscillator: () => ({
      ...fakeNode(),
      start: (st) => lookaheadStarts.push(st),
    }),
    createBiquadFilter: () => fakeNode(),
    createBuffer: (_c, len) => ({ sampleRate: 44100, getChannelData: () => new Float32Array(len) }),
    createBufferSource: () => fakeNode(),
    createDynamicsCompressor: () => fakeNode(),
  };
  const prevWx15 = globalThis.wx;
  try {
    globalThis.wx = { createWebAudioContext: () => fakeAdvCtx };
    const advAudio = new UntangleAudio();
    advAudio.unlock();
    advAudio.playDustCapPop();
    const beforeLoop = lookaheadStarts.length;
    assert.ok(beforeLoop >= 3, 'playDustCapPop() must synthesize latch + chime oscillators');
    for (let f = 0; f < 25; f++) {
      fakeAdvCtx.currentTime += 1 / 60;
      advAudio.stepMusicLoop(1 / 60, [true, true, true, true, false, false], true, false, 'djdeck');
    }
    assert.ok(
      lookaheadStarts.length > beforeLoop,
      'Lookahead hardware clock scheduler must schedule synth notes smoothly!'
    );
    advAudio.dispose();
  } finally {
    if (prevWx15 === undefined) delete globalThis.wx;
    else globalThis.wx = prevWx15;
  }

  // ============================================================================
  // 16. Round-3 Final Polish Guards: Dust-Cap Tap Rattle & Zero-GC Drag Diffing!
  // ============================================================================
  // 16a. Direct tap & tap-selected tap on Dust-Cap Locked Socket rattle capShake + decay cleanly
  const capTapModel = new UntangleModel(35);
  const sealedSock = capTapModel.sockets.find((s) => (s.unlockAfterClears ?? 0) > 0);
  assert.ok(sealedSock, 'Lv 35 must have a Dust-Cap socket for tap rattle guard');
  const sealedPos = capTapModel.getSocketVisualPos(sealedSock.id);
  const directHit = capTapModel.tryTapCappedSocket(sealedPos.x, sealedPos.y);
  assert.ok(directHit, 'Direct tap on Dust-Cap socket must return rattle payload');
  assert.equal(directHit.socketId, sealedSock.id);
  assert.equal(directHit.remaining, 1);
  assert.equal(sealedSock.capShake, 1, 'Direct tap on Dust-Cap must trigger capShake = 1');
  for (let f = 0; f < 30; f++) capTapModel.stepPhysics(1 / 60);
  assert.equal(sealedSock.capShake, 0, 'capShake must cleanly decay back to 0 within 0.5s');

  const movableForCap = capTapModel.ropes.find((r) => !r.pinnedA);
  assert.ok(movableForCap);
  assert.equal(capTapModel.selectPlug(movableForCap.id, 'A'), true);
  const tapSelCap = capTapModel.tryTapEmptySocketForSelected(sealedPos.x, sealedPos.y);
  assert.equal(tapSelCap.kind, 'capped', 'Tap-selecting a plug onto a sealed Dust-Cap must return kind="capped"');
  assert.equal(tapSelCap.remaining, 1);
  assert.equal(sealedSock.capShake, 1, 'Tap-selecting onto a sealed Dust-Cap must trigger capShake = 1');

  // 16b. Double-buffered zero-GC recomputeCrossings preserves prevCrossingsList diffing during drag
  const dragDiffModel = new UntangleModel(1);
  const dragStartCrossings = dragDiffModel.crossings.length;
  assert.ok(dragStartCrossings >= 2, 'Lv 1 must start with >= 2 crossings');
  const dragRope = dragDiffModel.getRopeById(3);
  assert.ok(dragRope);
  const sFrom = dragDiffModel.getSocketPos(dragRope.socketB);
  const sTo = dragDiffModel.getSocketPos(4);
  const pickEv = dragDiffModel.beginDrag(sFrom.x, sFrom.y);
  assert.equal(pickEv.kind, 'picked');
  let totalDissolved = 0;
  let totalBrushed = 0;
  for (let step = 1; step <= 12; step++) {
    const t = step / 12;
    const upd = dragDiffModel.updateDrag(sFrom.x + (sTo.x - sFrom.x) * t, sFrom.y + (sTo.y - sFrom.y) * t);
    totalDissolved += upd.dissolvedCrossings.length;
    if (upd.brushedNewCord) totalBrushed++;
  }
  assert.ok(
    totalDissolved >= dragStartCrossings,
    `Double-buffered drag recomputeCrossings must detect dissolved crossings (got ${totalDissolved}, expected >= ${dragStartCrossings})`
  );
  const endEv = dragDiffModel.endDrag();
  assert.equal(endEv.kind, 'moved', 'Dragging Lv 1 plug to empty socket 4 must snap cleanly');
  assert.equal(endEv.crossingsAfter, 0, 'Lv 1 crossing count after moving plug 3B -> 4 must reach 0');
  // Also drag back across an occupied rope on Lv 2 to assert brushedNewCord triggers accurately
  const brushModel = new UntangleModel(2);
  const brushRope = brushModel.ropes.find((r) => !r.pinnedA);
  assert.ok(brushRope);
  const bsFrom = brushModel.getSocketPos(brushRope.socketA);
  assert.equal(brushModel.beginDrag(bsFrom.x, bsFrom.y).kind, 'picked');
  const cx = 375;
  const cy = 635;
  for (let ang = 0; ang <= 12; ang++) {
    const a = (ang / 12) * Math.PI * 2;
    const upd = brushModel.updateDrag(cx + Math.cos(a) * 230, cy + Math.sin(a) * 230);
    if (upd.brushedNewCord) totalBrushed++;
  }
  assert.ok(totalBrushed >= 1, 'Double-buffered drag recomputeCrossings must still emit brushedNewCord impulses!');

  // ============================================================================
  // 17. Round-4 Polish Guards: Undo Dust-Cap Sync, 100% Audio Disconnect & Save Clock-Skew!
  // ============================================================================
  // 17a. Undo immediately after clearing 1st rope on Lv 35 re-caps Dust-Cap & clears pending unlock events
  const undoCapModel = new UntangleModel(35);
  const undoCapSock = undoCapModel.sockets.find((s) => (s.unlockAfterClears ?? 0) > 0);
  assert.ok(undoCapSock, 'Lv 35 must have a Dust-Cap socket for Undo re-cap guard');
  let clearedFirst = false;
  for (let step = 0; step < 12 && !clearedFirst && undoCapModel.status === 'playing'; step++) {
    const mv = undoCapModel.computeBestHintMove();
    assert.ok(mv);
    if (mv.kind === 'rotate_dial') undoCapModel.rotateInnerDial(mv.dir);
    else undoCapModel.movePlugToSocket(mv.ropeId, mv.end, mv.toSocket);
    // Advance just enough to trigger the 0.14s settle check & unlock without finishing the whole level
    for (let f = 0; f < 16; f++) {
      undoCapModel.stepPhysics(1 / 60);
      if (undoCapModel.clearedCount >= 1) {
        clearedFirst = true;
        break;
      }
    }
  }
  assert.equal(clearedFirst, true, 'Solver must clear at least 1 rope on Lv 35');
  assert.equal(undoCapModel.isSocketCapped(undoCapSock.id), false, 'Dust-Cap must open on 1st clear');
  assert.equal(undoCapModel.useUndo(), true, 'Undo must succeed after 1st clear');
  assert.equal(undoCapModel.isSocketCapped(undoCapSock.id), true, 'Undo must re-seal Dust-Cap socket!');
  assert.equal(undoCapSock.capPopAnim, 0, 'Undo re-sealed Dust-Cap must reset capPopAnim to 0!');
  const postUndoEv = undoCapModel.stepPhysics(1 / 60);
  assert.equal(postUndoEv.unlockedSockets.length, 0, 'Undo must never emit stale queued unlockedSockets events!');

  // 17b. 100% WebAudio Oscillator onended disconnect verification across ALL 14 SFX + 5-Theme Musical Key Signatures!
  const createdOscs = [];
  let oscDisconnects = 0;
  let gainDisconnects = 0;
  let lastChordFreqs = [];
  const makeLeakParam = (recordFreq = false) => ({
    value: 0,
    setValueAtTime: (val) => {
      if (recordFreq) lastChordFreqs.push(val);
    },
    setTargetAtTime: () => {},
    cancelScheduledValues: () => {},
    linearRampToValueAtTime: () => {},
    exponentialRampToValueAtTime: () => {},
  });
  const makeLeakCtx = () => ({
    state: 'running',
    currentTime: 0.1,
    sampleRate: 44100,
    destination: { connect: () => {}, disconnect: () => {} },
    resume: () => Promise.resolve(),
    suspend: () => Promise.resolve(),
    close: () => Promise.resolve(),
    createGain: () => ({
      connect: () => {},
      disconnect: () => {
        gainDisconnects++;
      },
      gain: makeLeakParam(false),
    }),
    createOscillator: () => {
      const osc = {
        type: 'sine',
        frequency: makeLeakParam(true),
        connect: () => {},
        disconnect: () => {
          oscDisconnects++;
        },
        start: () => {},
        stop: () => {},
        onended: null,
      };
      createdOscs.push(osc);
      return osc;
    },
    createBiquadFilter: () => ({
      type: 'lowpass',
      frequency: makeLeakParam(false),
      Q: makeLeakParam(false),
      connect: () => {},
      disconnect: () => {},
    }),
    createBuffer: (_c, len) => ({ sampleRate: 44100, getChannelData: () => new Float32Array(len) }),
    createBufferSource: () => ({
      buffer: null,
      connect: () => {},
      disconnect: () => {},
      start: () => {},
      stop: () => {},
      onended: null,
    }),
    createDynamicsCompressor: () => ({
      threshold: makeLeakParam(false),
      knee: makeLeakParam(false),
      ratio: makeLeakParam(false),
      attack: makeLeakParam(false),
      release: makeLeakParam(false),
      connect: () => {},
      disconnect: () => {},
    }),
  });
  const prevWx17 = globalThis.wx;
  try {
    globalThis.wx = { createWebAudioContext: () => makeLeakCtx() };
    const leakAudio = new UntangleAudio();
    leakAudio.unlock();
    leakAudio.playPlugPick(2);
    leakAudio.playSocketHover(0);
    leakAudio.playSocketHover(2, true);
    leakAudio.playCrossingPop(3);
    leakAudio.playUndoWhoosh();
    leakAudio.playPlugSnap(true, 1);
    leakAudio.playPinnedClink();
    leakAudio.playJackPowered();
    leakAudio.playStretchLimit();
    leakAudio.playRingBreak();
    leakAudio.playRopeTwangClear(3, true);
    leakAudio.playSnip();
    leakAudio.playUiClick(1.1);
    leakAudio.playDialClick();
    leakAudio.playFail();
    leakAudio.playVictory(3);

    assert.ok(createdOscs.length >= 30, `Expected >=30 SFX oscillators exercised, got ${createdOscs.length}`);
    for (let i = 0; i < createdOscs.length; i++) {
      assert.equal(
        typeof createdOscs[i].onended,
        'function',
        `Oscillator #${i} MUST attach onended auto-disconnect handler to prevent iOS/WeChat audio graph leaks!`
      );
      createdOscs[i].onended();
    }
    assert.equal(oscDisconnects, createdOscs.length, 'Every single SFX oscillator must cleanly disconnect onended!');
    assert.equal(gainDisconnects, createdOscs.length, 'Every paired SFX GainNode must cleanly disconnect onended!');

    // Verify per-theme harmonic key signatures produce distinct musical pitches (djdeck > toy > wood)
    const sampleThemeBass = (themeId) => {
      const ta = new UntangleAudio();
      ta.unlock();
      lastChordFreqs = [];
      ta.stepMusicLoop(0.14, [false, true, false, false, false, false], true, false, themeId);
      ta.dispose();
      return lastChordFreqs[0];
    };
    const woodHz = sampleThemeBass('wood');
    const toyHz = sampleThemeBass('toy');
    const djHz = sampleThemeBass('djdeck');
    assert.ok(
      woodHz > 0 && toyHz > woodHz && djHz > toyHz,
      `Theme key signatures must give distinct studio pitches (wood=${woodHz}, toy=${toyHz}, djdeck=${djHz})!`
    );
    leakAudio.dispose();
  } finally {
    if (prevWx17 === undefined) delete globalThis.wx;
    else globalThis.wx = prevWx17;
  }

  // 17c. UntangleMetaStore malformed bounds guard & backwards clock-skew Check-In protection
  const skewMeta = new UntangleMetaStore();
  skewMeta.loadFromJson(
    JSON.stringify({
      bestLevel: -10,
      checkInCount: 99,
      dailyBestMoves: 0,
      totalClears: -5,
      maxCombo: 0,
      skinAdProgress: { neon: -4 },
    })
  );
  assert.equal(skewMeta.bestLevel, 1, 'Negative bestLevel must fall back cleanly to 1');
  assert.equal(skewMeta.checkInCount, 0, 'Out-of-range checkInCount must fall back cleanly to 0');
  assert.equal(skewMeta.dailyBestMoves, null, 'Zero dailyBestMoves must be rejected');
  assert.equal(skewMeta.totalClears, 0, 'Negative totalClears must be rejected');
  assert.equal(skewMeta.maxCombo, 1, 'Zero maxCombo must be rejected');
  assert.equal(skewMeta.getSkinAdProgress('neon'), 0, 'Negative skinAdProgress must be rejected');

  assert.ok(skewMeta.claimDailyCheckIn('20261215'));
  assert.equal(skewMeta.canCheckInToday('20261215'), false, 'Same-day re-claim must be blocked');
  assert.equal(skewMeta.canCheckInToday('20261214'), false, 'Backwards clock skew (past date) must be blocked!');
  assert.equal(skewMeta.claimDailyCheckIn('20261214'), null, 'Backwards clock skew claim must return null!');
  assert.equal(skewMeta.canCheckInToday('20261216'), true, 'Next calendar day must unlock check-in cleanly');

  // ============================================================================
  // 18. Round-5 Polish Guards: Ad Watchdog & Immutability, Rotary Knot Isolation & WYSIWYG Snip!
  // ============================================================================
  // 18a. AdManager config immutability, network hang watchdog & iOS safeArea.bottom banner positioning
  const immCfg = { ...liveCfg, enabled: true, bannerEnabled: true, bannerUnitId: 'adunit-banner-test' };
  let watchdogClosed = 0;
  let capturedBannerTop = -1;
  const mockWxHang = {
    getWindowInfo: () => ({ windowWidth: 390, windowHeight: 844, safeArea: { bottom: 810 } }),
    createRewardedVideoAd: () => ({
      onClose: () => {},
      offClose: () => {},
      onError: () => {},
      offError: () => {},
      load: () => new Promise(() => {}), // Simulates silently hung 4G WeChat load!
      show: () => new Promise(() => {}),
    }),
    createBannerAd: (opts) => {
      capturedBannerTop = opts.style.top;
      return {
        style: opts.style,
        show: () => Promise.resolve(),
        hide: () => {},
        destroy: () => {},
        onResize: (cb) => {
          cb({ width: 320, height: 100 });
          capturedBannerTop = opts.style.top;
        },
        onError: () => {},
      };
    },
  };
  const hangAds = new UntangleAdManager(
    immCfg,
    { onAdDidClose: () => watchdogClosed++ },
    () => mockWxHang,
    60
  );
  hangAds.showBanner();
  assert.equal(capturedBannerTop, 710, 'Banner onResize must sit above iOS safeArea.bottom (810 - 100 = 710)!');
  const hangRes = await hangAds.requestRewarded('hint_refill');
  assert.equal(hangRes.granted, false, 'Hung ad watchdog must gracefully abort');
  assert.equal(hangRes.status, 'error');
  assert.equal(hangAds.isBusy, false, 'Hung ad watchdog must clear isBusy so player is never soft-locked!');
  assert.equal(watchdogClosed, 1, 'Hung ad watchdog must call onAdDidClose to resume audio!');
  hangAds.setEnabled(false);
  assert.equal(immCfg.enabled, true, 'AdManager.setEnabled(false) must NEVER mutate the caller config object!');
  hangAds.dispose();

  // 18b. Custom knot rejects Dust-Cap on rotary inner socket / impossible clears & never corrupts active double_ring!
  const rotGuardModel = new UntangleModel(7);
  const origInnerStart = rotGuardModel.innerSocketStart;
  const origInnerCount = rotGuardModel.innerSocketCount;
  assert.equal(rotGuardModel.hasRotaryDial, true);
  assert.ok(origInnerCount >= 3);
  // 1) Reject Dust-Cap placed on inner rotary dial socket (socket 8 on 12-socket double_ring has group=1!)
  // Header: shape=3 (double_ring), baseSock=c (12), flags=1 (rotary), reach=5a -> k1-3c15a-_-<2 ropes>-81
  assert.equal(
    rotGuardModel.loadCustomKnot('k1-3c15a-_-003z00114z00-81', 'friend'),
    false,
    'Custom knot placing a Dust-Cap on a rotating inner dial socket MUST be rejected!'
  );
  // 2) Reject impossible Dust-Cap requiring clears >= ropeCount (2 ropes, clears=2)
  assert.equal(
    rotGuardModel.loadCustomKnot('k1-1805a-_-005z00116z00-22', 'friend'),
    false,
    'Custom knot with Dust-Cap clears >= ropeCount MUST be rejected!'
  );
  // 3) Reject overstretched short-cord knot on a DIFFERENT-sized double_ring (10 sockets -> inner=3 vs Lv7 inner=4)
  //    and verify active Lv 7 double_ring rotary state (innerSocketStart/innerSocketCount) was NOT mutated!
  assert.equal(
    rotGuardModel.loadCustomKnot('k1-3a100-_-004z01115z00', 'friend'),
    false,
    'Overstretched short-cord custom knot must be rejected'
  );
  assert.equal(
    rotGuardModel.innerSocketStart,
    origInnerStart,
    'Rejected custom knot MUST NOT mutate active board innerSocketStart!'
  );
  assert.equal(
    rotGuardModel.innerSocketCount,
    origInnerCount,
    'Rejected custom knot MUST NOT mutate active board innerSocketCount!'
  );

  // 18c. WYSIWYG Snip Mode: tapping directly on an overlapping 2-rope crossing snips the topmost (higher zOrder) rope!
  const snipZModel = new UntangleModel(1);
  for (let f = 0; f < 30; f++) snipZModel.stepPhysics(1 / 60);
  assert.ok(snipZModel.crossings.length >= 1);
  const firstCross = snipZModel.crossings[0];
  const rA = snipZModel.getRopeById(firstCross.ropeA);
  const rB = snipZModel.getRopeById(firstCross.ropeB);
  assert.ok(rA && rB);
  // Explicitly lift rA above rB (higher zOrder) and verify tapping the crossing snips rA!
  rA.zOrder = 999;
  rB.zOrder = 1;
  assert.equal(snipZModel.toggleSnipMode(), true);
  const snipHit = snipZModel.beginDrag(firstCross.x, firstCross.y);
  assert.equal(snipHit.kind, 'snipped');
  assert.equal(
    snipHit.ropeId,
    rA.id,
    `Snip at 2-rope crossing must snip topmost visible rope (expected id=${rA.id}, got ${snipHit.ropeId})!`
  );

  // ============================================================================
  // 19. Round-6 Polish Guards: Custom Knot Exact Optimal Moves & Week-2 Check-In Rollover!
  // ============================================================================
  // 19a. Custom Knot loadCustomKnot computes exact solver verifiedMinMoves & fair budget (never bogus fallback 10!)
  const customExactModel = new UntangleModel(1);
  assert.equal(customExactModel.loadCustomKnot(exported.code, 'friend'), true);
  assert.equal(
    customExactModel.verifiedMinMoves,
    exported.minMoves,
    `Custom knot verifiedMinMoves (${customExactModel.verifiedMinMoves}) must match creator AI minMoves (${exported.minMoves})!`
  );
  assert.equal(
    customExactModel.moveBudget,
    exported.minMoves + 4,
    'Custom knot moveBudget must equal exactMin + 4 (3 slack + 1 friend grace)'
  );

  // 19b. Check-In Week-2 Day-8 Rollover Cycle: completing Days 1..7 then claiming Day 8 wraps cleanly to Day 1!
  const week2Meta = new UntangleMetaStore();
  for (let d = 1; d <= 7; d++) {
    const dk = `2026120${d}`;
    const res = week2Meta.claimDailyCheckIn(dk, 1);
    assert.ok(res && res.day === d, `Day ${d} check-in must succeed`);
  }
  assert.equal(week2Meta.checkInCount, 7);
  assert.equal(week2Meta.canCheckInToday('20261207'), false, 'Day 7 already claimed today');
  assert.equal(week2Meta.canCheckInToday('20261208'), true, 'Day 8 must unlock Week 2 cleanly');
  assert.equal(week2Meta.getNextCheckInDayIndex(), 0, 'Day 8 next index must wrap cleanly to Day 1 (index 0)');
  const day8Res = week2Meta.claimDailyCheckIn('20261208', 1);
  assert.ok(day8Res && day8Res.day === 1, 'Day 8 check-in must grant Week-2 Day 1 reward cleanly');
  assert.equal(week2Meta.checkInCount, 1, 'Week-2 Day 1 claim must reset checkInCount to 1');

  // ============================================================================
  // 20. Round-7 Polish Guards: Creator Studio Undo & WeChat Cold-Boot DPR Integrity!
  // ============================================================================
  // 20a. Creator Studio supports 1-tap Undo for both plug drags & DJ dial twists while keeping movesUsed === 0!
  const creatorUndo = new UntangleModel(1);
  creatorUndo.loadCreatorCanvas('double_ring');
  assert.equal(creatorUndo.canUndo(), false, 'Fresh creator canvas starts with empty undo stack');
  assert.equal(creatorUndo.rotateInnerDial(1).kind, 'rotated');
  assert.equal(creatorUndo.canUndo(), true, 'Creator dial twist must push undo record');
  assert.equal(creatorUndo.movesUsed, 0);
  // Also drag an outer plug into an empty outer socket (1)
  const cRope = creatorUndo.getRopeById(1);
  assert.ok(cRope);
  const origA = cRope.socketA;
  assert.equal(creatorUndo.movePlugToSocket(1, 'A', 1), true);
  assert.equal(creatorUndo.movesUsed, 0);
  assert.equal(creatorUndo.useUndo(), true, 'First creator undo must revert plug drag');
  assert.equal(cRope.socketA, origA, 'Plug A must return cleanly to original socket after creator undo');
  assert.equal(creatorUndo.useUndo(), true, 'Second creator undo must revert DJ dial twist');
  assert.equal(creatorUndo.crossings.length, 0, 'Undoing all creator edits must restore clean 0-crossing canvas');
  assert.equal(creatorUndo.canUndo(), false);

  // 20b. WeChat packager cold-boot guard: DPR cap runs BEFORE Laya.init & dark #0B1221 backdrop avoids bright flash
  const pkgScriptSrc = fs.readFileSync(path.join(ROOT, 'scripts', 'package-wechat-untangle.mjs'), 'utf8');
  const dprIdx = pkgScriptSrc.indexOf('window.devicePixelRatio = nativeDpr;');
  const initIdx = pkgScriptSrc.indexOf('Laya.init({');
  assert.ok(dprIdx > 0 && initIdx > 0 && dprIdx < initIdx, 'WeChat game.js MUST cap devicePixelRatio BEFORE Laya.init!');
  assert.ok(
    pkgScriptSrc.includes("backgroundColor: '#0B1221'"),
    'WeChat game.js MUST boot with #0B1221 dark studio background to eliminate white cold-boot flash!'
  );

  // ============================================================================
  // 21. Achievement Coin Bounties, Tier Scene Previews & 3-Tier Win-Streak Atmosphere!
  // ============================================================================
  let totalBountyPool = 0;
  for (const a of ACHIEVEMENTS) {
    assert.ok(a.rewardCoins > 0, `Achievement ${a.id} must have positive rewardCoins`);
    totalBountyPool += a.rewardCoins;
  }
  assert.equal(totalBountyPool, 680, 'Total 8-achievement coin bounty pool must equal 680 coins');
  for (const m of TIER_MILESTONES) {
    assert.ok(THEME_PALETTES[m.sceneId], `Tier milestone ${m.tagZh} must reference a valid THEME_PALETTES sceneId`);
  }

  const bountyMeta = new UntangleMetaStore();
  const baseBountyCoins = bountyMeta.coins;
  assert.equal(bountyMeta.getUnclaimedBadgeCount(), 0);
  assert.equal(bountyMeta.claimBadgeReward('first_clear'), 0, 'Cannot claim locked badge');
  bountyMeta.unlockedBadges.add('first_clear');
  bountyMeta.unlockedBadges.add('combo_3');
  bountyMeta.unlockedBadges.add('dial_wizard');
  assert.equal(bountyMeta.getUnclaimedBadgeCount(), 3);
  const firstReward = ACHIEVEMENTS.find((a) => a.id === 'first_clear').rewardCoins;
  assert.equal(bountyMeta.claimBadgeReward('first_clear'), firstReward);
  assert.equal(bountyMeta.claimBadgeReward('first_clear'), 0, 'Duplicate badge bounty claim MUST return 0');
  assert.equal(bountyMeta.getUnclaimedBadgeCount(), 2);

  const bountyRestored = new UntangleMetaStore();
  bountyRestored.loadFromJson(bountyMeta.serialize());
  assert.equal(bountyRestored.claimedBadges.has('first_clear'), true);
  assert.equal(bountyRestored.getUnclaimedBadgeCount(), 2);
  const claimAllRes = bountyRestored.claimAllBadgeRewards();
  assert.equal(claimAllRes.count, 2);
  const expectedRest =
    ACHIEVEMENTS.find((a) => a.id === 'combo_3').rewardCoins +
    ACHIEVEMENTS.find((a) => a.id === 'dial_wizard').rewardCoins;
  assert.equal(claimAllRes.totalCoins, expectedRest);
  assert.equal(bountyRestored.getUnclaimedBadgeCount(), 0);
  assert.equal(bountyRestored.coins, baseBountyCoins + firstReward + expectedRest);

  assert.equal(getStreakFlameTier(0), 0);
  assert.equal(getStreakFlameTier(1), 0);
  assert.equal(getStreakFlameTier(2), 1);
  assert.equal(getStreakFlameTier(3), 1);
  assert.equal(getStreakFlameTier(4), 2);
  assert.equal(getStreakFlameTier(6), 2);
  assert.equal(getStreakFlameTier(7), 3);
  assert.equal(getStreakBpm(0), STREAK_ATMOSPHERE.BPM_BASE);
  assert.equal(getStreakBpm(4), STREAK_ATMOSPHERE.BPM_TIER2);
  assert.equal(getStreakBpm(7), STREAK_ATMOSPHERE.BPM_TIER3);

  // Verify 6-material ASMR SFX + Streak/Tension audio methods cleanly auto-disconnect all oscillators!
  const prevWx21 = globalThis.wx;
  const matOscs = [];
  let matDisc = 0;
  try {
    const mkParam = () => ({
      value: 0,
      setValueAtTime: () => {},
      setTargetAtTime: () => {},
      cancelScheduledValues: () => {},
      linearRampToValueAtTime: () => {},
      exponentialRampToValueAtTime: () => {},
    });
    const mkCtx = () => ({
      state: 'running',
      currentTime: 0.2,
      sampleRate: 44100,
      destination: { connect: () => {}, disconnect: () => {} },
      resume: () => Promise.resolve(),
      suspend: () => Promise.resolve(),
      close: () => Promise.resolve(),
      createGain: () => ({ connect: () => {}, disconnect: () => {}, gain: mkParam() }),
      createOscillator: () => {
        const o = {
          type: 'sine',
          frequency: mkParam(),
          connect: () => {},
          disconnect: () => { matDisc++; },
          start: () => {},
          stop: () => {},
          onended: null,
        };
        matOscs.push(o);
        return o;
      },
      createBiquadFilter: () => ({ type: 'bandpass', frequency: mkParam(), Q: mkParam(), connect: () => {}, disconnect: () => {} }),
      createBuffer: (_c, len) => ({ sampleRate: 44100, getChannelData: () => new Float32Array(len) }),
      createBufferSource: () => ({ buffer: null, connect: () => {}, disconnect: () => {}, start: () => {}, stop: () => {}, onended: null }),
      createDynamicsCompressor: () => ({
        threshold: mkParam(), knee: mkParam(), ratio: mkParam(), attack: mkParam(), release: mkParam(),
        connect: () => {}, disconnect: () => {},
      }),
    });
    globalThis.wx = { createWebAudioContext: () => mkCtx() };
    const matAudio = new UntangleAudio();
    matAudio.unlock();
    for (const sk of CORD_SKINS) {
      matAudio.playPlugPick(1, sk.id);
      matAudio.playCordBrush(sk.id);
      matAudio.playPlugSnap(true, 1, sk.id);
      matAudio.playRopeTwangClear(3, false, sk.id, 7);
    }
    matAudio.playTensionHeartbeat();
    matAudio.playStreakIgnite(1);
    matAudio.playStreakIgnite(2);
    matAudio.playStreakIgnite(3);
    matAudio.playMultiplierTick(5);
    assert.ok(matOscs.length >= 40, 'Material + streak SFX must synthesize oscillator voices');
    for (const o of matOscs) {
      assert.equal(typeof o.onended, 'function', 'Every material/streak oscillator MUST register onended disconnect!');
      o.onended();
    }
    assert.equal(matDisc, matOscs.length, '100% of material/streak oscillators must cleanly disconnect!');
    matAudio.dispose();
  } finally {
    if (prevWx21 === undefined) delete globalThis.wx;
    else globalThis.wx = prevWx21;
  }

  console.log(`[test-untangle-cord] 65-Level Infinite Staircase Audit (max load ${maxLoadMs.toFixed(1)}ms):`);
  for (const line of sampleReport) console.log('  ' + line);
  console.log(
    '[test-untangle-cord] PASS ALL: 65+ Levels, Lv9 Twin-Y Boss, 10 Daily Knots, Audio DSP, Lossless Knot Codec, UGC Creator Mode & Meta Economy!'
  );
} finally {
  for (const f of [tmpBundle, tmpCfgBundle, tmpAdBundle, tmpMetaBundle, tmpAudioBundle]) {
    if (fs.existsSync(f)) fs.unlinkSync(f);
  }
}
