#!/usr/bin/env node
/**
 * Comprehensive headless physics, solver & puzzle test suite for 《解开耳机线》 v2.0 (Audio Patchbay Edition).
 * Verifies:
 * 1. Exact interior segment intersection geometry (no false endpoint crossings)
 * 2. Lv 1 instant 1-move triple-rope domino cascade win (3 stars!)
 * 3. Lv 3 ⚡ Colored Target Audio Jacks (gray buffer does NOT clear prematurely; solver beats Lv 3 in >= 3 moves!)
 * 4. Lv 5 🎧 True 3-End Y-Splitter Earphone (3 sockets, Verlet Y-hub stability, bolted pin rejection, full solver win!)
 * 5. Lv 8 🔌 Coiled Short Cable (physical max-reach overstretch clamp + refusal of out-of-reach sockets + solver win!)
 * 6. Lv 11 💍 Coupled Brass Ring (twin-rope sync burst + Snip releases surviving partner cleanly + solver win!)
 * 7. Lv 1..16 full progression: all 5 board shapes, solver-verified solvability & anti-cheese depth, Verlet bounds,
 *    Free Undo (restoring cleared ropes/Y-cables/rings), Smart Hint, Snip & +5 Moves Revive.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, loadEsbuild, makeTempMjsPath } from './env.mjs';

const esbuild = loadEsbuild();
const tmpBundle = makeTempMjsPath('untangle_patchbay_v25');
const tmpCfgBundle = makeTempMjsPath('untangle_cfg_v25');

await esbuild.build({
  entryPoints: [path.join(ROOT, 'projects/wc-untangle-cord/src/game/UntangleModel.ts')],
  outfile: tmpBundle,
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2020',
});
await esbuild.build({
  entryPoints: [path.join(ROOT, 'projects/wc-untangle-cord/src/game/UntangleConfig.ts')],
  outfile: tmpCfgBundle,
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2020',
});

const { UntangleModel, segmentIntersectStrict, segmentsCollide } = await import(pathToFileURL(tmpBundle).href);
const { THEME_PALETTES, resolveEffectiveSkin, buildDailyKnotConfig } = await import(pathToFileURL(tmpCfgBundle).href);

function playWithSolverToWin(model, maxSteps = 14) {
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
    // Advance physics cleanly past settle & cascade animations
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
  // Regression test: horizontal chord passing right over another rope's plug MUST count as collision!
  const plugOverlap = segmentsCollide({ x: 116, y: 952 }, { x: 375, y: 952 }, { x: 634, y: 322 }, { x: 246, y: 952 });
  assert.ok(plugOverlap !== null, 'Horizontal cord passing straight across another rope plug MUST collide');
  assert.equal(
    segmentsCollide({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 100 }),
    null,
    'Shared endpoint must still NOT falsely collide'
  );

  // 2. Lv 1: 1-move triple-rope domino cascade + live hoverClearCount=3 preview + micro-hitstop!
  const lv1 = new UntangleModel(1);
  assert.equal(lv1.ropes.length, 3, 'Lv1 must have 3 ropes');
  assert.equal(lv1.crossings.length, 2, 'Lv1 must start with 2 clean crossings');
  assert.ok(lv1.activeHint, 'Lv1 must open with gentle drag hint');

  // Verify live hover preview reports exact 3-rope cascade BEFORE release!
  const s7 = lv1.sockets[7];
  const s4 = lv1.sockets[4];
  assert.equal(lv1.beginDrag(s7.x, s7.y).kind, 'picked');
  const hUpd = lv1.updateDrag(s4.x, s4.y);
  assert.equal(hUpd.hoverSocket, 4, 'Lv1 hover must magnetically snap onto empty socket 4');
  assert.equal(hUpd.hoverClearCount, 3, 'Lv1 hover over socket 4 must live-preview 3-rope cascade!');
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
  const electrifiedAfterWin = lv1.fillActiveStemMask(stemMask1);
  assert.equal(electrifiedAfterWin, 3, 'All 3 cleared Lv1 ropes must electrify 3 live music stems!');

  // 3. Lv 3: ⚡ Colored Target Audio Jacks (crystal-clear 2-move Aha! debut + Lv4 4-move Huarongdao!)
  const lv3 = new UntangleModel(3);
  assert.equal(lv3.config.shape, 'studio_grid', 'Lv3 must debut studio_grid');
  assert.equal(lv3.getUnsatisfiedJackCount(), 2, 'Lv3 must start with 2 unsatisfied colored Audio Jacks');
  assert.ok(lv3.verifiedMinMoves >= 2, `Lv3 must require >= 2 moves (got ${lv3.verifiedMinMoves})`);
  // Move 1: Drag Coral into open Coral⚡ Jack (0) -> Coral + Mint clear, leaving Cobalt at 0 crossings waiting for Cobalt⚡ Jack (2)!
  assert.equal(lv3.movePlugToSocket(1, 'A', 0), true, 'Lv3 move 1: Coral -> Coral⚡ Jack must succeed');
  for (let f = 0; f < 100; f++) lv3.stepPhysics(1 / 60);
  assert.equal(lv3.getActiveRopeCount(), 1, 'After Lv3 move 1, Cobalt must remain active waiting for its Blue⚡ Jack!');
  assert.equal(lv3.crossings.length, 0, 'Cobalt must have 0 crossings while waiting for Blue⚡ Jack');
  assert.equal(lv3.getUnsatisfiedJackCount(), 1, 'Cobalt must still need Blue⚡ Jack');
  const lv3Steps = 1 + playWithSolverToWin(lv3).steps;
  assert.equal(lv3.status, 'won', 'Lv3 must be cleanly won once Cobalt plugs into Blue⚡ Jack');
  assert.ok(lv3Steps >= 2, `Lv3 actual solve steps must be >= 2 (got ${lv3Steps})`);

  // 3b. Lv 4: ⚡ Hand-Crafted Huarongdao Swap (both colored jacks start blocked -> exact 3 moves!)
  const lv4 = new UntangleModel(4);
  assert.equal(lv4.verifiedMinMoves, 3, `Lv4 Huarongdao swap must be exact 3 moves (got ${lv4.verifiedMinMoves})`);
  assert.equal(lv4.moveBudget, 6, 'Lv4 balanced budget must be 6 moves');
  const lv4Steps = playWithSolverToWin(lv4).steps;
  assert.equal(lv4.status, 'won', 'Lv4 Huarongdao swap must cleanly win');
  assert.equal(lv4Steps, 3, 'Lv4 solver must finish in exact 3 moves');

  // 4. Lv 5 (T1·1): 🎧 True 3-End Y-Splitter Earphone + Bolted Metal Anchor
  const lv5 = new UntangleModel(5);
  assert.equal(lv5.config.tier, 1, 'Lv5 must start Big Tier T1');
  assert.equal(lv5.config.subStep, 1, 'Lv5 must be T1 subStep 1');
  assert.equal(lv5.config.shape, 'double_ring', 'Lv5 must debut double_ring');
  const yRope = lv5.ropes.find((r) => r.kind === 'y_earphone');
  assert.ok(yRope && yRope.socketC !== null, 'Lv5 must contain a 3-end Y-Earphone');
  assert.ok(yRope.branchB.length > 0 && yRope.branchC.length > 0, 'Y-Earphone must have 3 Verlet chains');
  assert.ok(Number.isFinite(yRope.hub.x) && Number.isFinite(yRope.hub.y), 'Y-Earphone hub must be finite');
  const pinRope = lv5.ropes.find((r) => r.pinnedA || r.pinnedB || r.pinnedC);
  assert.ok(pinRope, 'Lv5 must include a bolted metal anchor');
  const pinSock = pinRope.pinnedA ? pinRope.socketA : pinRope.pinnedB ? pinRope.socketB : pinRope.socketC;
  const pinPos = lv5.sockets[pinSock];
  assert.equal(lv5.beginDrag(pinPos.x, pinPos.y).kind, 'pinned', 'Bolted metal anchor must reject drag');
  const shook = pinRope.pinShakeA > 0 || pinRope.pinShakeB > 0 || pinRope.pinShakeC > 0;
  assert.equal(shook, true, 'Tapping bolted metal anchor must trigger metallic pinShake rattle');
  const lv5Steps = playWithSolverToWin(lv5).steps;
  assert.equal(lv5.status, 'won', 'Lv5 Y-Earphone puzzle must be cleanly won via solver moves');
  assert.ok(lv5Steps >= 3, `Lv5 actual solve steps must be >= 3 (got ${lv5Steps})`);

  // 4b. Lv 7 (T1·3): 🔄 DJ Turntable Rotary Inner Dial Debut + Free Undo Reversal + Solver Twist Win!
  const lv7 = new UntangleModel(7);
  assert.equal(lv7.hasRotaryDial, true, 'Lv7 must activate Center DJ Rotary Inner Dial');
  assert.equal(lv7.innerSocketCount, 3, 'Lv7 double_ring must have 3 inner sockets');
  const preSockets = lv7.ropes.map((r) => [r.socketA, r.socketB]);
  const rotRes = lv7.rotateInnerDial(1);
  assert.equal(rotRes.kind, 'rotated', 'Tapping DJ Rotary Dial on Lv7 must rotate inner platter');
  assert.equal(rotRes.movedEnds, 3, 'All 3 inner-ring plugs on Lv7 must rotate clockwise simultaneously');
  for (let f = 0; f < 65; f++) lv7.stepPhysics(1 / 60);
  assert.equal(lv7.getActiveRopeCount(), 2, 'Rotating Lv7 DJ knob must immediately trigger a ×2 double cascade pop!');
  // Verify Free Undo cleanly reverses the dial twist AND restores Coral to its exact pre-twist socket!
  assert.equal(lv7.useUndo(), true, 'Free Undo after DJ dial twist must succeed');
  for (let f = 0; f < 25; f++) lv7.stepPhysics(1 / 60);
  assert.equal(lv7.getActiveRopeCount(), 4, 'Undo must restore Coral cleared by dial twist');
  assert.deepEqual(
    lv7.ropes.map((r) => [r.socketA, r.socketB]),
    preSockets,
    'Undo after DJ dial twist must restore exact pre-twist socket indices!'
  );
  const lv7Res = playWithSolverToWin(lv7);
  assert.equal(lv7.status, 'won', 'Lv7 DJ Rotary Dial debut must cleanly win via solver');
  assert.ok(lv7Res.dialTwists >= 1, 'Lv7 optimal solver path MUST use the Center DJ Rotary Dial!');
  assert.equal(lv7Res.steps, 3, `Lv7 DJ Rotary Dial debut must solve in exact 3 moves (got ${lv7Res.steps})`);

  // 5. Lv 10 (T2·1): 🔌 Coiled Short Cable physical max-reach clamping!
  const lv10 = new UntangleModel(10);
  assert.equal(lv10.config.tier, 2, 'Lv10 must start Big Tier T2');
  assert.equal(lv10.config.subStep, 1, 'Lv10 must be T2 subStep 1');
  const shortRope = lv10.ropes.find((r) => r.maxStretch !== null);
  assert.ok(shortRope, 'Lv10 must include Coiled Short Cable with maxStretch');
  const sA = lv10.sockets[shortRope.socketA];
  const sB = lv10.sockets[shortRope.socketB];
  const pickShort = lv10.beginDrag(sA.x, sA.y);
  assert.equal(pickShort.kind, 'picked', 'Picking short cord plug must succeed');
  const farX = sB.x < 375 ? 695 : 55;
  const farY = sB.y < 637 ? 1060 : 215;
  const upd = lv10.updateDrag(farX, farY);
  assert.equal(lv10.drag.overstretched, true, 'Pulling short cord far past maxStretch must set overstretched=true');
  assert.equal(upd.newlyOverstretched, true, 'First overstretch must trigger newlyOverstretched event');
  const clampedDist = Math.hypot(lv10.drag.x - sB.x, lv10.drag.y - sB.y);
  assert.ok(
    clampedDist <= shortRope.maxStretch + 30,
    `Overstretched drag must clamp tightly near maxStretch (got ${clampedDist.toFixed(1)} vs max ${shortRope.maxStretch})`
  );
  const rel = lv10.endDrag();
  assert.equal(rel.kind, 'returned', 'Releasing overstretched plug out of reach must return without spending move');
  assert.equal(rel.overstretched, true, 'Returned result must report overstretched=true');
  assert.equal(lv10.movesUsed, 0, 'Overstretched snap-back must spend 0 moves');

  const lv10Steps = playWithSolverToWin(lv10).steps;
  assert.equal(lv10.status, 'won', 'Lv10 Coiled Short Cable level must be cleanly won via solver moves');
  assert.equal(lv10Steps, 3, 'Lv10 inchworm debut must solve in exact 3 moves');

  // 6. Lv 15 (T3·1): 💍 Hand-Crafted Coupled Brass Ring (twin-rope hold + synchronized ×2 burst!)
  const lv15 = new UntangleModel(15);
  assert.equal(lv15.config.tier, 3, 'Lv15 must start Big Tier T3');
  assert.equal(lv15.config.subStep, 1, 'Lv15 must be T3 subStep 1');
  const rings15 = lv15.getActiveRings();
  assert.equal(rings15.length, 1, 'Lv15 must start with 1 active Coupled Brass Ring');
  const ringRopes = lv15.ropes.filter((r) => r.ringGroupId === 1);
  assert.equal(ringRopes.length, 2, 'Coupled Brass Ring must clasp exactly 2 ropes');
  assert.equal(lv15.movePlugToSocket(3, 'B', 2), true, 'Lv15 Move 1: Sun -> socket 2');
  for (let f = 0; f < 100; f++) lv15.stepPhysics(1 / 60);
  assert.equal(lv15.getActiveRopeCount(), 2, 'Sun must clear leaving the 2 ringed ropes');
  assert.equal(lv15.movePlugToSocket(1, 'A', 5), true, 'Lv15 Move 2: Coral -> Red⚡ socket 5');
  for (let f = 0; f < 100; f++) lv15.stepPhysics(1 / 60);
  assert.equal(lv15.getActiveRopeCount(), 2, 'Coral MUST wait in Brass Ring until Cobalt is also ready!');
  assert.equal(lv15.getRopeById(1).waitingOnRingPartner, true, 'Coral must flag waitingOnRingPartner=true');
  assert.equal(lv15.movePlugToSocket(2, 'A', 1), true, 'Lv15 Move 3: Cobalt -> Blue⚡ socket 1 triggers twin burst!');
  for (let f = 0; f < 120; f++) lv15.stepPhysics(1 / 60);
  assert.equal(lv15.status, 'won', 'Lv15 must win on synchronized twin Brass Ring burst');

  // Test Snip on one ringed rope cleanly releases partner's ringGroupId
  const lv15Snip = new UntangleModel(15);
  const targetRingRope = lv15Snip.ropes.find((r) => r.ringGroupId === 1);
  const partnerRope = lv15Snip.ropes.find((r) => r.ringGroupId === 1 && r.id !== targetRingRope.id);
  assert.equal(lv15Snip.toggleSnipMode(), true);
  const midPt = targetRingRope.nodes[Math.floor(targetRingRope.nodes.length / 2)];
  assert.equal(lv15Snip.beginDrag(midPt.x, midPt.y).kind, 'snipped', 'Snip must cut ringed rope');
  assert.equal(partnerRope.ringGroupId, null, 'Snipping one ringed rope must release its surviving partner');

  // 7. Infinite Staircase Audit (Lv 1..40 + Lv 50, 100, 999): 5-level Big Tiers, Dual Rings & 100% Solver Win!
  const testLevels = [...Array.from({ length: 40 }, (_, i) => i + 1), 50, 100, 999];
  const seenShapes = new Set();
  const report = [];
  for (const lv of testLevels) {
    const t0 = performance.now();
    const m = new UntangleModel(lv);
    const loadMs = performance.now() - t0;
    seenShapes.add(m.config.shape);

    const expTier = lv < 5 ? 0 : Math.floor((lv - 5) / 5) + 1;
    const expSub = lv < 5 ? lv : ((lv - 5) % 5) + 1;
    assert.equal(m.config.tier, expTier, `Lv${lv} tier mismatch`);
    assert.equal(m.config.subStep, expSub, `Lv${lv} subStep mismatch`);
    assert.equal(m.config.isBoss, lv >= 5 && expSub === 5, `Lv${lv} isBoss must be tier climax (subStep 5)`);
    assert.ok(m.sockets.some((s) => s.occupantRopeId === null), `Lv${lv} must have >= 1 empty socket`);
    assert.ok(m.getActiveRopeCount() === m.totalRopes, `Lv${lv} must open with 0 prematurely cleared ropes`);
    assert.ok(loadMs < 240, `Lv${lv} generation took too long: ${loadMs.toFixed(1)}ms`);

    for (let f = 0; f < 25; f++) m.stepPhysics(1 / 60);
    for (const r of m.ropes) {
      const chains = r.kind === 'y_earphone' ? [r.nodes, r.branchB, r.branchC] : [r.nodes];
      for (const ch of chains) {
        for (const nd of ch) {
          assert.ok(Number.isFinite(nd.x) && Number.isFinite(nd.y), `Lv${lv} Verlet NaN`);
          assert.ok(nd.x > 10 && nd.x < 740 && nd.y > 150 && nd.y < 1180, `Lv${lv} Verlet escaped bounds`);
        }
      }
    }

    const yCount = m.ropes.filter((r) => r.kind === 'y_earphone').length;
    const jCount = m.ropes.filter((r) => r.requiresTargetJack).length;
    const cCount = m.ropes.filter((r) => r.maxStretch !== null).length;
    const rCount = m.getActiveRings().length;
    if (lv >= 32) assert.equal(rCount, 2, `Lv${lv} (T6+ Master) must activate Dual Coupled Rings (Gold + Platinum)!`);
    const initMin = m.verifiedMinMoves;
    const budget = m.moveBudget;

    const wonRes = playWithSolverToWin(m, 18);
    const wonSteps = wonRes.steps;
    assert.equal(
      m.status,
      'won',
      `Lv${lv} (${m.config.shape}) failed to reach victory via solver! status=${m.status}, rem=${m.getActiveRopeCount()}, steps=${wonSteps}, budget=${budget}`
    );
    const tierTag = `T${m.config.tier}·${m.config.subStep}${m.config.isBoss ? '🏆' : '  '}`;
    const dialTag = m.hasRotaryDial ? `,🔄=${wonRes.dialTwists}` : '';
    report.push(
      `Lv${String(lv).padStart(3, ' ')} ${tierTag} [${m.config.shape.padEnd(11, ' ')}] ropes=${m.totalRopes}(Y=${yCount},⚡=${jCount},🔌=${cCount},💍=${rCount}${dialTag}) min=${initMin} par=${m.parMoves} solved=${wonSteps}/${budget} (${loadMs.toFixed(1)}ms)`
    );
  }
  assert.equal(seenShapes.size, 5, `Expected all 5 board shapes, got: ${[...seenShapes].join(',')}`);

  // 7b. Verify Silent DDA grace move cap (+1 on 2nd fail, hard capped at +2!)
  const baseLv10 = new UntangleModel(10);
  const dda1 = new UntangleModel(10);
  dda1.loadLevel(10, undefined, 1);
  assert.equal(dda1.moveBudget, baseLv10.moveBudget + 1, 'DDA +1 grace move must add exactly 1 move');
  const ddaCap = new UntangleModel(10);
  ddaCap.loadLevel(10, undefined, 99);
  assert.equal(ddaCap.moveBudget, baseLv10.moveBudget + 2, 'DDA grace bonus must be strictly capped at +2 moves');

  // 8. Free Undo (restoring cleared ropes cleanly) + Revive (+5 bonus moves)
  const undoTest = new UntangleModel(1);
  undoTest.movePlugToSocket(3, 'B', 4);
  for (let f = 0; f < 14; f++) undoTest.stepPhysics(1 / 60);
  assert.equal(undoTest.canUndo(), true);
  assert.equal(undoTest.useUndo(), true);
  assert.equal(undoTest.getActiveRopeCount(), 3, 'Undo must restore all 3 cleared ropes');
  assert.equal(undoTest.movesUsed, 0);

  const revTest = new UntangleModel(3);
  revTest.movesUsed = revTest.moveBudget;
  revTest.stepPhysics(1 / 60);
  assert.equal(revTest.status, 'failed');
  assert.equal(revTest.useRevive(), true);
  assert.equal(revTest.status, 'playing');
  assert.equal(revTest.getRemainingMoves(), 5);

  // 8b. Verify 5 Real-Life Procedural Scene Themes & Auto Big-Tier Evolution!
  assert.deepEqual(Object.keys(THEME_PALETTES).sort(), ['denim', 'djdeck', 'powerstrip', 'toy', 'wood']);
  assert.equal(resolveEffectiveSkin('auto', 1, false), 'toy');
  assert.equal(resolveEffectiveSkin('auto', 2, false), 'denim');
  assert.equal(resolveEffectiveSkin('auto', 3, false), 'wood');
  assert.equal(resolveEffectiveSkin('auto', 4, false), 'powerstrip');
  assert.equal(resolveEffectiveSkin('auto', 5, false), 'djdeck');
  assert.equal(resolveEffectiveSkin('auto', 1, true), 'djdeck');
  assert.equal(resolveEffectiveSkin('denim', 5, true), 'denim');

  // 8c. Verify 100% Offline Deterministic Daily Master Knot across multiple dates (both rotary & grid)!
  const dailyDates = ['20261210', '20261211', '20261212', '20261213'];
  const dailyReport = [];
  for (const dKey of dailyDates) {
    const d1 = new UntangleModel(1);
    d1.loadDailyKnot(dKey);
    const d2 = new UntangleModel(1);
    d2.loadDailyKnot(dKey);
    assert.equal(d1.isDailyMode, true);
    assert.equal(d1.dailyDateKey, dKey);
    assert.deepEqual(
      d1.ropes.map((r) => [r.color, r.socketA, r.socketB, r.socketC]),
      d2.ropes.map((r) => [r.color, r.socketA, r.socketB, r.socketC]),
      `Daily Knot ${dKey} must be 100% deterministic offline!`
    );
    const cfg = buildDailyKnotConfig(dKey);
    const dSolved = playWithSolverToWin(d1, 18);
    assert.equal(d1.status, 'won', `Daily Knot ${dKey} (${cfg.shape}) must be 100% solvable!`);
    dailyReport.push(`Daily ${dKey} [${cfg.shape}, dial=${d1.hasRotaryDial}] solved=${dSolved.steps}/${d1.moveBudget}`);
  }

  console.log('[test-untangle-cord] Infinite Staircase Audit (Lv 1..40, 50, 100, 999):');
  for (const line of report) console.log('  ' + line);
  console.log('[test-untangle-cord] Offline Daily Master Knots:');
  for (const line of dailyReport) console.log('  ' + line);
  console.log(
    '[test-untangle-cord] PASS ALL: DJ Rotary Dial, Live Multi-Track Stems, 5 Scene Themes, Offline Daily Knot & Infinite Staircase!'
  );
} finally {
  if (fs.existsSync(tmpBundle)) fs.unlinkSync(tmpBundle);
  if (fs.existsSync(tmpCfgBundle)) fs.unlinkSync(tmpCfgBundle);
}
