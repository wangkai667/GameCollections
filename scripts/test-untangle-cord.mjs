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
  getVictoryMultiplierForPos,
} = await import(pathToFileURL(tmpCfgBundle).href);
const { UntangleAdManager } = await import(pathToFileURL(tmpAdBundle).href);
const { UntangleMetaStore } = await import(pathToFileURL(tmpMetaBundle).href);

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
  let sawRingShatterCoords = false;
  for (let f = 0; f < 120; f++) {
    const ev = lv15.stepPhysics(1 / 60);
    for (const sn of ev.snappedRopes) {
      if (sn.ringBroken && Number.isFinite(sn.ringX) && Number.isFinite(sn.ringY)) sawRingShatterCoords = true;
    }
  }
  assert.equal(sawRingShatterCoords, true);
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

  console.log(`[test-untangle-cord] 65-Level Infinite Staircase Audit (max load ${maxLoadMs.toFixed(1)}ms):`);
  for (const line of sampleReport) console.log('  ' + line);
  console.log(
    '[test-untangle-cord] PASS ALL: 65+ Levels, Lv9 Twin-Y Boss, 10 Daily Knots, WeChat IAA Ad Engine & Meta Economy!'
  );
} finally {
  for (const f of [tmpBundle, tmpCfgBundle, tmpAdBundle, tmpMetaBundle]) {
    if (fs.existsSync(f)) fs.unlinkSync(f);
  }
}
