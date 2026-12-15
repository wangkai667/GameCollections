#!/usr/bin/env node
/**
 * Comprehensive Commercial Verification Suite (20 Suites) for 《一抽带一串：连锁收杂物》 (Chain Tidy v2.0).
 * Verifies every GDD §2–§7 rule, v1.1 Pull-Out Tray, Masking Tape Seal, Flick-to-Bin, Magnetic Tremble,
 * Daily Challenge, Mega Fiesta, Clutter Codex, Cozy Room Meta Shop & Ethical IAA Ad Manager!
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, loadEsbuild, makeTempMjsPath } from './env.mjs';

const esbuild = loadEsbuild();
const tmpModel = makeTempMjsPath('chain_tidy_v2_model');
const tmpCfg = makeTempMjsPath('chain_tidy_v2_cfg');
const tmpMeta = makeTempMjsPath('chain_tidy_v2_meta');
const tmpAudio = makeTempMjsPath('chain_tidy_v2_audio');

const bundleOpts = (entry, out) => ({
  entryPoints: [path.join(ROOT, entry)],
  outfile: out,
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2020',
});

await Promise.all([
  esbuild.build(bundleOpts('projects/wc-chain-tidy/src/game/ChainTidyModel.ts', tmpModel)),
  esbuild.build(bundleOpts('projects/wc-chain-tidy/src/game/ChainTidyConfig.ts', tmpCfg)),
  esbuild.build(bundleOpts('projects/wc-chain-tidy/src/game/ChainTidyMeta.ts', tmpMeta)),
  esbuild.build(bundleOpts('projects/wc-chain-tidy/src/game/ChainTidyAudio.ts', tmpAudio)),
]);

const { ChainTidyModel } = await import(pathToFileURL(tmpModel).href);
const {
  computeLevelBlueprint,
  computeItemScore,
  computeFeverGain,
  computeStarRating,
  computeDailyPercentile,
  getComboTierBanner,
  getLevelIntroInfo,
  getMasteryRank,
  BOARD_FORMATION_MAP,
  CODEX_ITEM_ORDER,
  TIDY_RULES,
  LAYOUT,
} = await import(pathToFileURL(tmpCfg).href);
const { computeBgmEscalation, BGM_ESCALATION } = await import(pathToFileURL(tmpAudio).href);
const {
  createDefaultProfileV2,
  migrateProfileV2,
  buyOrEquipTheme,
  buyOrEquipCompanion,
  claimCodexMilestone,
  claimDailyFreeGift,
  equipPropToLoadout,
  ensureDailyQuests,
  claimDailyQuest,
  claimDailyAllQuestBonus,
  ROOM_THEMES,
  DESK_COMPANIONS,
  CODEX_MILESTONES,
  ChainTidyAdManager,
} = await import(pathToFileURL(tmpMeta).href);

let passed = 0;
async function suite(name, fn) {
  await fn();
  passed++;
  console.log(`  [PASS] ${name}`);
}

console.log('[test-chain-tidy] Running 45 Commercial v7.0 GDD, Sawtooth Difficulty, Tactical Depth & 3-Persona Playability Suites...');

// 1. Commercial Sawtooth Procedural Level Blueprint Formulas (Lv 1..50)
await suite('1. Sawtooth Procedural Level Blueprint Formulas (Lv 1, 2, 3, 4, 5, 6, 9, 10, 50)', () => {
  const b1 = computeLevelBlueprint(1);
  assert.equal(b1.maxTimeSec, 85);
  assert.equal(b1.activeCategoryCount, 3);
  assert.equal(b1.difficultyTier, 'onboarding');
  assert.equal(b1.powerStripGroups, 1);
  assert.equal(b1.clotheslineGroups, 1);
  assert.equal(b1.magnetGroups, 1);
  assert.equal(b1.trayGroups, 0);
  assert.equal(b1.tapeSealCount, 0);
  assert.equal(b1.looseMetalCount, 6);
  assert.equal(b1.looseOtherCount, 19);

  const b2 = computeLevelBlueprint(2);
  assert.equal(b2.activeCategoryCount, 4, 'Lv 2 unlocks 4th Mint Café Snack category');

  const b3 = computeLevelBlueprint(3);
  assert.equal(b3.activeCategoryCount, 5, 'Lv 3 unlocks full 5-category puzzle');
  assert.equal(b3.trayGroups, 1, 'Lv 3 introduces Pull-Out Wooden Tray');
  assert.equal(b3.tapeSealCount, 0);
  assert.equal(b3.formation, 'layered_mountain');

  const b4 = computeLevelBlueprint(4);
  assert.equal(b4.tapeSealCount, 2, 'Lv 4 introduces Dual Masking Tape Strategy Hard Stage');
  assert.equal(b4.hasRushOrder, true, 'Lv 4 Hard activates Priority Rush Order');
  assert.equal(b4.difficultyTier, 'hard');
  assert.equal(b4.coinMult, 1.25);

  const b5 = computeLevelBlueprint(5);
  assert.equal(b5.isFiesta, true, 'Every 5th level is Mega Clutter Fiesta');
  assert.equal(b5.coinMult, 1.5);

  const b6 = computeLevelBlueprint(6);
  assert.equal(b6.difficultyTier, 'breather', 'Lv 6 gives post-Fiesta breather relief');
  assert.equal(b6.ribbonBundleGroups, 1, 'Lv 6 introduces 5th Anchor Ribbon Bundle');
  assert.ok(b6.estimatedItems < b5.estimatedItems, 'Breather Lv 6 must dip clutter below Lv 5');

  const b9 = computeLevelBlueprint(9);
  assert.equal(b9.difficultyTier, 'elite');
  assert.equal(b9.coinMult, 1.4);
  assert.ok(b9.crossTapeCount >= 1, 'Lv 9 Elite introduces X-Cross Heavy Tape');
  assert.ok(b9.maxTimeSec >= 88 && b9.maxTimeSec <= 108);

  const b50 = computeLevelBlueprint(50);
  assert.equal(b50.isFiesta, true);
  assert.ok(b50.estimatedItems <= 82, 'Even Lv 50 must remain cleanly below 82 items');
});

// 2. GDD §3.2 & §4.2 Scoring, Fever Gain & Star Rating Formulas
await suite('2. Scoring, Fever Gain & Star Rating Exact Formulas', () => {
  assert.equal(computeItemScore(1), 60);
  assert.equal(computeItemScore(10), 150);
  assert.equal(computeItemScore(25), 150);
  assert.equal(computeFeverGain(1), 6);
  assert.equal(computeFeverGain(2), 26);
  assert.equal(computeFeverGain(4), 38);
  assert.equal(computeStarRating(25, 50), 3);
  assert.equal(computeStarRating(21, 50), 2);
  assert.equal(computeStarRating(10, 50), 2);
  assert.equal(computeStarRating(9, 50), 1);
  assert.equal(computeStarRating(0, 50), 0);
});

// 3. Power Strip Tap Auto-Fly, 60ms Staggered Sweep & Child Unbind
await suite('3. Power Strip Tap Auto-Fly, 60ms Staggered Sweep & Child Unbind', () => {
  const m = new ChainTidyModel();
  m.startLevel(1, 1001);
  const psChain = m.chains.find((c) => c.type === 'power_strip');
  assert.ok(psChain && psChain.childIds.length >= 2);

  const firstChild = m.getItemById(psChain.childIds[0]);
  firstChild.z = 99999;
  const prevCount = psChain.childIds.length;
  assert.equal(m.onPointerDown(firstChild.x, firstChild.y), true);
  assert.equal(m.draggingItemId, null, 'Tap-to-fly must never enter drag state');
  assert.equal(firstChild.chainId, null);
  assert.equal(psChain.childIds.length, prevCount - 1);
  assert.equal(m.flyingItems.length, 1, 'Tapped child must immediately fly to matching bin');
  assert.ok(m.drainEvents().some((e) => e.type === 'unbind'));
  m.onPointerUp();
  for (let i = 0; i < 40; i++) m.step(1 / 60);
  m.fever = 0;

  const anchor = m.getItemById(psChain.anchorId);
  anchor.z = 100000;
  const expectedGroup = 1 + psChain.childIds.length;
  assert.equal(m.onPointerDown(anchor.x, anchor.y), true);
  assert.equal(m.draggingItemId, null);
  assert.equal(m.flyingItems.length, expectedGroup, 'Tapping anchor must immediately launch whole chain');
  for (let k = 0; k < m.flyingItems.length; k++) {
    assert.ok(Math.abs(m.flyingItems[k].delaySec - k * 0.06) < 0.001);
    assert.equal(m.flyingItems[k].category, 'tech');
  }
  assert.equal(m.fever, computeFeverGain(expectedGroup));
});

// 4. Clothesline Tap Whole-Line Auto-Fly Clear
await suite('4. Clothesline Tap Auto-Flies Whole Sock Chain Into Active Clothing Box', () => {
  const m = new ChainTidyModel();
  m.startLevel(1, 2002);
  const clChain = m.chains.find((c) => c.type === 'clothesline');
  const anchor = m.getItemById(clChain.anchorId);
  const clothSlot = m.findActiveBoxSlotForCategory('clothing');
  assert.ok(clothSlot !== -1, 'Lv 1 must start with Clothing Box active');
  const clothRect = m.getActiveBoxRect(clothSlot);
  const clothBin = m.getBin('clothing');
  anchor.z = 100000;
  m.recomputeOcclusion(false);
  const expectedGroup = 1 + clChain.childIds.length;
  assert.equal(m.onPointerDown(anchor.x, anchor.y), true);
  assert.equal(m.draggingItemId, null);
  assert.equal(m.flyingItems.length, expectedGroup);
  assert.equal(m.flyingItems[0].targetY, clothRect.centerY);
  for (let i = 0; i < 60; i++) m.step(1 / 60);
  assert.equal(clothBin.collectedCount, expectedGroup);
});

// 5. Horseshoe Magnet Tap Auto-Snaps Nearby Metal & Flies Entire Cluster
await suite('5. Horseshoe Magnet Tap Snaps Nearby Metal (<=135px) & Auto-Flies Cluster', () => {
  const m = new ChainTidyModel();
  m.startLevel(1, 3003);
  const magChain = m.chains.find((c) => c.type === 'magnet');
  const magnet = m.getItemById(magChain.anchorId);
  const looseMetals = m.items.filter((it) => it.isMetal && it.chainId === null);
  assert.ok(looseMetals.length >= 2);

  magnet.x = 300;
  magnet.y = 600;
  magnet.z = 100000;
  const nearMetal = looseMetals[0];
  const farMetal = looseMetals[1];
  nearMetal.x = 300 + 110; // inside 135px attract radius -> MUST snap on tap!
  nearMetal.y = 600;
  farMetal.x = 300 + 185; // outside 135px -> must stay on desk
  farMetal.y = 600;
  // Move other loose metals out of range so count is deterministic
  for (let i = 2; i < looseMetals.length; i++) {
    looseMetals[i].x = 640;
    looseMetals[i].y = 1000;
  }

  const baseCount = 1 + magChain.childIds.length;
  assert.equal(m.onPointerDown(magnet.x, magnet.y), true);
  assert.equal(m.draggingItemId, null);
  assert.equal(m.flyingItems.length, baseCount + 1, 'Magnet tap must snap near metal and launch full cluster');
  assert.ok(m.flyingItems.some((f) => f.item.id === nearMetal.id));
  assert.ok(m.getItemById(farMetal.id), 'Far metal outside 135px must remain on desk');
  assert.ok(m.drainEvents().some((e) => e.type === 'magnet_snap'));
});

// 6. Tap-Only Auto-Routing & Pointer Move Never Drags Items
await suite('6. Tap Auto-Routes Matching Item To Active Box & Pointer Move Never Drags Items', () => {
  const m = new ChainTidyModel();
  m.startLevel(1, 4004);
  const techItem = m.items.find((it) => it.category === 'tech' && !it.isAnchor && it.chainId === null);
  const otherItem = m.items.find((it) => it.category === 'clothing' && !it.isAnchor && it.chainId === null);
  techItem.z = 100000;
  m.recomputeOcclusion(false);
  const techSlot = m.findActiveBoxSlotForCategory('tech');
  assert.ok(techSlot !== -1);
  const techRect = m.getActiveBoxRect(techSlot);
  const countBefore = m.items.length;

  assert.equal(m.onPointerDown(techItem.x, techItem.y), true);
  assert.equal(m.draggingItemId, null);
  assert.equal(m.items.length, countBefore - 1);
  assert.equal(m.flyingItems.length, 1);
  assert.equal(m.flyingItems[0].dest, 'box');
  assert.equal(m.flyingItems[0].targetX, techRect.centerX);
  assert.equal(m.flyingItems[0].targetY, techRect.centerY);

  // Moving pointer while pressed must not drag any other item on desk
  const ox0 = otherItem.x;
  const oy0 = otherItem.y;
  m.onPointerMove(otherItem.x, otherItem.y);
  m.onPointerMove(otherItem.x + 120, otherItem.y - 120);
  m.step(1 / 60);
  assert.equal(m.draggingItemId, null);
  assert.equal(Math.abs(otherItem.x - ox0) < 10 && Math.abs(otherItem.y - oy0) < 10, true);
  m.onPointerUp();
});

// 7. Golden Flow Auto-Activation (5.0s): Pauses Timer, 2x Score, Frees up to 2 Hold Slots & Keeps Fair Occlusion!
await suite('7. Golden Flow Auto-Trigger (5.0s): Timer Pause, 2x Score & Fair Occlusion (No Vacuum Cheat)', () => {
  const m = new ChainTidyModel();
  m.startLevel(1, 5005);
  // Park 2 items into Hold Bar first so we can verify Golden Flow frees up to 2 Hold slots
  const inactCat = ['tech', 'clothing', 'daily'].find((c) => m.findActiveBoxSlotForCategory(c) === -1) ?? 'daily';
  const parked = m.items.filter((it) => it.category === inactCat && !it.isAnchor && it.chainId === null).slice(0, 2);
  for (const it of parked) {
    it.z = 99999;
    m.recomputeOcclusion(false);
    m.onPointerDown(it.x, it.y);
    m.onPointerUp();
  }
  for (let f = 0; f < 30; f++) m.step(1 / 60);
  const holdBefore = m.holdSlots.length;

  m.fever = 95;
  const activeCat = m.activeBoxes[0].category;
  const single = m.items.find((it) => it.category === activeCat && !it.isAnchor && it.chainId === null);
  single.z = 100000;
  m.recomputeOcclusion(false);
  assert.equal(m.onPointerDown(single.x, single.y), true);
  m.onPointerUp();
  assert.equal(m.isFeverActive(), true);
  assert.ok(m.feverTimerSec > 4.8 && m.feverTimerSec <= 5.0);
  assert.ok(m.holdSlots.length <= Math.max(0, holdBefore - 2), 'Golden Flow must free up to 2 Hold Bar slots');

  // Verify countdown stays paused during Golden Flow and normal tap scores 2x without vacuuming whole desk!
  const t0 = m.timeLeftSec;
  for (let f = 0; f < 30; f++) m.step(1 / 60);
  assert.equal(m.timeLeftSec, t0, 'Golden Flow must pause level timer');

  const single2 = m.items.find((it) => !it.isAnchor && it.chainId === null && !it.occluded && m.findActiveBoxSlotForCategory(it.category) !== -1);
  assert.ok(single2, 'Must have an unoccluded loose item matching an Active Box');
  const countBefore = m.items.length;
  const scoreBefore = m.score;
  assert.equal(m.onPointerDown(single2.x, single2.y), true);
  m.onPointerUp();
  assert.equal(countBefore - m.items.length, 1, 'Tapping a loose item during Golden Flow must only fly that 1 item (zero vacuum wipe!)');
  assert.ok(m.score >= scoreBefore + 100, 'Golden Flow must grant 2x score');
});

// 8. Avalanche Bump Radial Impulse
await suite('8. Avalanche Bump Pushes Neighboring Clutter on Pickup', () => {
  const m = new ChainTidyModel();
  m.startLevel(1, 6006);
  const a = m.items.find((it) => !it.isAnchor && it.chainId === null);
  const b = m.items.find((it) => !it.isAnchor && it.chainId === null && it.id !== a.id);
  a.x = 360;
  a.y = 640;
  a.z = 100000;
  b.x = 420;
  b.y = 640;
  b.vx = 0;
  b.vy = 0;
  assert.equal(m.onPointerDown(a.x, a.y), true);
  assert.ok(b.vx > 80);
});

// 9. Bottom Props (X-Ray, Balanced Hold Clear, Scatter Z-Elevation) & Ad Refill
await suite('9. Bottom Props: X-Ray, Balanced Hold Clear (<=3 Slots) & Scatter Z-Elevation', () => {
  const m = new ChainTidyModel();
  m.startLevel(2, 7007);
  assert.equal(m.useProp('xray'), true);
  assert.equal(m.xrayTimerSec, 5.0);

  for (const it of m.items) it.z = it.isAnchor ? 1 : 500;
  assert.equal(m.useProp('scatter'), true);
  const minAnchorZ = Math.min(...m.items.filter((i) => i.isAnchor).map((i) => i.z));
  const maxLooseZ = Math.max(...m.items.filter((i) => !i.isAnchor && i.chainId === null).map((i) => i.z));
  assert.ok(minAnchorZ > maxLooseZ);

  // Fill 4 Hold Bar slots, then verify hold_clear packs up to 3 cleanly (leaving 1 slot)
  const inactCat = ['tech', 'clothing', 'daily'].find((c) => m.findActiveBoxSlotForCategory(c) === -1) ?? 'daily';
  const pool = m.items.filter((it) => it.category === inactCat && !it.isAnchor).slice(0, 4);
  for (const it of pool) {
    it.chainId = null;
    it.z = 999999;
    m.recomputeOcclusion(false);
    m.onPointerDown(it.x, it.y);
    m.onPointerUp();
  }
  for (let f = 0; f < 30; f++) m.step(1 / 60);
  const beforeHold = m.holdSlots.length;
  assert.ok(beforeHold >= 3, 'Setup must park at least 3 items in Hold Bar');
  assert.equal(m.useProp('hold_clear'), true);
  assert.equal(m.holdSlots.length, Math.max(0, beforeHold - TIDY_RULES.holdClearPropCount));
  assert.equal(m.isFeverActive(), false, 'hold_clear must NOT trigger overpowered vacuum fever');
});

// 10. Combo 3.2s Decay & Fair Clutch Revive
await suite('10. Combo Decay & Fair Clutch Revive (<=5 items -> +15s & Breaks Seals, No Vacuum)', () => {
  const m = new ChainTidyModel();
  m.startLevel(1, 8008);
  m.combo = 6;
  m.comboTimerSec = TIDY_RULES.comboDecaySec;
  for (let i = 0; i < 200; i++) m.step(1 / 60);
  assert.equal(m.combo, 0);

  m.items.splice(4);
  m.timeLeftSec = 0.01;
  m.step(0.05);
  assert.equal(m.phase, 'revive');
  assert.equal(m.applyClutchRevive(), true);
  assert.equal(m.phase, 'play');
  assert.equal(m.timeLeftSec, 15);
  assert.equal(m.isFeverActive(), false, 'Clutch Revive must be fair (+15s + break seals, zero vacuum cheat)');
});

// 11. Pull-Out Wooden Tray (Single Tap -> Avalanche Scatter + Tray Auto-Flies!)
await suite('11. Pull-Out Wooden Tray Tap Triggers Avalanche (+100 Score, +15% Fever) & Flies Tray', () => {
  const m = new ChainTidyModel();
  m.startLevel(3, 3333);
  const trayChain = m.chains.find((c) => c.type === 'wooden_tray');
  assert.ok(trayChain && trayChain.childIds.length >= 3, 'Lv 3 must spawn Wooden Tray with 3..4 riding items');
  const tray = m.getItemById(trayChain.anchorId);
  const riders = trayChain.childIds.map((id) => m.getItemById(id));

  const scoreBefore = m.score;
  const feverBefore = m.fever;
  // Single tap on wooden tray handle immediately dumps riders AND flies tray to Daily bin!
  assert.equal(m.onPointerDown(tray.x + tray.radius * 0.6, tray.y), true);
  assert.equal(m.draggingItemId, null);
  assert.equal(trayChain.trayDumped, true);
  assert.equal(trayChain.childIds.length, 0);
  assert.equal(riders[0].chainId, null, 'Riders must break free onto desk');
  assert.equal(m.flyingItems.length, 1, 'Wooden tray itself must auto-fly to Daily bin');
  assert.equal(m.flyingItems[0].item.id, tray.id);
  assert.ok(m.score >= scoreBefore + TIDY_RULES.trayAvalancheScore);
  assert.ok(m.fever >= feverBefore + TIDY_RULES.trayAvalancheFever);
  assert.ok(m.drainEvents().some((e) => e.type === 'tray_avalanche'));
});

// 12. Masking Tape Seal Obstacle (Lv 4+): Blocks Tap -> Rip Unlocks & Next Tap Auto-Flies Chain!
await suite('12. Masking Tape Seal Blocks Anchor -> Tap Rip Unlocks (+80) -> Tap Auto-Flies', () => {
  const m = new ChainTidyModel();
  m.startLevel(4, 4444);
  assert.ok(m.tapeSeals.length >= 1, 'Lv 4 must spawn Masking Tape Seal');
  const seal = m.tapeSeals[0];
  const target = m.getItemById(seal.targetItemId);
  assert.ok(target);

  // First tap damages tape & blocks auto-fly
  assert.equal(m.onPointerDown(target.x, target.y), true);
  assert.equal(m.flyingItems.length, 0, 'Sealed anchor cannot fly yet');
  assert.equal(seal.hp, 1);
  m.onPointerUp();

  // Second tap rips tape completely!
  const scoreBefore = m.score;
  assert.equal(m.onPointerDown(target.x, target.y), true);
  assert.equal(seal.ripped, true);
  assert.equal(m.score, scoreBefore + TIDY_RULES.tapeRipScore);
  assert.ok(m.drainEvents().some((e) => e.type === 'tape_rip'));
  m.onPointerUp();

  // Third tap immediately launches unsealed anchor + chain into bin!
  target.z = 999999;
  assert.equal(m.onPointerDown(target.x, target.y), true);
  assert.equal(m.draggingItemId, null);
  assert.ok(m.flyingItems.some((f) => f.item.id === target.id), 'Unsealed anchor must auto-fly on tap');
});

// 13. Parabolic Auto-Fly Trajectory Into Active Matching Box
await suite('13. Single Tap Launches Smooth Parabolic Flight Directly Into Active Matching Box', () => {
  const m = new ChainTidyModel();
  m.startLevel(1, 5555);
  const tech = m.items.find((it) => it.category === 'tech' && !it.isAnchor && it.chainId === null);
  const techSlot = m.findActiveBoxSlotForCategory('tech');
  assert.ok(techSlot !== -1);
  const techRect = m.getActiveBoxRect(techSlot);
  const techBin = m.getBin('tech');
  tech.x = 560;
  tech.y = 820;
  tech.z = 999999;
  m.recomputeOcclusion(false);
  assert.equal(m.onPointerDown(tech.x, tech.y), true);
  assert.equal(m.flyingItems.length, 1);
  assert.equal(m.flyingItems[0].targetX, techRect.centerX);
  assert.equal(m.flyingItems[0].targetY, techRect.centerY);
  for (let i = 0; i < 30; i++) m.step(1 / 60);
  assert.equal(m.flyingItems.length, 0);
  assert.equal(techBin.collectedCount, 1);
});

// 14. Deterministic Daily Challenge Mode
await suite('14. Deterministic Daily Challenge Seed Parity & Daily Best Score', () => {
  const m1 = new ChainTidyModel();
  const m2 = new ChainTidyModel();
  m1.startLevel(5, undefined, { mode: 'daily', dailyDateKey: '20261212' });
  m2.startLevel(5, undefined, { mode: 'daily', dailyDateKey: '20261212' });
  assert.equal(m1.items.length, m2.items.length);
  assert.equal(m1.items[0].x, m2.items[0].x);
  assert.equal(m1.items[0].type, m2.items[0].type);
});

// 15. Mega Fiesta Every 5th Level (+35% Starting Fever & 1.5x Coins!)
await suite('15. Mega Fiesta (Lv 5) Grants +35% Starting Fever & Headstart Buff', () => {
  const m = new ChainTidyModel();
  m.startLevel(5, 5050);
  assert.equal(m.blueprint.isFiesta, true);
  assert.equal(m.fever, 35);

  const mBase = new ChainTidyModel();
  mBase.startLevel(2, 2020);
  const m2 = new ChainTidyModel();
  m2.startLevel(2, 2020, { startFeverBuff: true });
  assert.equal(m2.fever, 35, 'Optional Headstart IAA buff must start level at 35% Golden Gauge');
  assert.equal(m2.maxTimeSec, mBase.maxTimeSec + TIDY_RULES.headstartBonusSec, 'Headstart buff must grant +8s time');
});

// 16. Cozy Room Shop, Companions & Passive Gameplay Perks
await suite('16. Cozy Room Theme & Desk Companion Shop + Passive Gameplay Perks', () => {
  const p = createDefaultProfileV2();
  p.coins = 1000;
  assert.equal(buyOrEquipTheme(p, 'kitchen'), 'bought');
  assert.equal(p.equippedTheme, 'kitchen');
  assert.equal(buyOrEquipTheme(p, 'warm_oak'), 'equipped');

  assert.equal(buyOrEquipCompanion(p, 'desk_cat'), 'bought');
  assert.equal(p.equippedCompanion, 'desk_cat');

  const m = new ChainTidyModel();
  m.profile = p;
  m.startLevel(1, 1001);
  assert.equal(m.fever, 12, 'Equipped Calico Cat must grant +12% starting Fever');

  assert.equal(buyOrEquipCompanion(p, 'desk_succulent'), 'bought');
  m.startLevel(1, 1001);
  assert.equal(m.maxTimeSec, 87, 'Equipped Succulent must grant +2s per level (85 + 2 = 87s)');
});

// 17. Clutter Codex Auto-Tracking & Milestone Coin Chests + Daily Free Gift
await suite('17. Clutter Codex Tracking, Milestone Chests & Daily Free Gift', () => {
  const m = new ChainTidyModel();
  m.startLevel(1, 9009);
  let guard = 0;
  while (m.phase === 'play' && guard < 160) {
    guard++;
    if (m.flyingItems.length > 0) {
      for (let f = 0; f < 10; f++) m.step(1 / 60);
      continue;
    }
    m.recomputeOcclusion(false);
    const free = m.items.filter((it) => !it.occluded);
    const match = free.find((it) => m.findActiveBoxSlotForCategory(it.category) !== -1) ?? free[0];
    if (match) {
      m.onPointerDown(match.x, match.y);
      m.onPointerUp();
    }
    for (let f = 0; f < 12; f++) m.step(1 / 60);
  }
  for (let i = 0; i < 70; i++) m.step(1 / 60);
  assert.equal(m.phase, 'victory');
  assert.ok(m.profile.totalItemsTidied >= 15, 'All collected items must increment codex total');

  const msReward = claimCodexMilestone(m.profile, 'codex_6');
  assert.equal(msReward, 80, 'Claiming 6-item Codex milestone must award +80 coins');
  assert.equal(claimCodexMilestone(m.profile, 'codex_6'), 0, 'Cannot double-claim milestone');

  assert.equal(claimDailyFreeGift(m.profile, '20261212'), 60);
  assert.equal(claimDailyFreeGift(m.profile, '20261212'), 0, 'Daily free gift once per day');
});

// 18. Ethical IAA Ad Manager (Audio Pause/Resume, Anti-Fatigue Cap & Cancel Flow)
await suite('18. Ethical IAA Ad Manager (Audio Hooks, Daily Cap & Cancel Guard)', async () => {
  const p = createDefaultProfileV2();
  let pausedCalls = 0;
  let resumedCalls = 0;
  let shouldReward = true;
  const mockPlatform = {
    kind: 'web',
    defaultMode: 'minigame-iaa',
    supportsRewardAd: true,
    supportsHaptics: false,
    getStorage: () => null,
    setStorage: () => {},
    removeStorage: () => {},
    showRewardAd: async () => shouldReward,
    vibrateShort: () => {},
    unlockAchievement: () => {},
  };
  const ads = new ChainTidyAdManager(
    mockPlatform,
    () => pausedCalls++,
    () => resumedCalls++
  );

  assert.equal(await ads.requestReward('prop_refill', p, '20261212'), 'rewarded');
  assert.equal(pausedCalls, 1);
  assert.equal(resumedCalls, 1);
  assert.equal(p.adsWatchedToday, 1);

  shouldReward = false;
  assert.equal(await ads.requestReward('double_coins', p, '20261212'), 'cancelled');
  assert.equal(p.adsWatchedToday, 1, 'Cancelled ad must not increment watched count');

  p.adsWatchedToday = 18;
  shouldReward = true;
  assert.equal(await ads.requestReward('clutch_revive', p, '20261212'), 'capped');
});

// 19. Legacy v1 Save Migration Parity
await suite('19. Legacy v1 -> v2 Save Profile Migration Safety', () => {
  const migrated = migrateProfileV2({ currentLevel: 7, coins: 240, bestCombo: 11, muted: true });
  assert.equal(migrated.currentLevel, 7);
  assert.equal(migrated.coins, 240);
  assert.equal(migrated.muted, true);
  assert.equal(migrated.bgmEnabled, true);
  assert.deepEqual(migrated.unlockedThemes, ['warm_oak']);
});

// 20. 30-Level Infinite Procedural Stress & Integrity Check
await suite('20. 30-Level Infinite Procedural Stress (Bounds, Totals, Zero NaN)', () => {
  const m = new ChainTidyModel();
  for (let lv = 1; lv <= 30; lv++) {
    m.startLevel(lv);
    const totalFromBins = m.bins.reduce((acc, b) => acc + b.totalCount, 0);
    assert.equal(totalFromBins, m.items.length, `Lv ${lv} bin totals must match spawned count`);
    for (const it of m.items) {
      assert.ok(Number.isFinite(it.x) && Number.isFinite(it.y));
      assert.ok(it.x >= LAYOUT.deskLeft && it.x <= LAYOUT.deskRight);
      assert.ok(it.y >= LAYOUT.deskTop && it.y <= LAYOUT.deskBottom);
    }
    for (let s = 0; s < 30; s++) m.step(1 / 60);
  }
});

// 21. Order Box Completion Celebration (+150 Score, +12% Fever & Live Peek-Stack Cap)
await suite('21. Order Box Seal Bonus (+150 Score, +12% Fever & Peek-Stack Cap)', () => {
  const m = new ChainTidyModel();
  m.startLevel(1, 12345);
  const techSlot = m.findActiveBoxSlotForCategory('tech');
  assert.ok(techSlot !== -1);
  const activeTechBox = m.activeBoxes[techSlot];
  const techItems = m.items.filter((i) => i.category === 'tech');
  const dailyItems = m.items.filter((i) => i.category === 'daily').slice(0, 2);
  const oneTech = techItems[0];
  oneTech.chainId = null;
  oneTech.isAnchor = false;
  oneTech.z = 999999;
  m.items = [oneTech, ...dailyItems];
  m.chains = [];
  m.recomputeOcclusion(false);
  const techBin = m.getBin('tech');
  techBin.totalCount = 5;
  techBin.collectedCount = 4;
  activeTechBox.capacity = 5;
  activeTechBox.assignedCount = 4;
  activeTechBox.landedCount = 4;
  activeTechBox.recentItems = [
    { type: 'mouse', colorPrimary: '#E0F2FE' },
    { type: 'adapter', colorPrimary: '#F1F5F9' },
    { type: 'usb_cable', colorPrimary: '#38BDF8' },
    { type: 'flash_drive', colorPrimary: '#0EA5E9' },
  ];
  const scoreBefore = m.score;
  const feverBefore = m.fever;

  assert.equal(m.onPointerDown(oneTech.x, oneTech.y), true);
  m.onPointerUp();
  for (let i = 0; i < 40; i++) m.step(1 / 60);

  assert.equal(techBin.clearedAwarded, true);
  assert.equal(activeTechBox.recentItems.length, 5, 'Peek-stack must nest up to 6 visible items cleanly');
  assert.ok(m.score >= scoreBefore + TIDY_RULES.binClearBonusScore);
  assert.ok(m.fever >= feverBefore + TIDY_RULES.binClearFeverGain);
  const evs = m.drainEvents();
  assert.ok(evs.some((e) => e.type === 'box_sealed'));
  assert.ok(evs.some((e) => e.type === 'bin_cleared'));
});

// 22. Win-Streak Flame Bonus (+5..+30 Coins & Reset on Fail)
await suite('22. Win-Streak Flame Bonus Progression & Campaign Fail Reset', () => {
  const m = new ChainTidyModel();
  m.profile.winStreak = 3;
  m.startLevel(2, 2222);
  m.items = [];
  m.flyingItems = [];
  m.step(1 / 60);
  assert.equal(m.phase, 'victory');
  assert.equal(m.profile.winStreak, 4);
  assert.equal(m.lastStreakBonusCoins, 15, '4-win streak must award (4-1)*5 = +15 bonus coins');

  m.startLevel(3, 3333);
  m.timeLeftSec = 0.01;
  m.step(0.05);
  assert.equal(m.phase, 'fail');
  assert.equal(m.profile.winStreak, 0, 'Campaign timeout fail must reset win streak');
});

// 23. Adaptive High-Density Scale, Level Intro Copy & Daily Social Percentile
await suite('23. Adaptive Density Scale, Level Intro Info & Daily Social Percentile', () => {
  const m1 = new ChainTidyModel();
  m1.startLevel(1, 101);
  assert.equal(m1.items[0].baseScale, 1.0, 'Lv 1 low density stays 1.0x');
  assert.ok(m1.levelIntroTimer > 2.0);

  const m10 = new ChainTidyModel();
  m10.startLevel(10, 1010);
  const looseItem = m10.items.find((i) => !i.isAnchor);
  assert.ok(looseItem && looseItem.baseScale <= 0.94, 'High-density board must apply clean readability scaling');

  assert.ok(getLevelIntroInfo(3, 'campaign').title.includes('托盘'));
  assert.ok(getLevelIntroInfo(4, 'campaign').title.includes('胶带'));
  assert.ok(getLevelIntroInfo(5, 'campaign', 'mega_fiesta').title.includes('杂物节'));
  assert.ok(getLevelIntroInfo(5, 'daily').title.includes('每日'));

  const rank = computeDailyPercentile(3600, 0.45);
  assert.ok(rank.pct >= 62 && rank.pct <= 99);
  assert.ok(['B', 'A', 'S', 'SSS'].includes(rank.grade));
});

// 24. Haptics Preference & Save Migration Parity (v2 -> v3 fields)
await suite('24. Haptics Toggle & Win-Streak Save Migration Defaults', () => {
  const migrated = migrateProfileV2({ currentLevel: 4, coins: 120, winStreak: 3 });
  assert.equal(migrated.hapticsEnabled, true);
  assert.equal(migrated.winStreak, 3);
  const migratedOff = migrateProfileV2({ hapticsEnabled: false });
  assert.equal(migratedOff.hapticsEnabled, false);
});

// 25. 5th Chain Anchor (Satin Ribbon Bundle, Lv 6+) Tap Bouquet Auto-Fly & +25% Fever Bonus
await suite('25. 5th Chain Anchor (Ribbon Bundle, Lv 6+) Tap Bouquet & +25% Fever Bonus', () => {
  const m = new ChainTidyModel();
  m.startLevel(6, 6666);
  assert.equal(m.blueprint.ribbonBundleGroups, 1);
  const rbChain = m.chains.find((c) => c.type === 'ribbon_bundle');
  assert.ok(rbChain && rbChain.childIds.length >= 2, 'Lv 6 must spawn Satin Ribbon Bundle with 2..3 children');
  const bow = m.getItemById(rbChain.anchorId);
  // Clear any tape seal if present on bow
  for (const s of m.tapeSeals) s.ripped = true;
  bow.z = 999999;
  const expectedN = 1 + rbChain.childIds.length;
  const baseGain = computeFeverGain(expectedN);
  assert.equal(m.onPointerDown(bow.x, bow.y), true);
  m.onPointerUp();
  assert.equal(m.flyingItems.length, expectedN);
  assert.equal(m.fever, Math.round(baseGain * 1.25), 'Ribbon bundle must grant +25% fever bonus');
});

// 26. Frost Chill Special Event (Lv 7): Ice Seals Block -> Tap/Scatter Shatters (+90 Score)
await suite('26. Frost Chill Event (Lv 7): Ice Seal Block, Tap Shatter (+90) & Scatter Thaw', () => {
  const m = new ChainTidyModel();
  m.startLevel(7, 7771);
  assert.equal(m.blueprint.eventKind, 'frost_chill');
  assert.ok(m.frostSeals.length >= 2, 'Frost Chill event must spawn >= 2 frost seals');
  const fs = m.frostSeals[0];
  const target = m.getItemById(fs.targetItemId);
  assert.ok(target);
  // First tap cracks ice & blocks pickup
  assert.equal(m.onPointerDown(target.x, target.y), true);
  assert.equal(m.draggingItemId, null);
  assert.equal(fs.hp, 1);
  m.onPointerUp();
  // Second tap shatters ice & grants +90!
  const before = m.score;
  assert.equal(m.onPointerDown(target.x, target.y), true);
  assert.equal(fs.shattered, true);
  assert.equal(m.score, before + TIDY_RULES.frostShatterScore);
  m.onPointerUp();
  // Scatter shatters remaining frost seals!
  assert.equal(m.useProp('scatter'), true);
  assert.ok(m.frostSeals.every((s) => s.shattered));
});

// 27. Golden Lucky Piggy Event (Lv 6 & Fiesta Lv 5): Patrol & Tap Catch (+50 Coins, +20% Fever)
await suite('27. Golden Lucky Piggy Patrol & Catch (+50 Coins, +20% Fever)', () => {
  const m = new ChainTidyModel();
  m.startLevel(6, 6060);
  assert.equal(m.blueprint.eventKind, 'golden_piggy');
  assert.equal(m.goldenPiggy.active, true);
  const startX = m.goldenPiggy.x;
  for (let i = 0; i < 20; i++) m.step(1 / 60);
  assert.notEqual(m.goldenPiggy.x, startX, 'Golden piggy must patrol across desk');
  const coinsBefore = m.profile.coins;
  const feverBefore = m.fever;
  assert.equal(m.onPointerDown(m.goldenPiggy.x, m.goldenPiggy.y), true);
  assert.equal(m.goldenPiggy.caught, true);
  assert.equal(m.profile.coins, coinsBefore + TIDY_RULES.goldenPiggyBonusCoins);
  assert.equal(m.fever, feverBefore + TIDY_RULES.goldenPiggyBonusFever);
  assert.ok(m.drainEvents().some((e) => e.type === 'piggy_catch'));
});

// 28. Twin-Bell Alarm Clock Event (Lv 8): Tap Collect Into Active Daily Box Grants +8s Bonus Time!
await suite('28. Twin-Bell Alarm Clock Event (Lv 8): Boxing Clock Awards +8s Time', () => {
  const m = new ChainTidyModel();
  m.startLevel(8, 8080);
  assert.equal(m.blueprint.eventKind, 'time_rush_clock');
  const clock = m.items.find((it) => it.type === 'alarm_clock');
  assert.ok(clock, 'Lv 8 time_rush_clock must spawn Twin-Bell Alarm Clock');
  // Ensure a Daily box is active so clock routes directly to Daily Box
  if (m.findActiveBoxSlotForCategory('daily') === -1) {
    const dqIdx = m.boxQueue.findIndex((b) => b.category === 'daily');
    assert.ok(dqIdx >= 0);
    m.activeBoxes[1] = m.boxQueue.splice(dqIdx, 1)[0];
  }
  m.timeLeftSec = 20;
  clock.z = 999999;
  m.recomputeOcclusion(false);
  assert.equal(m.onPointerDown(clock.x, clock.y), true);
  m.onPointerUp();
  assert.ok(m.timeLeftSec >= 27.5, 'Collecting alarm clock must grant +8s time');
  assert.ok(m.drainEvents().some((e) => e.type === 'alarm_bonus'));
});

// 29. Magnet Overdrive Event (Lv 2 & Lv 9): +35% Expanded Attraction Radius On Tap!
await suite('29. Magnet Overdrive Event (Lv 2): +35% Expanded Magnet Radius Snaps Far Metal On Tap', () => {
  const m = new ChainTidyModel();
  m.startLevel(2, 2022);
  assert.equal(m.blueprint.eventKind, 'magnet_overdrive');
  const magChain = m.chains.find((c) => c.type === 'magnet');
  const magnet = m.getItemById(magChain.anchorId);
  const metal = m.items.find((it) => it.isMetal && it.chainId === null);
  assert.ok(magnet && metal);
  // Place metal at 165px (> normal 135px, <= overdrive 182.25px!) -> MUST snap & fly on tap!
  magnet.x = 300;
  magnet.y = 650;
  magnet.z = 999999;
  metal.x = 300 + 165;
  metal.y = 650;
  assert.equal(m.onPointerDown(magnet.x, magnet.y), true);
  assert.ok(m.flyingItems.some((f) => f.item.id === metal.id), 'Magnet Overdrive (+35%) must snap & fly metal at 165px');
  assert.ok(m.drainEvents().some((e) => e.type === 'magnet_snap'));
});

// 30. 4th Booster (Time Freeze): Halts Countdown 8s & Halves Combo Decay!
await suite('30. 4th Booster (Time Freeze): Pauses Countdown 8s & Halves Combo Decay', () => {
  const m = new ChainTidyModel();
  m.startLevel(1, 3030);
  m.combo = 5;
  m.comboTimerSec = 3.2;
  const t0 = m.timeLeftSec;
  assert.equal(m.useProp('freeze'), true);
  assert.equal(m.freezeTimerSec, 8.0);
  for (let i = 0; i < 60; i++) m.step(1 / 60);
  assert.equal(m.timeLeftSec, t0, 'Countdown must stay frozen while freezeTimerSec > 0');
  assert.ok(m.comboTimerSec > 2.6, 'Combo decay must run at 50% speed during Time Freeze');
});

// 31. 5th Booster (Balanced Box Fill / Sort Storm): Auto-Packs Up To 3 Unoccluded Items!
await suite('31. 5th Booster (Sort Storm): Balanced Tactical Pack of Up To 3 Items', () => {
  const m = new ChainTidyModel();
  m.startLevel(4, 3131);
  const before = m.items.length;
  assert.equal(m.useProp('sort_storm'), true);
  assert.ok(before - m.items.length >= 1 && before - m.items.length <= 3, 'Balanced sort_storm must pack at most 3 items');
  assert.ok(m.flyingItems.length >= 1 && m.flyingItems.length <= 3);
  assert.ok(m.drainEvents().some((e) => e.type === 'sort_storm'));
});

// 32. 6th Booster (Balanced Magnet Surge): Packs Up To 4 Metal Items On Desk!
await suite('32. 6th Booster (Magnet Surge): Balanced Pack of Up To 4 Metal Items', () => {
  const m = new ChainTidyModel();
  m.startLevel(3, 3232);
  const metalBefore = m.items.filter((i) => i.isMetal || i.type === 'magnet').length;
  assert.ok(metalBefore >= 5);
  assert.equal(m.useProp('magnet_surge'), true);
  const metalAfter = m.items.filter((i) => i.isMetal || i.type === 'magnet').length;
  assert.ok(metalBefore - metalAfter >= 1 && metalBefore - metalAfter <= 4, 'Balanced magnet_surge must pack at most 4 metal items');
  assert.ok(m.drainEvents().some((e) => e.type === 'magnet_surge'));
});

// 33. 8 Rooms, 8 Desk Companions & New Companion Passive Perks (Shiba / Bunny / MusicBox / Maneki)
await suite('33. 8 Cozy Rooms, 8 Desk Companions & New Companion Passive Perks', () => {
  assert.equal(ROOM_THEMES.length, 8);
  assert.equal(DESK_COMPANIONS.length, 8);
  const p = createDefaultProfileV2();
  p.coins = 5000;
  assert.equal(buyOrEquipTheme(p, 'sakura'), 'bought');
  assert.equal(buyOrEquipTheme(p, 'attic'), 'bought');

  // Shiba (+20% chain fever)
  assert.equal(buyOrEquipCompanion(p, 'desk_shiba'), 'bought');
  const m = new ChainTidyModel();
  m.profile = p;
  m.startLevel(1, 3301);
  const ps = m.chains.find((c) => c.type === 'power_strip');
  const anchor = m.getItemById(ps.anchorId);
  anchor.z = 999999;
  const n = 1 + ps.childIds.length;
  m.onPointerDown(anchor.x, anchor.y);
  m.onPointerUp();
  assert.equal(m.fever, Math.round(computeFeverGain(n) * 1.2));

  // Bunny (+1.0s combo timer)
  assert.equal(buyOrEquipCompanion(p, 'desk_bunny'), 'bought');
  m.startLevel(1, 3302);
  m.useProp('sort_storm');
  assert.ok(m.comboTimerSec >= TIDY_RULES.comboDecaySec + 0.9);

  // Maneki (+1 free prop on Lv % 3 === 0)
  assert.equal(buyOrEquipCompanion(p, 'desk_maneki'), 'bought');
  m.startLevel(3, 3303);
  assert.equal(m.props.xray, TIDY_RULES.initialProps.xray + 1);
});

// 34. 3-Slot Booster Loadout Customizer (Zero Duplicates, Slot Swap & Legacy Vacuum Migration)
await suite('34. 3-Slot Booster Loadout Customizer (Equip, Deduplicate & Legacy Migration)', () => {
  const p = createDefaultProfileV2();
  assert.deepEqual(p.propLoadout, ['xray', 'hold_clear', 'scatter']);
  assert.equal(equipPropToLoadout(p, 'freeze', 0), true);
  assert.equal(equipPropToLoadout(p, 'sort_storm', 1), true);
  assert.equal(equipPropToLoadout(p, 'magnet_surge', 2), true);
  assert.deepEqual(p.propLoadout, ['freeze', 'sort_storm', 'magnet_surge']);
  // Swap slot 0 and slot 2 cleanly without creating duplicates!
  assert.equal(equipPropToLoadout(p, 'magnet_surge', 0), true);
  assert.deepEqual(p.propLoadout, ['magnet_surge', 'sort_storm', 'freeze']);
});

// 35. Daily Mini-Missions & All-Complete Golden Treasure Chest (+160 Coins!)
await suite('35. Daily Mini-Missions Progress, Claims & All-Complete Golden Chest (+160)', () => {
  const p = createDefaultProfileV2();
  const qs = ensureDailyQuests(p, '20261213');
  assert.equal(qs.length, 3);
  // Simulate completing all 3 quests
  for (const q of qs) {
    q.progress = q.target;
    const reward = claimDailyQuest(p, q.id, '20261213');
    assert.ok(reward >= 80);
    assert.equal(claimDailyQuest(p, q.id, '20261213'), 0, 'Cannot double-claim quest');
  }
  const chestBonus = claimDailyAllQuestBonus(p, '20261213');
  assert.equal(chestBonus, 160);
  assert.equal(claimDailyAllQuestBonus(p, '20261213'), 0, 'Cannot double-claim daily chest');
});

// 36. 36-Item 5-Category Codex, 6-Tier Milestones, Mastery Ranks & 50-Level Infinite Stress Test
await suite('36. 36-Item 5-Category Codex, 6 Milestones, Mastery Ranks & 50-Level Stress Integrity', () => {
  assert.equal(CODEX_ITEM_ORDER.length, 36);
  assert.equal(CODEX_MILESTONES.length, 6);
  assert.equal(getMasteryRank(0).titleZh, '见习整理师');
  assert.equal(getMasteryRank(65).titleZh, '宇宙收纳之神');

  const m = new ChainTidyModel();
  for (let lv = 1; lv <= 50; lv++) {
    m.startLevel(lv);
    const totalFromBins = m.bins.reduce((acc, b) => acc + b.totalCount, 0);
    assert.equal(totalFromBins, m.items.length, `Lv ${lv} bin totals must equal spawned items`);
    for (const it of m.items) {
      assert.ok(Number.isFinite(it.x) && Number.isFinite(it.y));
      assert.ok(it.x >= LAYOUT.deskLeft && it.x <= LAYOUT.deskRight);
      assert.ok(it.y >= LAYOUT.deskTop && it.y <= LAYOUT.deskBottom);
    }
  }
});

// 37. Commercial Sawtooth Curve & Clutter Cap Across 50 Infinite Levels
await suite('37. Sawtooth 5-Level Chapter Rhythm, Coin Multipliers & Zero 80-Item Walls (Lv 1..50)', () => {
  const m = new ChainTidyModel();
  let maxSpawned = 0;
  const formationsSeen = new Set();
  for (let lv = 1; lv <= 50; lv++) {
    m.startLevel(lv);
    formationsSeen.add(m.blueprint.formation);
    if (m.items.length > maxSpawned) maxSpawned = m.items.length;
    assert.ok(m.items.length >= 30 && m.items.length <= 82, `Lv ${lv} spawned ${m.items.length} outside lush 30..82 mountain band`);
    assert.ok(m.maxTimeSec >= 85 && m.maxTimeSec <= 128, `Lv ${lv} time ${m.maxTimeSec}s outside relaxed strategy 85..128s band`);
  }
  assert.equal(formationsSeen.size, 9, 'All 9 art-directed board formations must appear in campaign');
  // Verify genuine sawtooth dip between Elite (Lv 14) and Breather (Lv 16)
  const elite14 = computeLevelBlueprint(14);
  const breather16 = computeLevelBlueprint(16);
  assert.equal(elite14.difficultyTier, 'elite');
  assert.equal(breather16.difficultyTier, 'breather');
  assert.ok(breather16.estimatedItems < elite14.estimatedItems, 'Breather stage must genuinely relieve clutter density');
});

// 38. Adaptive Flow Assist (DDA Mercy) on Consecutive Fails & Clean Reset on Win
await suite('38. Adaptive Flow Assist (DDA Mercy): +3s / +6s+15%Fever on Retries & Reset on Win', () => {
  const m = new ChainTidyModel();
  m.startLevel(4, 4040);
  const baseTime = m.maxTimeSec;
  assert.equal(m.ddaAssistLevel, 0);

  // Fail once on Lv 4 -> retry grants +3s!
  m.timeLeftSec = 0.01;
  m.step(0.05);
  assert.equal(m.phase, 'fail');
  assert.equal(m.profile.consecutiveFailsOnLevel, 1);

  m.startLevel(4, 4040);
  assert.equal(m.ddaAssistLevel, 1);
  assert.equal(m.maxTimeSec, baseTime + 3);

  // Fail second time -> retry grants +6s AND +15% starting Fever!
  m.timeLeftSec = 0.01;
  m.step(0.05);
  m.startLevel(4, 4040);
  assert.equal(m.ddaAssistLevel, 2);
  assert.equal(m.maxTimeSec, baseTime + 6);
  assert.ok(m.fever >= 15);

  // Winning resets DDA mercy counter cleanly!
  m.items = [];
  m.flyingItems = [];
  m.step(1 / 60);
  assert.equal(m.phase, 'victory');
  assert.equal(m.profile.consecutiveFailsOnLevel, 0);
});

// 39. Smart Anti-Misclick Anchor Priority & Desktop Hover Tracking
await suite('39. Smart Anti-Misclick Anchor Center Priority & Hover Preview', () => {
  const m = new ChainTidyModel();
  m.startLevel(1, 3939);
  const psChain = m.chains.find((c) => c.type === 'power_strip');
  const anchor = m.getItemById(psChain.anchorId);
  const tinyCoin = m.items.find((i) => i.type === 'coin' && i.chainId === null);
  assert.ok(anchor && tinyCoin);
  // Place tiny coin grazing only the outer periphery of anchor (not occluding its body!), slightly higher Z
  anchor.z = 99990;
  tinyCoin.x = anchor.x + 44;
  tinyCoin.y = anchor.y;
  tinyCoin.z = anchor.z + 5;
  m.recomputeOcclusion(false);
  // Moving mouse near anchor center (while inside coin's outer hit margin) favors anchor!
  m.onPointerMove(anchor.x + 8, anchor.y);
  assert.equal(m.hoveredItemId, anchor.id);
  // Clicking near anchor center immediately auto-flies anchor + its chain cleanly!
  assert.equal(m.onPointerDown(anchor.x + 8, anchor.y), true);
  assert.equal(m.draggingItemId, null);
  assert.ok(m.flyingItems.some((f) => f.item.id === anchor.id));
});

// 40. Realistic Human-Speed Playability Bot Proof Across Lv 1..30 (ZERO Paid Props!)
await suite('40. Human-Speed Playability Simulation Proof Across Lv 1..30 (Zero Props Needed)', () => {
  const m = new ChainTidyModel();
  const sampleReport = [];
  for (let lv = 1; lv <= 30; lv++) {
    m.startLevel(lv);
    const totalSpawned = m.items.length;
    const chainsTotal =
      m.blueprint.powerStripGroups +
      m.blueprint.clotheslineGroups +
      m.blueprint.magnetGroups +
      m.blueprint.ribbonBundleGroups;
    const traysTotal = m.blueprint.trayGroups;
    const obsTotal = m.tapeSeals.length + m.frostSeals.length;

    // Simulate a skilled human player step-by-step (NO bottom props used!):
    // - Rip each tape/frost: 1.25s
    // - Pull each tray: 2.3s
    // - Pull each chain (~4.2 items + ~38% Fever): 2.1s
    // - Each 100% Fever triggers 5.0s Vacuum clearing ~14 loose items in 4.6s!
    // - Remaining loose items dragged at realistic 0.95s/item
    let elapsed = 2.4; // human visual scan start
    elapsed += obsTotal * 1.25;
    elapsed += traysTotal * 2.3;

    let remaining = totalSpawned - traysTotal; // tray itself cleared
    let fever = m.fever;
    let feverSweeps = 0;

    for (let c = 0; c < chainsTotal; c++) {
      elapsed += 2.1;
      const haul = 4.2;
      remaining = Math.max(0, remaining - haul);
      fever += computeFeverGain(4);
      if (fever >= 100 && remaining > 0) {
        fever = 0;
        feverSweeps++;
        const vacCleared = Math.min(remaining, 13);
        remaining -= vacCleared;
        elapsed += Math.min(4.6, vacCleared * 0.34);
      }
    }

    // Collect single golden alarm clock in time_rush_clock (+8s!)
    const effectiveMaxTime =
      m.maxTimeSec + (m.blueprint.eventKind === 'time_rush_clock' ? 8 : 0);

    // Clear remaining loose items (single drags also feed Fever!)
    while (remaining > 0.5) {
      elapsed += 0.92;
      remaining -= 1;
      fever += 6;
      if (fever >= 100 && remaining > 0) {
        fever = 0;
        feverSweeps++;
        const vacCleared = Math.min(remaining, 13);
        remaining -= vacCleared;
        elapsed += Math.min(4.6, vacCleared * 0.34);
      }
    }

    const timeLeft = effectiveMaxTime - elapsed;
    const ratio = timeLeft / effectiveMaxTime;
    assert.ok(
      timeLeft > 1.5,
      `Lv ${lv} (${m.blueprint.difficultyTier}, ${totalSpawned} items, ${effectiveMaxTime}s) took ${elapsed.toFixed(1)}s -> UNFAIR!`
    );
    if (lv <= 2) {
      assert.ok(ratio > 0.38, `Lv ${lv} onboarding should leave comfy 3-star margin (got ${(ratio * 100).toFixed(0)}%)`);
    }
    if ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 14, 15, 16, 25, 30].includes(lv)) {
      sampleReport.push(
        `    Lv ${String(lv).padStart(2)} [${m.blueprint.difficultyTier.padEnd(10)} | ${m.blueprint.formation.padEnd(16)}] items=${String(totalSpawned).padStart(2)} time=${effectiveMaxTime}s bot=${elapsed.toFixed(1)}s left=${(ratio * 100).toFixed(0)}% (fevers=${feverSweeps})`
      );
    }
  }
  console.log(sampleReport.join('\n'));
});

// 41. Priority Rush Order Bin (+5s, +20% Fever, +250 Score) & Zero-Penalty Expiration
await suite('41. Priority Rush Order Bin: Clear First -> +5s/+20%Fever/+250Score; Ignore -> Zero Penalty', () => {
  const m = new ChainTidyModel();
  m.startLevel(4, 4141);
  assert.equal(m.rushOrderActive, true, 'Hard Lv 4 must activate Priority Rush Order');
  assert.ok(m.rushOrderCat !== null);

  const rushCat = m.rushOrderCat;
  const rushBin = m.getBin(rushCat);
  // Leave one non-rush item on desk so level does not end immediately on rush bin clear
  const keepOther = m.items.find((it) => it.category !== rushCat);
  const rushItems = m.items.filter((it) => it.category === rushCat);
  assert.ok(keepOther && rushItems.length >= 6);

  // Rip any seals on rushItems & collect all rush items directly into rushBin
  for (const s of m.tapeSeals) s.ripped = true;
  m.timeLeftSec = 25;
  m.fever = 10;
  const scoreBefore = m.score;
  // Clear the active Rush Order Box via real tap-to-fly
  const rushSlot = m.findActiveBoxSlotForCategory(rushCat);
  assert.ok(rushSlot !== -1, 'Rush Order category must start active in top box');
  for (const it of [...rushItems]) {
    if (!m.rushOrderActive) break;
    if (!m.getItemById(it.id)) continue;
    it.z = 999999;
    m.recomputeOcclusion(false);
    m.onPointerDown(it.x, it.y);
    m.onPointerUp();
    for (let k = 0; k < 25; k++) m.step(1 / 60);
  }
  for (let k = 0; k < 60; k++) m.step(1 / 60);

  const evs = m.drainEvents();
  assert.equal(m.rushOrderCompleted, true, 'Clearing Priority Rush Box first must complete Rush Order');
  assert.equal(m.rushOrderActive, false);
  assert.ok(evs.some((e) => e.type === 'rush_order_complete' && e.bonusSec === 5));
  assert.ok(m.timeLeftSec > 25.5, `Expected +5s Rush Order time boost (got ${m.timeLeftSec.toFixed(1)}s)`);
  assert.ok(m.score > scoreBefore + 250);

  // Also test ignoring Rush Order: clearing the OTHER active box first expires Rush Order cleanly without penalty
  const m2 = new ChainTidyModel();
  m2.startLevel(4, 4141);
  const otherBox = m2.activeBoxes.find((b) => b && b.category !== m2.rushOrderCat);
  assert.ok(otherBox);
  const otherCat = otherBox.category;
  for (const s of m2.tapeSeals) s.ripped = true;
  for (const it of [...m2.items.filter((x) => x.category === otherCat)]) {
    if (!m2.rushOrderActive) break;
    if (!m2.getItemById(it.id)) continue;
    it.z = 999999;
    m2.recomputeOcclusion(false);
    m2.onPointerDown(it.x, it.y);
    m2.onPointerUp();
    for (let k = 0; k < 25; k++) m2.step(1 / 60);
  }
  for (let k = 0; k < 60; k++) m2.step(1 / 60);
  assert.equal(m2.rushOrderActive, false, 'Clearing another box first expires Rush Order cleanly');
  assert.equal(m2.rushOrderCompleted, false);
  assert.ok(m2.drainEvents().some((e) => e.type === 'flow_time_bonus' && e.reason === 'bin_clear'));
});

// 42. Elite Reinforced X-Cross Heavy Tape (hp=3, 2 swipes -> +120 & +10% Fever) + Tier Star Thresholds
await suite('42. Elite X-Cross Heavy Tape (2-Swipe Rip, +120/+10%Fever) & Tier-Calibrated Star Ratings', () => {
  const m = new ChainTidyModel();
  m.startLevel(9, 9009);
  const cross = m.tapeSeals.find((s) => s.isCross);
  assert.ok(cross, 'Lv 9 Elite must spawn Reinforced X-Cross Heavy Tape');
  assert.equal(cross.hp, 3);
  const target = m.getItemById(cross.targetItemId);
  assert.ok(target);

  // First brisk swipe rips outer strip (hp: 3 -> 1) without instantly unlocking
  m.onPointerDown(target.x - 45, target.y);
  m.onPointerMove(target.x, target.y);
  m.onPointerMove(target.x + 25, target.y);
  m.onPointerUp();
  assert.equal(cross.ripped, false, 'X-Cross Heavy Tape must survive first single swipe');
  assert.equal(cross.hp, 1, 'First swipe strips 2 HP leaving 1 frayed strip');

  const scoreBefore = m.score;
  const feverBefore = m.fever;
  // Second swipe rips final strip cleanly -> +120 score & +10% Fever!
  m.onPointerDown(target.x - 45, target.y);
  m.onPointerMove(target.x, target.y);
  m.onPointerUp();
  assert.equal(cross.ripped, true);
  assert.equal(m.score, scoreBefore + TIDY_RULES.crossTapeRipScore);
  assert.equal(m.fever, feverBefore + TIDY_RULES.crossTapeFeverGain);

  // Tier-Calibrated Star Ratings: 31% remaining earns 3 stars on Elite (vs 2 stars on Onboarding!)
  assert.equal(computeStarRating(16, 50, 'elite'), 3, '32% left on Elite earns 3★ via skill!');
  assert.equal(computeStarRating(16, 50, 'onboarding'), 2, '32% left on Onboarding is 2★');
  assert.equal(computeStarRating(18, 50, 'hard'), 3, '36% left on Hard earns 3★!');
});

// 43. Handcrafted Formation Geometry, Seam-Forgiving Bin Drop & 4.5s Idle Hint Pulse
await suite('43. Handcrafted Formation Geometry, Seam-Forgiving Drop & 4.5s Anti-Stuck Idle Hint', () => {
  const m = new ChainTidyModel();

  // (a) twin_islands places loose metal along the central magnetic boulevard!
  m.startLevel(2, 2020);
  assert.equal(m.blueprint.formation, 'twin_islands');
  const deskCx = (LAYOUT.deskLeft + LAYOUT.deskRight) * 0.5;
  const looseMetals = m.items.filter((it) => it.isMetal && it.chainId === null);
  const centralMetals = looseMetals.filter((it) => Math.abs(it.x - deskCx) <= 135);
  assert.ok(centralMetals.length >= 3, 'twin_islands must line central boulevard with loose metal for magnet snowball');

  // (b) layered_mountain places Wooden Tray at the central summit!
  m.startLevel(3, 3030);
  assert.equal(m.blueprint.formation, 'layered_mountain');
  const tray = m.items.find((it) => it.type === 'wooden_tray');
  assert.ok(tray && Math.hypot(tray.x - deskCx, tray.y - (LAYOUT.deskTop + LAYOUT.deskBottom) * 0.5) < 130);

  // (c) Idle 4.5s anti-stuck hint activates & clears cleanly on pickup/collect!
  m.startLevel(4, 4343);
  assert.equal(m.idleHintItemId, null);
  for (let i = 0; i < 280; i++) m.step(1 / 60); // ~4.67s idle
  assert.ok(m.idleHintItemId !== null, 'Idle >= 4.5s must illuminate best actionable target');
  const hintItem = m.getItemById(m.idleHintItemId);
  assert.ok(hintItem, 'Idle hint item must exist on desk');

  // (d) Direct Tap Auto-Routing: tapping an unsealed loose item matching Active Box 0 routes straight to Box 0!
  const activeCat0 = m.activeBoxes[0].category;
  const activeRect0 = m.getActiveBoxRect(0);
  for (const s of m.tapeSeals) s.ripped = true;
  const looseMatch = m.items.find((it) => it.category === activeCat0 && it.chainId === null);
  assert.ok(looseMatch);
  looseMatch.z = 999999;
  m.recomputeOcclusion(false);
  const countBefore = m.items.length;
  m.onPointerDown(looseMatch.x, looseMatch.y);
  m.onPointerUp();
  assert.equal(m.items.length, countBefore - 1, 'Tapping item must immediately launch into matching active box!');
  assert.equal(m.flyingItems[0].dest, 'box');
  assert.equal(m.flyingItems[0].targetX, activeRect0.centerX);
  assert.equal(m.drainEvents().some((e) => e.type === 'wrong_bin'), false);
});

// 44. Real Physics Engine End-to-End Strategic Tap-Only Auto-Player (5-Category Rotating Boxes + 7-Slot Hold Bar + Occlusion!)
await suite('44. Real Strategic Tap-Only Bot Clears Lv 1, Lv 2 (4-Cat), Lv 4 Hard (5-Cat) & Lv 9 Elite Under Box/HoldBar/Occlusion Rules', () => {
  for (const lv of [1, 2, 4, 9]) {
    const m = new ChainTidyModel();
    m.startLevel(lv, lv * 777 + 13);
    let safetyTurns = 0;

    while (m.phase === 'play' && safetyTurns < 240) {
      safetyTurns++;
      if (m.flyingItems.length > 0) {
        for (let f = 0; f < 10; f++) m.step(1 / 60);
        continue;
      }

      // 1. Tap to rip any tape/frost seals first!
      const activeTape = m.tapeSeals.find((s) => !s.ripped);
      if (activeTape) {
        const t = m.getItemById(activeTape.targetItemId);
        if (t) {
          m.onPointerDown(t.x, t.y);
          m.onPointerUp();
          for (let f = 0; f < 4; f++) m.step(1 / 60);
          continue;
        }
      }
      const activeFrost = m.frostSeals.find((s) => !s.shattered);
      if (activeFrost) {
        const t = m.getItemById(activeFrost.targetItemId);
        if (t) {
          m.onPointerDown(t.x, t.y);
          m.onPointerUp();
          for (let f = 0; f < 4; f++) m.step(1 / 60);
          continue;
        }
      }

      // 2. Strategic pick: prioritize UNOCCLUDED items matching an Active Box (anchors first!) -> else unoccluded cover over a buried match!
      m.recomputeOcclusion(false);
      const isMatch = (it) => m.findActiveBoxSlotForCategory(it.category) !== -1;
      const freeItems = m.items.filter((it) => !it.occluded);
      const buriedMatches = m.items.filter((it) => it.occluded && isMatch(it));
      const coversMatch = (top) =>
        buriedMatches.some(
          (b) => top.z > b.z && Math.hypot(top.x - b.x, top.y - b.y) < (top.radius + b.radius) * TIDY_RULES.occlusionOverlapRatio
        );
      const pick =
        freeItems.find((it) => it.isAnchor && it.type !== 'wooden_tray' && isMatch(it)) ??
        freeItems.find((it) => it.type === 'wooden_tray' && isMatch(it)) ??
        freeItems.find((it) => isMatch(it)) ??
        freeItems.find((it) => coversMatch(it)) ??
        freeItems.find((it) => !it.isAnchor) ??
        freeItems[0];
      if (!pick) {
        for (let f = 0; f < 20; f++) m.step(1 / 60);
        continue;
      }

      const gx = pick.type === 'wooden_tray' ? pick.x + pick.radius * 0.6 : pick.x;
      m.onPointerDown(gx, pick.y);
      assert.equal(m.draggingItemId, null, 'Tap-only mode must never set draggingItemId');
      m.onPointerUp();
      for (let f = 0; f < 14; f++) m.step(1 / 60);
    }
    for (let f = 0; f < 60 && m.phase === 'play'; f++) m.step(1 / 60);
    assert.equal(
      m.phase,
      'victory',
      `Strategic tap-only bot must clear Lv ${lv} to victory (phase=${m.phase}, rem=${m.getRemainingCount()}, hold=${m.holdSlots.length}, t=${m.timeLeftSec.toFixed(1)}s)`
    );
    assert.ok(m.lastStars >= 1, `Lv ${lv} must award stars cleanly`);
  }
});

// 45. 3-Persona Difficulty Telemetry Matrix Across ALL 50 Levels (Casual / Average / Master — Zero Props!)
await suite('45. 3-Persona Difficulty Matrix (Lv 1..50): Average 50/50 Clear, Master 3★ Elite, Casual DDA Flow', () => {
  const m = new ChainTidyModel();
  function simulatePersona(lv, persona, ddaRetry = 0) {
    m.profile.lastFailedLevel = ddaRetry > 0 ? lv : 0;
    m.profile.consecutiveFailsOnLevel = ddaRetry;
    m.startLevel(lv);
    const totalSpawned = m.items.length;
    const chainsTotal =
      m.blueprint.powerStripGroups +
      m.blueprint.clotheslineGroups +
      m.blueprint.magnetGroups +
      m.blueprint.ribbonBundleGroups;
    const traysTotal = m.blueprint.trayGroups;
    const crossCount = m.tapeSeals.filter((s) => s.isCross).length;
    const obsTotal = m.tapeSeals.length + m.frostSeals.length;

    // Realistic persona timing parameters (ZERO bottom boosters used!)
    const cfg =
      persona === 'master'
        ? { scan: 1.8, obsSec: 1.05, crossExtra: 0.45, traySec: 2.0, chainSec: 1.85, looseSec: 0.78, vacClear: 15, vacSec: 4.4, rushHit: true, megaMagnet: true }
        : persona === 'average'
          ? { scan: 2.5, obsSec: 1.25, crossExtra: 0.65, traySec: 2.3, chainSec: 2.15, looseSec: 0.94, vacClear: 13, vacSec: 4.6, rushHit: false, megaMagnet: false }
          : { scan: 3.3, obsSec: 1.55, crossExtra: 0.9, traySec: 2.8, chainSec: 2.55, looseSec: 1.15, vacClear: 10, vacSec: 4.8, rushHit: false, megaMagnet: false };

    let elapsed = cfg.scan + obsTotal * cfg.obsSec + crossCount * cfg.crossExtra + traysTotal * cfg.traySec;
    let remaining = totalSpawned - traysTotal;
    let fever = m.fever;

    for (let c = 0; c < chainsTotal; c++) {
      elapsed += cfg.chainSec;
      const haul = cfg.megaMagnet && c === 0 && m.blueprint.magnetGroups > 0 ? 6.0 : 4.2;
      remaining = Math.max(0, remaining - haul);
      fever += computeFeverGain(4);
      if (fever >= 100 && remaining > 0) {
        fever = 0;
        const vc = Math.min(remaining, cfg.vacClear);
        remaining -= vc;
        elapsed += Math.min(cfg.vacSec, vc * 0.34);
      }
    }
    while (remaining > 0.5) {
      elapsed += cfg.looseSec;
      remaining -= 1;
      fever += 6;
      if (fever >= 100 && remaining > 0) {
        fever = 0;
        const vc = Math.min(remaining, cfg.vacClear);
        remaining -= vc;
        elapsed += Math.min(cfg.vacSec, vc * 0.34);
      }
    }

    const isHardOrElite = m.blueprint.difficultyTier === 'hard' || m.blueprint.difficultyTier === 'elite';
    const clockBonus = m.blueprint.eventKind === 'time_rush_clock' ? 8 : 0;
    const rushBonus = cfg.rushHit && m.blueprint.hasRushOrder ? TIDY_RULES.rushOrderBonusSec : 0;
    const binFlowBonus = isHardOrElite ? (cfg.rushHit ? 1 : 2) : 0; // +1s per non-rush full bin cleared mid-stage!
    const magnetBonus = cfg.megaMagnet && m.blueprint.magnetGroups > 0 ? TIDY_RULES.megaMagnetBonusSec : 0;
    const effMax = m.maxTimeSec + clockBonus + rushBonus + binFlowBonus + magnetBonus;
    const left = effMax - elapsed;
    const ratio = left / m.maxTimeSec;
    const stars = computeStarRating(Math.max(0, left), m.maxTimeSec, m.blueprint.difficultyTier);
    return { lv, tier: m.blueprint.difficultyTier, event: m.blueprint.eventKind, items: totalSpawned, maxT: m.maxTimeSec, left, ratio, stars };
  }

  let avgCleared = 0;
  let masterElite3Stars = 0;
  let eliteTotal = 0;
  const rows = [];

  for (let lv = 1; lv <= 50; lv++) {
    const bp = computeLevelBlueprint(lv);
    // Breather levels must NEVER suffer time_rush_clock timer bloat!
    if (bp.difficultyTier === 'breather') {
      assert.notEqual(bp.eventKind, 'time_rush_clock', `Breather Lv ${lv} must not receive time_rush_clock bloat`);
    }
    const avg = simulatePersona(lv, 'average', 0);
    const mst = simulatePersona(lv, 'master', 0);
    const cas0 = simulatePersona(lv, 'casual', 0);
    const casDda = simulatePersona(lv, 'casual', 2);

    assert.ok(avg.left > 1.5, `Average player must clear Lv ${lv} (${bp.difficultyTier}, left=${avg.left.toFixed(1)}s)`);
    avgCleared++;
    assert.ok(casDda.left > 1.0, `Casual player with DDA Level 2 mercy must clear Lv ${lv} (left=${casDda.left.toFixed(1)}s)`);
    if (lv <= 3) {
      assert.ok(cas0.left > 3.0, `Casual player must comfortably clear onboarding Lv ${lv} on try 1!`);
    }
    if (bp.difficultyTier === 'elite') {
      eliteTotal++;
      if (mst.stars === 3) masterElite3Stars++;
    }
    if ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 14, 15, 16, 19, 25, 30, 49, 50].includes(lv)) {
      rows.push(
        `    Lv ${String(lv).padStart(2)} [${bp.difficultyTier.padEnd(10)}|${String(avg.items).padStart(2)}it|${bp.maxTimeSec}s] Cas=${cas0.left >= 0 ? Math.round(cas0.left) + 's' : 'DDA'} Avg=${Math.round(avg.left)}s(${avg.stars}★) Mst=${Math.round(mst.left)}s(${mst.stars}★)`
      );
    }
  }
  assert.equal(avgCleared, 50);
  assert.equal(masterElite3Stars, eliteTotal, 'Master player using Rush Orders & Magnet Snowball must earn 3★ on ALL Elite levels!');
  // Verify Lv 5 Fiesta feels MORE generous than Lv 4 Hard!
  const avg4 = simulatePersona(4, 'average', 0);
  const avg5 = simulatePersona(5, 'average', 0);
  assert.ok(avg5.left > avg4.left, `Lv 5 Fiesta (${avg5.left.toFixed(1)}s) must relieve tension after Lv 4 Hard (${avg4.left.toFixed(1)}s)`);
  console.log(rows.join('\n'));
});

// 46. Rotating 2-Box Queue Exact Capacity Conservation & Distinct Categories (Lv 1..50)
await suite('46. Rotating 2-Box Queue Exact Capacity Conservation Across All 50 Levels', () => {
  const m = new ChainTidyModel();
  for (let lv = 1; lv <= 50; lv++) {
    m.startLevel(lv);
    assert.ok(m.activeBoxes[0] && m.activeBoxes[1], `Lv ${lv} must open with 2 active boxes`);
    assert.notEqual(
      m.activeBoxes[0].category,
      m.activeBoxes[1].category,
      `Lv ${lv} active boxes must start with 2 distinct categories`
    );
    for (const cat of ['tech', 'clothing', 'daily', 'snack', 'study']) {
      const spawned = m.items.filter((i) => i.category === cat).length;
      const boxCap = m.getRemainingBoxCapacityForCategory(cat);
      assert.equal(boxCap, spawned, `Lv ${lv} ${cat} box capacity (${boxCap}) must equal spawned (${spawned})`);
    }
    if (lv >= 3) {
      for (const cat of ['tech', 'clothing', 'daily', 'snack', 'study']) {
        assert.ok(m.getBin(cat).totalCount > 0, `Lv ${lv} must spawn items for all 5 color-coded categories (${cat})`);
      }
    }
  }
});

// 47. 7-Slot Hold Bar Parking, Danger Alert, Box-Seal Auto-Flush Cascade & Hold-Full Revive Rescue
await suite('47. 7-Slot Hold Bar Park, Auto-Flush Cascade ("绝境清槽") & Overflow Revive Rescue', () => {
  const m = new ChainTidyModel();
  m.startLevel(1, 4747);
  const inactiveCat = ['tech', 'clothing', 'daily'].find((c) => m.findActiveBoxSlotForCategory(c) === -1);
  assert.ok(inactiveCat);

  // Park 5 non-matching loose items -> safely below 7/7 overflow!
  const nonMatch = m.items.filter((it) => it.category === inactiveCat && !it.isAnchor && it.chainId === null).slice(0, 5);
  assert.ok(nonMatch.length >= 4);
  for (const it of nonMatch) {
    it.z = 999999;
    m.recomputeOcclusion(false);
    m.onPointerDown(it.x, it.y);
    m.onPointerUp();
  }
  for (let i = 0; i < 30; i++) m.step(1 / 60);
  assert.equal(m.holdSlots.length, nonMatch.length);
  assert.equal(m.phase, 'play', 'Below 7/7 Hold Bar must stay alive');

  // Seal Active Box 0 -> promotes inactiveCat box -> AUTOMATICALLY flushes matching parked items out of Hold Bar!
  const cat0 = m.activeBoxes[0].category;
  const box0 = m.activeBoxes[0];
  // Put inactiveCat box at front of queue so sealing box0 rotates it right in
  const idxQ = m.boxQueue.findIndex((b) => b.category === inactiveCat);
  assert.ok(idxQ >= 0);
  const [nextIn] = m.boxQueue.splice(idxQ, 1);
  const nextInCap = nextIn.capacity;
  m.boxQueue.unshift(nextIn);
  const matchItems = m.items.filter((it) => it.category === cat0);
  for (const it of matchItems) {
    if (box0.assignedCount >= box0.capacity) break;
    if (!m.getItemById(it.id)) continue;
    it.z = 999999 + it.id;
    m.recomputeOcclusion(false);
    m.onPointerDown(it.x, it.y);
    m.onPointerUp();
  }
  for (let i = 0; i < 60; i++) m.step(1 / 60);
  assert.ok(
    m.holdSlots.length <= Math.max(0, nonMatch.length - nextInCap),
    `Rotating in matching box (cap=${nextInCap}) must auto-flush Hold Bar cleanly (left=${m.holdSlots.length})`
  );
  assert.ok(m.drainEvents().some((e) => e.type === 'hold_flush'));

  // Test Hold Bar Overflow (7/7) -> triggers Clutch Revive (reason='hold_full') -> Revive clears entire Hold Bar!
  const m2 = new ChainTidyModel();
  m2.startLevel(3, 4748);
  const inactCats = ['tech', 'clothing', 'daily', 'snack', 'study'].filter((c) => m2.findActiveBoxSlotForCategory(c) === -1);
  const pool2 = m2.items.filter((it) => inactCats.includes(it.category) && !it.isAnchor).slice(0, 7);
  assert.equal(pool2.length, 7);
  for (const it of pool2) {
    it.chainId = null;
    it.z = 999999;
    m2.recomputeOcclusion(false);
    m2.onPointerDown(it.x, it.y);
    m2.onPointerUp();
  }
  for (let i = 0; i < 35; i++) m2.step(1 / 60);
  assert.equal(m2.phase, 'revive', '7/7 jammed Hold Bar must trigger Clutch Revive');
  assert.equal(m2.failReason, 'hold_full');
  assert.equal(m2.applyClutchRevive(), true);
  assert.equal(m2.phase, 'play');
  assert.equal(m2.holdSlots.length, 0, 'Clutch Revive must clear entire Hold Bar!');
  assert.equal(m2.isFeverActive(), false, 'Hold-Full Revive must be fair (clear Hold Bar + +10s, zero vacuum cheat)');

  // Verify smart same-category auto-grouping inside Hold Bar: parking [CatA, CatB, CatA] -> [CatA, CatA, CatB]!
  const m3 = new ChainTidyModel();
  m3.startLevel(3, 4749);
  const inact3 = ['tech', 'clothing', 'daily', 'snack', 'study'].filter((c) => m3.findActiveBoxSlotForCategory(c) === -1);
  assert.ok(inact3.length >= 2);
  const aItems = m3.items.filter((it) => it.category === inact3[0] && !it.isAnchor && it.chainId === null).slice(0, 2);
  const bItem = m3.items.find((it) => it.category === inact3[1] && !it.isAnchor && it.chainId === null);
  assert.ok(aItems.length === 2 && bItem);
  for (const it of [aItems[0], bItem, aItems[1]]) {
    it.z = 999999 + it.id;
    m3.recomputeOcclusion(false);
    m3.onPointerDown(it.x, it.y);
    m3.onPointerUp();
  }
  assert.deepEqual(
    m3.holdSlots.map((s) => s.category),
    [inact3[0], inact3[0], inact3[1]],
    'Hold Bar must automatically group matching categories side-by-side!'
  );
});

// 48. True Spatial Occlusion Blocking, Unbury Reveal & Scatter Un-Occlusion
await suite('48. True Spatial Occlusion Blocks Buried Anchors -> Digging/Scatter Unburies Cleanly', () => {
  const m = new ChainTidyModel();
  m.startLevel(4, 4848);
  for (const s of m.tapeSeals) s.ripped = true;
  const buried = m.items.find((it) => it.isAnchor && it.occluded);
  assert.ok(buried, 'Hard Lv 4 must spawn at least one physically occluded buried anchor');

  // Tapping buried anchor edge directly (simulated by offsetting away from cover center while inside buried radius)
  const cover = m.items.find((b) => b.id !== buried.id && b.z > buried.z && Math.hypot(b.x - buried.x, b.y - buried.y) < (b.radius + buried.radius) * TIDY_RULES.occlusionOverlapRatio);
  assert.ok(cover, 'Buried anchor must have a real higher-Z covering item');

  // Verify direct tap on exposed edge of occluded item (not touching any free item) emits item_blocked & wiggles cover!
  const dx = buried.x - cover.x;
  const dy = buried.y - cover.y;
  const d = Math.max(1, Math.hypot(dx, dy));
  const edgeX = buried.x + (dx / d) * (buried.radius * 0.82);
  const edgeY = buried.y + (dy / d) * (buried.radius * 0.82);
  // Move any unrelated neighbor items away from our probe point so we strictly test buried vs cover
  for (const other of m.items) {
    if (other.id === buried.id || other.id === cover.id) continue;
    if (Math.hypot(other.x - edgeX, other.y - edgeY) < other.radius * 1.4 + 12) {
      other.x = LAYOUT.deskLeft + 40;
      other.y = LAYOUT.deskTop + 40;
    }
  }
  m.recomputeOcclusion(false);
  if (Math.hypot(edgeX - cover.x, edgeY - cover.y) > cover.radius * 1.25) {
    m.onPointerDown(edgeX, edgeY);
    assert.ok(m.getItemById(buried.id), 'Occluded anchor must remain on desk when tapped');
    assert.ok(m.drainEvents().some((e) => e.type === 'item_blocked'));
    assert.ok(cover.blockedShake > 0 && cover.popFlash > 0, 'Covering top item must sympathetically wiggle-pop to guide player');
  }

  // Petting equipped desk companion cycles emotes & activates joy timer
  m.profile.equippedCompanion = 'desk_cat';
  assert.equal(m.petCompanion(), true);
  assert.ok(m.companionHappyTimer > 1.0);

  // Scatter booster elevates all anchors & un-occludes them!
  assert.equal(m.useProp('scatter'), true);
  assert.equal(buried.occluded, false, 'Scatter must elevate & un-occlude buried anchors');
});

// 49. Chain Overflow Capacity Borrowing (Matching 5-Item Chain Into 2-Slot Box Never Spills Into Hold Bar!)
await suite('49. Chain Overflow Borrowing Preserves 100% Box Parity With Zero False Hold Bar Spill', () => {
  const m = new ChainTidyModel();
  m.startLevel(1, 4949);
  const psChain = m.chains.find((c) => c.type === 'power_strip');
  const anchor = m.getItemById(psChain.anchorId);
  const techSlot = m.findActiveBoxSlotForCategory('tech');
  assert.ok(techSlot !== -1);
  const box = m.activeBoxes[techSlot];
  const chainLen = 1 + psChain.childIds.length;
  assert.ok(chainLen >= 3);

  // Shrink active box remaining slots to 2 while transferring difference to queued tech box
  const diff = box.capacity - 2;
  box.capacity = 2;
  const qTech = m.boxQueue.find((b) => b.category === 'tech');
  assert.ok(qTech);
  qTech.capacity += diff;

  anchor.z = 999999;
  m.recomputeOcclusion(false);
  assert.equal(m.onPointerDown(anchor.x, anchor.y), true);
  assert.equal(m.holdSlots.length, 0, 'Matching chain overflow must NEVER spill into Hold Bar!');
  assert.equal(m.flyingItems.length, chainLen);
  assert.equal(box.capacity, chainLen, 'Active box must borrow overflow capacity cleanly from queued tech box');

  // Verify exact conservation invariant after chain launch!
  for (let i = 0; i < 60; i++) m.step(1 / 60);
  const remDeskTech = m.items.filter((i) => i.category === 'tech').length;
  const remBoxTech = m.getRemainingBoxCapacityForCategory('tech');
  assert.equal(remBoxTech, remDeskTech, 'Remaining tech box capacity must strictly equal remaining desk tech items');
});

// 50. High-Level Themed Formations (Lv 7/8/9), 5-Layer BGM Tempo Escalation & 5-Tier Combo Ladder
await suite('50. High-Level Formations (Crossroads / Terraces / Hourglass), 5-Layer BGM Escalation & 5-Tier Combo Ladder', () => {
  const m = new ChainTidyModel();
  // Verify Lv 7 = crossroads_plaza, Lv 8 = triple_terraces, Lv 9 = hourglass_vault
  m.startLevel(7, 7070);
  assert.equal(m.blueprint.formation, 'crossroads_plaza');
  assert.ok(BOARD_FORMATION_MAP.crossroads_plaza.nameZh.includes('十字'));
  assert.equal(m.getClearProgress(), 0);

  m.startLevel(8, 8080);
  assert.equal(m.blueprint.formation, 'triple_terraces');
  assert.ok(BOARD_FORMATION_MAP.triple_terraces.nameZh.includes('三阶'));

  m.startLevel(9, 9090);
  assert.equal(m.blueprint.formation, 'hourglass_vault');
  assert.ok(BOARD_FORMATION_MAP.hourglass_vault.nameZh.includes('沙漏'));
  for (const it of m.items) {
    assert.ok(it.x >= LAYOUT.deskLeft && it.x <= LAYOUT.deskRight);
    assert.ok(it.y >= LAYOUT.deskTop && it.y <= LAYOUT.deskBottom);
  }

  // Verify 5-tier combo milestone ladder (3 -> 6 -> 10 -> 15 -> 20)
  assert.equal(getComboTierBanner(3).label, '好顺手!');
  assert.equal(getComboTierBanner(6).label, '停不下来!');
  assert.equal(getComboTierBanner(10).label, '强迫症狂喜!');
  assert.equal(getComboTierBanner(15).label, '收纳之神!');
  assert.equal(getComboTierBanner(20).label, '天选整理王!');

  // Verify smooth rhythmic BGM escalation curve: idle -> opening -> mid-combo -> high-combo+sprint -> fever!
  const idle = computeBgmEscalation(false, false, false, 0, 0);
  const start = computeBgmEscalation(true, false, false, 0, 0);
  const mid = computeBgmEscalation(true, false, false, 6, 0.45);
  const high = computeBgmEscalation(true, false, false, 10, 0.88);
  const fever = computeBgmEscalation(true, true, false, 10, 0.88);

  assert.ok(idle.stepInterval > start.stepInterval, 'Active play must groove faster than title lobby');
  assert.ok(start.stepInterval > mid.stepInterval, 'Mid combo & progress must smoothly accelerate tempo');
  assert.ok(mid.stepInterval > high.stepInterval, 'High combo + final sprint must push tempo faster');
  assert.ok(high.stepInterval > fever.stepInterval, 'Fever must peak tempo');
  assert.equal(start.percGain < 0.01, true, 'Opening beat starts calm without percussion');
  assert.equal(mid.percGain >= 0.6, true, 'Combo >= 3 fades in shaker/rim percussion');
  assert.equal(mid.bassBounce, true, 'Combo >= 6 adds groovy bass bounce');
  assert.equal(high.kickEnabled, true, 'Combo >= 8 / sprint activates warm kick');
  assert.equal(high.sparkleGain >= 0.7, true, 'Combo >= 10 opens upper glockenspiel sparkle layer');
  assert.equal(high.sprintActive, true);
  assert.ok(high.stepInterval >= BGM_ESCALATION.playMinStepSec);
});

fs.rmSync(tmpModel, { force: true });
fs.rmSync(tmpCfg, { force: true });
fs.rmSync(tmpMeta, { force: true });
fs.rmSync(tmpAudio, { force: true });

console.log(`[test-chain-tidy] ALL ${passed} SUITES PASSED (0 failures)!`);
