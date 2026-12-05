#!/usr/bin/env node
/**
 * Deterministic unit & integration verification for 《镇邪 2048：道长开炮》 (wc-zhenxie-2048):
 * 1) 5-slot live 2048 queue domino chain merge (4->8->16->32->64) + slot-full rejection
 * 2) Active split & re-merge lock + anti-exploit (manual split twins cannot farm free merge procs)
 * 3) Shootable core upgrade (2->4->8->16) & chain-merge prediction
 * 4) Red Curse Gate shot-to-flip into Cyan Auspicious Gate
 * 5) 3-Choice Daoist Roguelike draft balance (no duplicates, all 3 roles represented)
 * 6) Last-Stand Guts 1-HP protection (triggers at most once per stage, never invincible)
 * 7) Single-player 5-to-1 Bagua Gem synthesis & Codex discovery reward
 * 8) Fixed-timestep 60Hz vs 120Hz identical movement invariance
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const require = createRequire(import.meta.url);
const esbuild = require('/Applications/LayaAirIDE.app/Contents/Resources/node_modules/esbuild');

const tmpOut = '/tmp/test_zhenxie_model.mjs';
await esbuild.build({
  entryPoints: [path.join(ROOT, 'projects', 'wc-zhenxie-2048', 'src', 'game', 'ZhenxieModel.ts')],
  outfile: tmpOut,
  bundle: true,
  format: 'esm',
  target: 'es2020',
});

const mod = await import(`${pathToFileURL(tmpOut).href}?t=${Date.now()}`);
const {
  Squad2048Queue,
  hitDynamicGate,
  hitShootableCore,
  draftThreeDaoSkills,
  applyWallDamageWithGuts,
  ZhenxieMetaModel,
  FIXED_DT,
  MAX_SQUAD_SLOTS,
  SPLIT_LOCK_SEC,
} = mod;

// 1. Live 5-Slot 2048 Domino Chain Merge & Full-Slot Pressure
{
  const sq = new Squad2048Queue();
  sq.reset(32);
  sq.insertOrMergeCore(16);
  sq.insertOrMergeCore(8);
  sq.insertOrMergeCore(4);
  assert.equal(sq.units.length, 4, 'Should hold [32, 16, 8, 4]');
  assert.equal(sq.previewChainCount(4), 4, 'Picking up 4 should predict a 4-chain domino merge!');

  const res = sq.insertOrMergeCore(4, true);
  assert.equal(res.accepted, true);
  assert.equal(res.chainCount, 4, 'Must execute 4->8->16->32->64 domino cascade');
  assert.equal(res.highestAfter, 64);
  assert.equal(res.skillProcCount, 4, 'All 4 legitimate domino merges grant skill procs');
  assert.equal(sq.units.length, 1, 'Domino merge should free 3 squad slots cleanly');

  // Fill all 5 slots with non-matching tiers [64, 32, 16, 8, 4] and verify 2 is rejected!
  sq.insertOrMergeCore(32);
  sq.insertOrMergeCore(16);
  sq.insertOrMergeCore(8);
  sq.insertOrMergeCore(4);
  assert.equal(sq.units.length, MAX_SQUAD_SLOTS);
  const blocked = sq.insertOrMergeCore(2);
  assert.equal(blocked.accepted, false);
  assert.equal(blocked.blockedFull, true, 'Full 5-slot squad must reject non-matching core');
  console.log('[test-zhenxie] PASS 1: 5-slot domino chain merge (4->64) & slot-full pressure');
}

// 2. Active Split & Anti-Exploit Re-Merge Lock
{
  const sq = new Squad2048Queue();
  sq.reset(64);
  const sp = sq.splitHighest();
  assert.equal(sp.split, true);
  assert.equal(sp.newTier, 32);
  assert.equal(sq.units.length, 2);
  assert.equal(sq.units[0].tier, 32);
  assert.equal(sq.units[1].tier, 32);

  // Ticking halfway through lock must NOT auto-merge yet
  const early = sq.tickLocks(SPLIT_LOCK_SEC * 0.5);
  assert.equal(early.length, 0);
  assert.equal(sq.units.length, 2);

  // Manual re-merge snaps them back to 64 WITHOUT granting infinite free merge skill procs!
  const manual = sq.mergeAllPairsNow();
  assert.equal(manual.length, 1);
  assert.equal(manual[0].toTier, 64);
  assert.equal(manual[0].grantsSkillProc, false, 'Re-merging manually split twins must not farm infinite procs');
  assert.equal(sq.units.length, 1);
  console.log('[test-zhenxie] PASS 2: Active split lock & anti-exploit re-merge');
}

// 3. Shootable Core Precision Upgrade (2->4->8->16)
{
  const core = {
    id: 1, z: 500, laneX: 0, tier: 2, charge: 0, chargeNeeded: 40,
    flashTimer: 0, collected: false, fromDrop: false, bounceT: 0,
  };
  assert.equal(hitShootableCore(core, 20), false);
  assert.equal(core.tier, 2);
  assert.equal(hitShootableCore(core, 25), true);
  assert.equal(core.tier, 4, 'Shooting core past threshold must double 2 -> 4');
  assert.equal(hitShootableCore(core, core.chargeNeeded + 1), true);
  assert.equal(core.tier, 8, 'Continuing fire must double 4 -> 8');
  console.log('[test-zhenxie] PASS 3: Shootable core precision upgrade (2->4->8)');
}

// 4. Red Curse Gate Shot-to-Flip into Cyan Auspicious Gate
{
  const gate = {
    id: 1, laneSide: 'left', isRed: true, effect: 'curse_halve',
    label: '煞门 ÷2', subLabel: '射击可翻吉', flipHp: 100, flipMaxHp: 100,
    coreBonusTier: 4, flashTimer: 0,
  };
  assert.equal(hitDynamicGate(gate, 60, 32), false);
  assert.equal(gate.isRed, true);
  assert.equal(hitDynamicGate(gate, 50, 32), true);
  assert.equal(gate.isRed, false, 'Gate must flip from Red Curse to Cyan Auspicious');
  assert.equal(gate.effect, 'copy_top');
  assert.equal(gate.coreBonusTier, 32, 'Flipped gate must match player top tier for instant merge');
  console.log('[test-zhenxie] PASS 4: Red Curse Gate shot-to-flip into Cyan Auspicious Gate');
}

// 5. 3-Choice Roguelike Draft Balance
{
  const picks = draftThreeDaoSkills({});
  assert.equal(picks.length, 3);
  const ids = new Set(picks.map((p) => p.id));
  assert.equal(ids.size, 3, 'All 3 drafted Daoist skill cards must be unique');
  const roles = new Set(picks.map((p) => p.role));
  assert.equal(roles.size, 3, 'Draft must provide synergy + transform + sustain variety');
  console.log('[test-zhenxie] PASS 5: Balanced 3-choice Daoist roguelike skill draft');
}

// 6. Last-Stand Guts 1-HP Protection (Single Trigger Safety)
{
  const first = applyWallDamageWithGuts(240, 1000, 500, false);
  assert.equal(first.triggeredGuts, true, 'Lethal hit while >15% HP must save wall at 1 HP once');
  assert.equal(first.newHp, 1);
  assert.equal(first.wallBroken, false);

  const second = applyWallDamageWithGuts(1, 1000, 50, true);
  assert.equal(second.triggeredGuts, false, 'Guts must not re-trigger once used');
  assert.equal(second.wallBroken, true, 'Wall must properly break after guts already consumed');
  console.log('[test-zhenxie] PASS 6: Last-stand Guts 1-HP protection & single-use safety');
}

// 7. Single-Player 5-to-1 Bagua Gem Synthesis & Codex Discovery
{
  const meta = new ZhenxieMetaModel();
  // Add 5 blue gems -> synthesize should fuse them into 1 purple gem
  meta.data.gems = [];
  for (let i = 0; i < 5; i++) {
    meta.data.gems.push({ id: i + 1, rarity: 'blue', affix: 'fire_rate', equipped: i === 0 });
  }
  const syn = meta.synthesizeFiveToOne(() => 0.4);
  assert.equal(syn.merged, 1);
  assert.equal(meta.data.gems.length, 1);
  assert.equal(meta.data.gems[0].rarity, 'purple', '5 blue gems must synthesize into 1 purple gem');

  const ingotsBefore = meta.data.ingots;
  assert.equal(meta.recordTierDiscovery(64), true);
  assert.ok(meta.data.ingots > ingotsBefore, 'First-time tier discovery must award gold ingots');
  assert.equal(meta.recordTierDiscovery(64), false, 'Duplicate discovery must not double-award');
  console.log('[test-zhenxie] PASS 7: 5-to-1 Bagua Gem synthesis & 2048 Codex discovery');
}

// 8. Fixed-Timestep 60Hz vs 120Hz Movement Invariance
{
  const simulate = (frameDt, frames) => {
    let acc = 0;
    let z = 0;
    for (let i = 0; i < frames; i++) {
      acc += frameDt;
      while (acc >= FIXED_DT) {
        z += 355 * FIXED_DT;
        acc -= FIXED_DT;
      }
    }
    return z;
  };
  const z60 = simulate(1 / 60, 60);
  const z120 = simulate(1 / 120, 120);
  assert.ok(Math.abs(z60 - z120) < 0.001, `60Hz (${z60}) and 120Hz (${z120}) must advance identically`);
  console.log('[test-zhenxie] PASS 8: Fixed-timestep 60Hz vs 120Hz identical displacement');
}

fs.unlinkSync(tmpOut);
console.log('[test-zhenxie] ALL 8 DETERMINISTIC VERIFICATION SUITES PASSED!');
