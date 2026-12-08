#!/usr/bin/env node
/**
 * Comprehensive 16-Suite Deterministic Verification & Commercial Balance Suite
 * for 《星穹魔塔 / Arcane Spire: Idle Defense》 v2.0 (`projects/sb-mage-tower`).
 *
 * Covers:
 *   1. Catalog integrity (4 Worlds, 18 Upgrades, 12 Workshop, 12 Skills, 16 Runes, 8 Labs, 30 Boons,
 *      6 Evolutions, 6 Mage Skins, 4 Spire Skins, 16 Achievements, 15 Free Season Tiers, Drop Disclosure)
 *   2. Core combat, wave clearing, gold upgrades, auto-skills, roguelite boons & reroll, active ults
 *   3. Boss spawn, Phase 2 enrage, Boss Kill Gems, Leaderboard & Voluntary 2x Souls IAA idempotency
 *   4. P0 Fix #1: Thorns x Lifesteal anti-exploit & melee-only Boss damage cap
 *   5. P0 Fix #2: Commercial pacing invariant (Run 1 Rookie hits Wave 4-9 wall, NOT Wave 45 immortality!)
 *   6. P0 Fix #3: Wave-boundary mid-run checkpoint export & exact restore
 *   7. P0 Fix #4: Safe anti-rollback cloud merge & backward clock-tamper defense
 *   8. Permanent Workshop (12), 3-Column Skill Tree gates, Lab discounts & World unlocking
 *   9. 16 Runes Gacha, Hard Pity (10 Rare+ / 30 Epic), 3 Loadout Presets & Enemy Balance Rune
 *  10. Real-Time Lab Queue (8 Labs), Assistant Slot, IAA 2h Speedup, Quests, Skins & S1 Free 15-Tier Pass
 *  11. 10 Enemy Archetypes (Bomber explode, Priest shield, Slime split, Siege ranged, Treasure gem drop)
 *  12. 4 World Hazards & 4 Boss Archetypes (Sandstorm, Scorpion, Frost Cryo Armor burn melt, Void Obelisks)
 *  13. 6 Super-Weapon Evolutions & Auto-Buy AI Engine
 *  14. Daily Seed Challenge determinism & Boss Rush 4-Boss victory
 *  15. Last-Stand Guts protection, Voluntary Revive & Daily IAA Frequency Caps
 *  16. Active Tactical Suite (Target Priority, Mana Shrines, Tap-Smite Guard Break, 4Hz Silent Burn, Thermal Shatter)
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, loadEsbuild, makeTempMjsPath } from './env.mjs';

const esbuild = loadEsbuild();

async function loadTsModule(relPath, outName) {
  const out = makeTempMjsPath(outName);
  try {
    await esbuild.build({
      entryPoints: [path.join(ROOT, relPath)],
      outfile: out,
      bundle: true,
      format: 'esm',
      target: 'es2020',
    });
    return await import(`${pathToFileURL(out).href}?t=${Date.now()}`);
  } finally {
    fs.rmSync(out, { force: true });
  }
}

function makeDetRng(seedInit = 42) {
  let seed = seedInit;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function makeTestEnemy(overrides) {
  return {
    id: 9000,
    kind: 'golem',
    x: 2.0,
    z: 0,
    prevX: 2.0,
    prevZ: 0,
    vx: 0,
    vz: 0,
    yawRad: -Math.PI * 0.5,
    hp: 1000,
    maxHp: 1000,
    shieldHp: 0,
    speed: 1.0,
    damage: 10,
    radius: 0.9,
    attackRange: 2.6,
    attackCd: 1.0,
    attackTimer: 0.01,
    attackWindup: 0,
    specialTimer: 1.0,
    goldReward: 10,
    soulReward: 2,
    flashTimer: 0,
    hitSquash: 0,
    chillTimer: 0,
    burnTimer: 0,
    orbHitCd: 0,
    phase2: false,
    elite: false,
    bossSlamCounter: 0,
    bossSlamWindup: 0,
    alive: true,
    wobblePhase: 0,
    ...overrides,
  };
}

const cfg = await loadTsModule('projects/sb-mage-tower/src/game/MageTowerConfig.ts', 'test_mt_cfg_v2');
const mod = await loadTsModule('projects/sb-mage-tower/src/game/MageTowerModel.ts', 'test_mt_mod_v2');

const {
  createDefaultMtProfile,
  canUpgradeSkill,
  getSkillSoulCost,
  getWorkshopSoulCost,
  isWorldUnlocked,
  getAdRemainingToday,
  consumeAdQuota,
  MT_WORLDS,
  MT_UPGRADES,
  MT_WORKSHOP,
  MT_SKILLS,
  MT_RUNES,
  MT_LABS,
  MT_BOONS,
  MT_EVOLUTIONS,
  MT_SKINS,
  MT_SPIRE_SKINS,
  MT_ACHIEVEMENTS,
  MT_SEASON_TIERS,
  MT_RUNE_DROP_RATES,
  MT_AD_DAILY_CAPS,
  RUNE_PITY_RARE_CAP,
  RUNE_PITY_EPIC_CAP,
} = cfg;

const {
  MageTowerModel,
  MT_FIXED_DT,
  mergeProfilesSafely,
  upgradeWorkshopNode,
  upgradeSkillTreeNode,
  pullRunesGacha,
  switchRunePreset,
  toggleEquipRune,
  unlockNextRuneSlot,
  startLabResearch,
  speedUpLabJob,
  tickLabQueue,
  unlockLabAssistant,
  claimDailyQuest,
  claimSeasonTier,
  buyOrEquipSkin,
  buyOrEquipSpireSkin,
  computeOfflineSouls,
  buildBossLeaderboard,
} = mod;

// ============================================================================
// 1. Commercial Catalog & Compliance Integrity Checks
// ============================================================================
assert.equal(MT_WORLDS.length, 4, 'Should define 4 biomes/worlds');
assert.equal(MT_UPGRADES.length, 18, 'Should define 18 in-run upgrades (6 per tab)');
assert.equal(MT_WORKSHOP.length, 12, 'Should define 12 permanent Workshop upgrades');
assert.equal(MT_SKILLS.length, 12, 'Should define 12 skills across 3 columns');
assert.equal(MT_RUNES.length, 16, 'Should define 16 runes');
assert.equal(MT_LABS.length, 8, 'Should define 8 lab researches');
assert.equal(MT_BOONS.length, 30, 'Should define 30 roguelite boons');
assert.equal(MT_EVOLUTIONS.length, 6, 'Should define 6 Super-Weapon Evolutions');
assert.equal(MT_SKINS.length, 6, 'Should define 6 Mage skins');
assert.equal(MT_SPIRE_SKINS.length, 4, 'Should define 4 Spire skins');
assert.equal(MT_ACHIEVEMENTS.length, 16, 'Should define 16 achievements');
assert.equal(MT_SEASON_TIERS.length, 15, 'Should define 15 Free S1 Season Pass tiers');
assert.equal(
  Math.round((MT_RUNE_DROP_RATES.common + MT_RUNE_DROP_RATES.rare + MT_RUNE_DROP_RATES.epic) * 100),
  100,
  'Disclosed gacha probabilities must sum to 100%'
);
assert.equal(RUNE_PITY_RARE_CAP, 10);
assert.equal(RUNE_PITY_EPIC_CAP, 30);

// ============================================================================
// 2. Core Combat, Wave Clearing, Gold Upgrades, Auto-Skills, Boons & Reroll
// ============================================================================
{
  const rng = makeDetRng(101);
  const profile = createDefaultMtProfile(1_700_000_000_000);
  profile.skillLevels.flame_ring = 2;
  profile.skillLevels.sky_meteor = 2;
  profile.skillLevels.arcane_orbs = 2;
  profile.skillLevels.frost_dome = 2;

  const m = new MageTowerModel();
  m.startRun(profile, 0, rng);
  assert.equal(m.wave, 1);
  assert.ok(m.gold >= 28, 'Starting gold should be granted');
  assert.ok(m.orbs.length >= 2, 'Arcane Orbs skill should spawn rotating orbs');

  const prevDmg = m.stats.damage;
  assert.equal(m.buyUpgrade('damage', profile), 1);
  assert.ok(m.stats.damage > prevDmg, 'Buying damage upgrade must increase derived damage');

  let sawBoon = false;
  for (let i = 0; i < 60 * 35; i++) {
    m.step(MT_FIXED_DT, profile, rng);
    if (m.pendingBoons.length > 0) {
      assert.equal(m.pendingBoons.length, 3, 'Roguelite draft should present 3 boons');
      const roles = new Set(m.pendingBoons.map((b) => b.role));
      assert.equal(roles.size, 3, 'Draft must obey 1 amplify + 1 twist + 1 safety dealing rule');
      if (!sawBoon) {
        sawBoon = true;
        assert.equal(m.rerollPendingBoons(rng), true, 'Boon reroll should succeed');
        assert.equal(m.boonRerollsUsed, 1);
        assert.equal(m.pendingBoons.length, 3);
      }
      assert.equal(m.chooseBoon(m.pendingBoons[0].id, rng), true);
    }
    if (m.gold >= 25) {
      m.buyUpgrade('damage', profile);
      m.buyUpgrade('atkSpeed', profile);
    }
  }
  assert.ok(m.enemiesSlain >= 10, `Expected active auto-combat kills, got ${m.enemiesSlain}`);
  assert.ok(m.totalGoldEarned > 40, 'Kills and waves should generate Gold');
  assert.ok(m.soulsEarned > 0, 'Kills/waves should earn persistent Souls');

  assert.equal(m.castUltMeteor(rng), true, 'Q Meteor Storm should cast when off CD');
  assert.equal(m.castUltMeteor(rng), false, 'Q Meteor Storm must respect cooldown');
  const prevShield = m.shield;
  assert.equal(m.castUltFrost(), true, 'E Frost Aegis should cast and grant shield');
  assert.ok(m.shield > prevShield, 'Frost Aegis must grant shield HP');
}

// ============================================================================
// 3. Boss Spawn, Phase 2, Boss Kill Gems, Leaderboard & Voluntary 2x Souls
// ============================================================================
{
  const rng = makeDetRng(303);
  const profile = createDefaultMtProfile(1_700_000_000_000);
  profile.skillLevels.sky_meteor = 5;
  profile.runeLevels.rune_boss_hunter = 2;
  profile.equippedRunes = ['rune_damage', 'rune_boss_hunter'];

  const m = new MageTowerModel();
  m.startRun(profile, 0, rng);
  m.upgradeLevels.damage = 25;
  m.upgradeLevels.atkSpeed = 15;
  m.upgradeLevels.critChance = 15;
  m.markStatsDirty();

  m.wave = 5;
  m.waveTimer = 1.9;
  m.bossSpawnedThisWave = false;
  for (let i = 0; i < 60 * 18; i++) {
    m.step(MT_FIXED_DT, profile, rng);
    if (m.bossesSlain > 0) break;
  }
  assert.ok(m.bossesSlain >= 1, 'High-DPS tower should defeat Wave 5 Boss');
  assert.ok(m.gemsEarned >= 24, 'Boss kill + Boss Hunter rune should drop generous Gems');

  const summary = m.finishRun(profile);
  assert.equal(profile.totalBossKills, m.bossesSlain);
  assert.ok(profile.seasonXp >= summary.seasonXpEarned, 'Season XP should accumulate after run');
  const board = buildBossLeaderboard(profile);
  assert.ok(board.some((r) => r.isPlayer && r.bossKills === profile.totalBossKills));

  const beforeSouls = profile.souls;
  const bonus = m.applyAdDoubleSouls(profile);
  assert.ok(bonus > 0 && profile.souls === beforeSouls + bonus);
  assert.equal(m.applyAdDoubleSouls(profile), 0, '2x Souls reward must not double-trigger');
  assert.equal(summary.doubledByAd, true);
}

// ============================================================================
// 4. P0 Fix #1: Thorns x Lifesteal Anti-Exploit & Melee-Only Boss Cap
// ============================================================================
{
  const rng = makeDetRng(404);
  const profile = createDefaultMtProfile(1_700_000_000_000);
  const m = new MageTowerModel();
  m.startRun(profile, 0, rng);
  m.upgradeLevels.thorns = 25;
  m.upgradeLevels.lifesteal = 20;
  m.upgradeLevels.regen = 0;
  m.markStatsDirty();
  m.shield = 0;
  m.hp = Math.round(m.maxHp * 0.5);
  const hpBefore = m.hp;

  // Massive HP Boss hits tower once in melee: Thorns damage must be capped & MUST NOT heal tower via lifesteal!
  const giantBoss = makeTestEnemy({
    id: 4001,
    kind: 'boss',
    bossArchetype: 'behemoth',
    x: 1.8,
    z: 0,
    hp: 1_000_000,
    maxHp: 1_000_000,
    damage: 15,
    attackRange: 3.0,
    attackTimer: 0.005,
    attackCd: 5.0,
  });
  m.enemies.push(giantBoss);
  m.shootCooldown = 99;
  m.flameRingTimer = 99;
  m.skyMeteorTimer = 99;
  m.frostDomeTimer = 99;
  m.step(MT_FIXED_DT, profile, rng);

  const thornsDealt = 1_000_000 - giantBoss.hp;
  assert.ok(thornsDealt > 0, 'Melee hit should deal thorns damage');
  assert.ok(
    thornsDealt <= m.maxHp * 1.15 * m.stats.thornsCapMult + 2,
    `Thorns vs Boss must respect maxHp cap (${thornsDealt} vs cap ${m.maxHp * 1.15 * m.stats.thornsCapMult})`
  );
  assert.ok(m.hp <= hpBefore, `Thorns MUST NEVER trigger lifesteal heal! hpBefore=${hpBefore}, hpAfter=${m.hp}`);

  // Ranged enemy hitting tower via projectile must NOT take Thorns damage!
  m.enemies.length = 0;
  const caster = makeTestEnemy({
    id: 4002,
    kind: 'caster',
    x: 6.5,
    z: 0,
    hp: 500,
    maxHp: 500,
    damage: 12,
    attackRange: 7.5,
    attackTimer: 0.005,
    attackCd: 5.0,
  });
  m.enemies.push(caster);
  for (let i = 0; i < 45; i++) m.step(MT_FIXED_DT, profile, rng);
  assert.equal(caster.hp, 500, 'Ranged caster attack must NEVER take melee Thorns reflection');
}

// ============================================================================
// 5. P0 Fix #2: Commercial Pacing Invariant (Run 1 Rookie dies at Wave 4-9, NOT Wave 45!)
// ============================================================================
{
  const rng = makeDetRng(505);
  const profile = createDefaultMtProfile(1_700_000_000_000);
  profile.labLevels.lab_auto_buy = 1;
  profile.autoBuyEnabled = true;

  const m = new MageTowerModel();
  m.startRun(profile, 0, rng);
  for (let tick = 0; tick < 60 * 480; tick++) {
    m.step(MT_FIXED_DT, profile, rng);
    if (m.pendingBoons.length > 0) m.chooseBoon(m.pendingBoons[0].id, rng);
    if (m.ultMeteorCd <= 0 && m.enemies.length >= 3) m.castUltMeteor(rng);
    if (m.ultFrostCd <= 0 && m.hp < m.maxHp * 0.7) m.castUltFrost();
    if (m.awaitingRevive) {
      m.declineRevive(profile);
      break;
    }
    if (m.runOver) break;
  }
  assert.equal(m.runOver, true, 'Run 1 rookie must naturally finish (no immortality bug)');
  assert.ok(m.wave >= 4 && m.wave <= 10, `Run 1 W1 rookie must hit engaging Wave 4-10 wall, got Wave ${m.wave}`);
  assert.ok(m.soulsEarned >= 20, `Run 1 should award enough Souls for immediate meta loop, got ${m.soulsEarned}`);
}

// ============================================================================
// 6. P0 Fix #3: Wave-Boundary Mid-Run Checkpoint Export & Exact Restore
// ============================================================================
{
  const rng = makeDetRng(606);
  const profile = createDefaultMtProfile(1_700_000_000_000);
  profile.skillLevels.flame_ring = 2;
  const m1 = new MageTowerModel();
  m1.startRun(profile, 0, rng);
  m1.wave = 7;
  m1.gold = 345;
  m1.soulsEarned = 88;
  m1.gemsEarned = 24;
  m1.enemiesSlain = 123;
  m1.upgradeLevels.damage = 9;
  m1.upgradeLevels.maxHp = 5;
  m1.boonStacks.boon_solar_flare = 2;
  m1.evolutions = ['evo_solar_corona'];
  m1.reviveUsed = true;
  m1.speedMode = 2;
  m1.hp = 180;
  m1.shield = 60;

  const cp = m1.exportCheckpoint(1_700_000_123_000);
  assert.ok(cp !== null, 'Active run must export valid checkpoint');

  const m2 = new MageTowerModel();
  assert.equal(m2.restoreCheckpoint(cp, profile, rng), true);
  assert.equal(m2.wave, 7);
  assert.equal(m2.gold, 345);
  assert.equal(m2.soulsEarned, 88);
  assert.equal(m2.gemsEarned, 24);
  assert.equal(m2.enemiesSlain, 123);
  assert.equal(m2.upgradeLevels.damage, 9);
  assert.equal(m2.boonStacks.boon_solar_flare, 2);
  assert.deepEqual(m2.evolutions, ['evo_solar_corona']);
  assert.equal(m2.reviveUsed, true);
  assert.equal(m2.speedMode, 2);
  assert.equal(m2.hp, 180);
  assert.equal(m2.shield, 60);
}

// ============================================================================
// 7. P0 Fix #4: Safe Anti-Rollback Cloud Merge & Clock-Tamper Defense
// ============================================================================
{
  const t0 = 1_700_000_000_000;
  const cloudOlder = createDefaultMtProfile(t0);
  cloudOlder.souls = 500;
  cloudOlder.totalSoulsSpent = 0;
  cloudOlder.profileRevision = 5;

  // Player locally spent 480 Souls on Workshop -> fewer current souls (20), higher revision & totalSoulsSpent!
  const localNewer = structuredClone(cloudOlder);
  for (let i = 0; i < 6; i++) upgradeWorkshopNode(localNewer, 'ws_damage');
  assert.ok(localNewer.souls < cloudOlder.souls, 'Local spent souls so current balance is lower');
  assert.ok(localNewer.totalSoulsSpent > 0);
  assert.ok(localNewer.profileRevision > cloudOlder.profileRevision);

  const merged = mergeProfilesSafely(localNewer, cloudOlder);
  assert.equal(merged.profileRevision, localNewer.profileRevision, 'Cloud merge MUST NEVER roll back local Soul spend!');
  assert.equal(merged.workshopLevels.ws_damage, localNewer.workshopLevels.ws_damage);

  // Backward clock tamper defense
  const pClock = createDefaultMtProfile(t0);
  pClock.bestWaveByWorld[0] = 15;
  pClock.souls = 500;
  startLabResearch(pClock, 'lab_compound', t0);
  // Jump system clock 2 hours BACKWARD -> must NOT complete research or yield negative offline souls
  const doneBack = tickLabQueue(pClock, t0 - 7_200_000);
  assert.equal(doneBack.length, 0, 'Backward clock jump must not complete research');
  const offBack = computeOfflineSouls(pClock, t0 - 7_200_000);
  assert.equal(offBack.souls, 0, 'Backward clock jump must yield 0 offline souls');
}

// ============================================================================
// 8. Workshop (12), 3-Column Skill Tree Gates, Lab Discounts & World Unlocking
// ============================================================================
{
  const profile = createDefaultMtProfile(1_700_000_000_000);
  profile.souls = 2000;

  const wsCost0 = getWorkshopSoulCost(profile, 'ws_damage');
  assert.equal(upgradeWorkshopNode(profile, 'ws_damage').ok, true);
  assert.equal(profile.workshopLevels.ws_damage, 1);
  profile.labLevels.lab_workshop_disc = 4; // -16% Workshop cost
  const wsCostDisc = getWorkshopSoulCost(profile, 'ws_damage');
  profile.labLevels.lab_workshop_disc = 0;
  const wsCostNoDisc = getWorkshopSoulCost(profile, 'ws_damage');
  assert.ok(wsCostDisc < wsCostNoDisc && wsCost0 > 0, 'Lab workshop discount must lower Workshop cost');

  assert.equal(canUpgradeSkill(profile, 'arcane_orbs').ok, false, 'Tier gate 3 locks arcane_orbs initially');
  assert.equal(upgradeSkillTreeNode(profile, 'flame_ring').ok, true);
  assert.equal(upgradeSkillTreeNode(profile, 'sky_meteor').ok, true);
  assert.equal(canUpgradeSkill(profile, 'arcane_orbs').ok, true, '3 attack points unlock arcane_orbs');

  const costBeforeBargain = getSkillSoulCost(profile, 'arcane_orbs');
  profile.labLevels.lab_bargain = 4;
  assert.ok(getSkillSoulCost(profile, 'arcane_orbs') < costBeforeBargain);

  assert.equal(isWorldUnlocked(profile, 1), false);
  profile.bestWaveByWorld[0] = 8;
  assert.equal(isWorldUnlocked(profile, 1), true);
}

// ============================================================================
// 9. 16 Runes Gacha, Hard Pity (10 Rare+ / 30 Epic), 3 Loadout Presets & Enemy Balance
// ============================================================================
{
  // Force worst-case RNG (0.999 = always Common unless pity triggers!)
  const worstRng = () => 0.999;
  const profile = createDefaultMtProfile(1_700_000_000_000);
  profile.gems = 5000;

  let rareOrHigherIn10 = 0;
  for (let i = 0; i < 10; i++) {
    const r = pullRunesGacha(profile, 1, worstRng);
    assert.equal(r.ok, true);
    if (r.results[0].rarity === 'rare' || r.results[0].rarity === 'epic') rareOrHigherIn10++;
  }
  assert.ok(rareOrHigherIn10 >= 1, '10-pull Hard Pity must guarantee at least 1 Rare+ even with worst RNG');

  let epicIn30 = 0;
  for (let i = 0; i < 20; i++) {
    const r = pullRunesGacha(profile, 1, worstRng);
    if (r.results[0].rarity === 'epic') epicIn30++;
  }
  assert.ok(epicIn30 >= 1, '30-pull Hard Pity must guarantee at least 1 Epic even with worst RNG');

  // 3 Loadout Presets switching
  profile.runeLevels.rune_atkspd = 1;
  profile.runeLevels.rune_enemy_balance = 2;
  switchRunePreset(profile, 0);
  profile.equippedRunes = ['rune_damage'];
  switchRunePreset(profile, 1);
  profile.equippedRunes = ['rune_enemy_balance'];
  switchRunePreset(profile, 0);
  assert.deepEqual(profile.equippedRunes, ['rune_damage'], 'Preset 0 must preserve its rune loadout');
  switchRunePreset(profile, 1);
  assert.deepEqual(profile.equippedRunes, ['rune_enemy_balance'], 'Preset 1 must preserve its rune loadout');

  const slotRes = unlockNextRuneSlot(profile);
  assert.equal(slotRes.ok, true);
  assert.equal(profile.unlockedRuneSlots, 4);

  const m = new MageTowerModel();
  m.startRun(profile, 0, makeDetRng(777));
  assert.equal(m.stats.enemyCountMult, 1.35);
  assert.equal(toggleEquipRune(profile, 'rune_enemy_balance').equipped, false);
}

// ============================================================================
// 10. Real-Time Lab Queue (8), IAA 2h Speedup, Quests, Spire Skins & S1 Free Pass
// ============================================================================
{
  const t0 = 1_700_000_000_000;
  const profile = createDefaultMtProfile(t0);
  profile.souls = 2000;
  profile.gems = 1000;

  assert.equal(startLabResearch(profile, 'lab_compound', t0).ok, true);
  assert.equal(startLabResearch(profile, 'lab_auto_buy', t0).ok, false, 'Only 1 lab slot unlocked initially');
  assert.equal(unlockLabAssistant(profile).ok, true);
  assert.equal(startLabResearch(profile, 'lab_auto_buy', t0).ok, true);

  // Pure IAA 2h Speedup completes slot 0 immediately
  const sp = speedUpLabJob(profile, 0, t0);
  assert.equal(sp.ok, true);
  assert.ok(sp.completed.includes('lab_compound'), '2h IAA Speedup must instantly finish short Lv1 lab');
  assert.equal(profile.labLevels.lab_compound, 1);

  // Offline catch-up finishes slot 1 (`lab_auto_buy`)
  const done = tickLabQueue(profile, t0 + 300_000);
  assert.ok(done.includes('lab_auto_buy'));
  assert.equal(profile.labLevels.lab_auto_buy, 1);

  profile.bestWaveByWorld[0] = 10;
  // tickLabQueue advanced monotonic clock by 5 min (300_000ms), so t0+60m yields 55 min offline
  const off = computeOfflineSouls(profile, t0 + 3600_000);
  assert.equal(off.elapsedMin, 55);
  assert.ok(off.souls > 80);

  // Daily Quest + S1 Free 15-Tier Season Pass (Tier 8 unlocks Sun Citadel Spire Skin; Tier 15 unlocks Void Sovereign!)
  profile.dailyQuests[0].progress = profile.dailyQuests[0].target;
  assert.equal(claimDailyQuest(profile, 'q_slay').ok, true);
  profile.seasonXp = 2100;
  assert.equal(claimSeasonTier(profile, 8).ok, true);
  assert.ok(profile.unlockedSpireSkins.includes('sun_citadel'), 'Free S1 Tier 8 must unlock Sun Citadel Spire Skin');
  assert.equal(claimSeasonTier(profile, 15).ok, true);
  assert.ok(profile.unlockedSkins.includes('void_sovereign'), 'Free S1 Tier 15 must unlock Void Sovereign Mage Skin');

  // Spire Skin bonuses take effect on run start
  assert.equal(buyOrEquipSkin(profile, 'solar_archmage').ok, true);
  assert.equal(buyOrEquipSpireSkin(profile, 'sun_citadel').ok, true);
  const m = new MageTowerModel();
  m.startRun(profile, 0, makeDetRng(1010));
  assert.ok(m.gold >= 58, 'Sun Citadel Spire Skin must grant +30 starting gold');
  assert.equal(buyOrEquipSpireSkin(profile, 'glacier_bastion').ok, true);
  m.startRun(profile, 0, makeDetRng(1010));
  assert.ok(m.shield > 0, 'Glacier Bastion Spire Skin must grant starting shield');
}

// ============================================================================
// 11. 10 Enemy Archetypes (Bomber, Priest Shield, Slime Split, Siege, Treasure Goblin)
// ============================================================================
{
  const rng = makeDetRng(1111);
  const profile = createDefaultMtProfile(1_700_000_000_000);
  const m = new MageTowerModel();
  m.startRun(profile, 0, rng);
  m.enemies.length = 0;

  // Slime splits into 2 child imps on death!
  const slime = makeTestEnemy({ id: 1101, kind: 'slime', x: 5.0, z: 0, hp: 10, maxHp: 100 });
  m.enemies.push(slime);
  m.manualSmiteCd = 0;
  m.castManualSmiteAt(5.0, 0, profile, rng);
  assert.equal(slime.alive, false);
  assert.ok(m.enemies.filter((e) => e.alive && e.isSplitChild).length >= 2, 'Slime must split into 2 children on death');

  // Treasure Goblin awards Gems on kill!
  m.enemies.length = 0;
  const gemsBefore = m.gemsEarned;
  const tre = makeTestEnemy({ id: 1102, kind: 'treasure', x: 5.0, z: 0, hp: 10, maxHp: 100, lifeRemaining: 10 });
  m.enemies.push(tre);
  m.manualSmiteCd = 0;
  m.castManualSmiteAt(5.0, 0, profile, rng);
  assert.ok(m.gemsEarned > gemsBefore, 'Killing Treasure Goblin must drop Gems');

  // Priest shields nearby ally!
  m.enemies.length = 0;
  const ally = makeTestEnemy({ id: 1103, kind: 'goblin', x: 5.5, z: 0, hp: 200, maxHp: 200, shieldHp: 0 });
  const priest = makeTestEnemy({ id: 1104, kind: 'priest', x: 6.2, z: 0, hp: 200, maxHp: 200, specialTimer: 0.01, attackRange: 7.0 });
  m.enemies.push(ally, priest);
  m.shootCooldown = 99;
  m.step(MT_FIXED_DT, profile, rng);
  assert.ok(ally.shieldHp > 0, 'Priest must grant temporary shield to nearby allies');

  // Siege fires ranged projectile from afar!
  m.enemies.length = 0;
  m.projectiles.length = 0;
  const siege = makeTestEnemy({ id: 1105, kind: 'siege', x: 9.0, z: 0, attackRange: 9.5, attackTimer: 0.005 });
  m.enemies.push(siege);
  m.step(MT_FIXED_DT, profile, rng);
  assert.ok(m.projectiles.some((p) => p.fromEnemy), 'Siege catapult must launch ranged enemy projectile');
}

// ============================================================================
// 12. 4 World Hazards & 4 Boss Archetypes (Sandstorm, Frost Cryo Armor, Void Obelisk)
// ============================================================================
{
  const rng = makeDetRng(1212);
  const profile = createDefaultMtProfile(1_700_000_000_000);
  profile.bestWaveByWorld = [20, 20, 20, 20];

  // World 2 Sandstorm reduces range by 20%, tapping crystal dispels storm!
  const m2 = new MageTowerModel();
  m2.startRun(profile, 1, rng);
  const baseRange = m2.stats.range;
  m2.hazardCooldownTimer = 0.01;
  m2.step(MT_FIXED_DT, profile, rng);
  assert.ok(m2.hazardActiveTimer > 0, 'World 2 Sandstorm should activate');
  assert.ok(m2.stats.range < baseRange * 0.85, 'Sandstorm must reduce tower range by ~20%');
  const sandCrystal = m2.crystals[0];
  assert.ok(sandCrystal, 'Sandstorm spawns a dispellable crystal');
  m2.manualSmiteCd = 0;
  m2.castManualSmiteAt(sandCrystal.x, sandCrystal.z, profile, rng);
  assert.equal(m2.hazardActiveTimer, 0, 'Shattering Sandstorm crystal must dispel storm immediately');

  // World 3 Frost Titan Cryo Armor melts under Sky Meteor / Burn!
  const m3 = new MageTowerModel();
  m3.startRun(profile, 2, rng);
  m3.enemies.length = 0;
  const frostBoss = makeTestEnemy({
    id: 1203,
    kind: 'boss',
    bossArchetype: 'frost_titan',
    x: 4.5,
    z: 0,
    hp: 20000,
    maxHp: 20000,
    bossCryoArmor: 100,
  });
  m3.enemies.push(frostBoss);
  m3.ultMeteorCd = 0;
  m3.castUltMeteor(rng);
  assert.ok(frostBoss.bossCryoArmor < 100, 'Sky Meteor fire must melt Frost Titan Cryo Armor');

  // World 4 Void Weaver Shield Obelisk grants DR and shattering it deals backlash!
  const m4 = new MageTowerModel();
  m4.startRun(profile, 3, rng);
  m4.enemies.length = 0;
  m4.crystals.length = 0;
  const voidBoss = makeTestEnemy({
    id: 1204,
    kind: 'boss',
    bossArchetype: 'void_weaver',
    x: 5.5,
    z: 0,
    hp: 10000,
    maxHp: 10000,
    specialTimer: 0.01,
  });
  m4.enemies.push(voidBoss);
  m4.step(MT_FIXED_DT, profile, rng);
  const obelisk = m4.crystals.find((c) => c.kind === 'obelisk');
  assert.ok(obelisk, 'Void Weaver Boss must summon Void Shield Obelisk');
  const bossHpBeforeShatter = voidBoss.hp;
  m4.manualSmiteCd = 0;
  m4.castManualSmiteAt(obelisk.x, obelisk.z, profile, rng);
  assert.ok(voidBoss.hp < bossHpBeforeShatter, 'Shattering Void Obelisk must deal backlash damage to Void Weaver');
}

// ============================================================================
// 13. 6 Super-Weapon Evolutions & Auto-Buy AI Engine
// ============================================================================
{
  const rng = makeDetRng(1313);
  const profile = createDefaultMtProfile(1_700_000_000_000);
  profile.skillLevels.flame_ring = 2;
  profile.labLevels.lab_auto_buy = 2;
  profile.autoBuyEnabled = true;
  profile.autoBuyPreset = 'dps';

  const m = new MageTowerModel();
  m.startRun(profile, 0, rng);
  m.wave = 5;
  m.boonStacks.boon_solar_flare = 1;
  m.pendingBoons = [MT_BOONS.find((b) => b.id === 'boon_inferno_ring')];
  assert.equal(m.chooseBoon('boon_inferno_ring', rng), true);
  assert.ok(m.evolutions.includes('evo_solar_corona'), '2 Flame boons + Flame Ring skill at Wave >= 5 must awaken Solar Corona Evolution!');

  // Auto-Buy AI automatically spends Gold on upgrades
  m.gold = 300;
  const bought0 = m.upgradesBoughtRun;
  for (let i = 0; i < 120; i++) m.step(MT_FIXED_DT, profile, rng);
  assert.ok(m.upgradesBoughtRun > bought0, 'Auto-Buy AI must automatically buy upgrades when unlocked & enabled');
}

// ============================================================================
// 14. Daily Seed Challenge Determinism & Boss Rush 4-Boss Victory
// ============================================================================
{
  const p1 = createDefaultMtProfile(1_700_000_000_000);
  const p2 = createDefaultMtProfile(1_700_000_000_000);
  const mA = new MageTowerModel();
  const mB = new MageTowerModel();
  mA.startRun(p1, 0, Math.random, { mode: 'daily', dailySeed: 20261208 });
  mB.startRun(p2, 0, Math.random, { mode: 'daily', dailySeed: 20261208 });
  for (let i = 0; i < 60 * 12; i++) {
    mA.step(MT_FIXED_DT, p1, Math.random);
    mB.step(MT_FIXED_DT, p2, Math.random);
  }
  assert.equal(mA.gold, mB.gold, 'Daily Seed Challenge must be 100% deterministic across runs');
  assert.equal(mA.enemiesSlain, mB.enemiesSlain);

  // Boss Rush: overpowered mage clears all 4 bosses -> victory=true!
  const pRush = createDefaultMtProfile(1_700_000_000_000);
  for (const w of MT_WORKSHOP) pRush.workshopLevels[w.id] = 20;
  for (const s of MT_SKILLS) pRush.skillLevels[s.id] = 5;
  const mRush = new MageTowerModel();
  const rRng = makeDetRng(1414);
  mRush.startRun(pRush, 0, rRng, { mode: 'boss_rush' });
  mRush.upgradeLevels.damage = 40;
  mRush.upgradeLevels.atkSpeed = 25;
  mRush.upgradeLevels.critChance = 20;
  mRush.upgradeLevels.maxHp = 20;
  mRush.upgradeLevels.defensePct = 15;
  mRush.markStatsDirty();
  mRush.hp = mRush.stats.maxHp;
  for (let tick = 0; tick < 60 * 180; tick++) {
    mRush.step(MT_FIXED_DT, pRush, rRng);
    if (mRush.pendingBoons.length > 0) mRush.chooseBoon(mRush.pendingBoons[0].id, rRng);
    if (mRush.ultMeteorCd <= 0) mRush.castUltMeteor(rRng);
    if (mRush.ultFrostCd <= 0) mRush.castUltFrost();
    const ob = mRush.crystals.find((c) => c.kind === 'obelisk');
    if (ob && mRush.manualSmiteCd <= 0) mRush.castManualSmiteAt(ob.x, ob.z, pRush, rRng);
    if (mRush.runOver) break;
  }
  assert.equal(mRush.runOver, true);
  assert.equal(mRush.summary?.victory, true, 'Clearing all 4 Boss Rush stages must set victory=true');
  assert.equal(mRush.bossesSlain, 4, 'Boss Rush must defeat all 4 World Bosses');
  assert.ok(pRush.achievements.includes('boss_rush_clear'), 'Boss Rush clear must grant achievement');
}

// ============================================================================
// 15. Last-Stand Guts, Voluntary Revive & Daily IAA Frequency Caps
// ============================================================================
{
  const rng = makeDetRng(909);
  const t0 = 1_700_000_000_000;
  const profile = createDefaultMtProfile(t0);
  const m = new MageTowerModel();
  m.startRun(profile, 0, rng);
  m.wave = 3;
  m.enemies.push(
    makeTestEnemy({ id: 9999, kind: 'boss', x: 1.8, z: 0, hp: 999999, maxHp: 999999, damage: 99999, attackRange: 3.0, attackCd: 0.2, attackTimer: 0.01 })
  );

  for (let i = 0; i < 10; i++) m.step(MT_FIXED_DT, profile, rng);
  assert.equal(m.gutsUsedCount, 1, 'Guts must save from first fatal blow');
  assert.ok(m.gutsCooldown > 40);
  assert.ok(m.hp >= 1);

  m.gutsInvulnTimer = 0;
  m.enemies[0].x = 1.8;
  m.enemies[0].vx = 0;
  m.enemies[0].attackTimer = 0.01;
  m.step(MT_FIXED_DT, profile, rng);
  assert.equal(m.awaitingRevive, true);
  assert.equal(m.reviveWithShield(rng), true);
  assert.equal(m.hp, m.maxHp);
  assert.ok(m.shield > 0);
  assert.equal(m.reviveUsed, true);

  // Daily IAA Ad Frequency Caps
  const cap = MT_AD_DAILY_CAPS.lab_speedup;
  assert.equal(getAdRemainingToday(profile, 'lab_speedup', t0), cap);
  for (let i = 0; i < cap; i++) assert.equal(consumeAdQuota(profile, 'lab_speedup', t0), true);
  assert.equal(getAdRemainingToday(profile, 'lab_speedup', t0), 0);
  assert.equal(consumeAdQuota(profile, 'lab_speedup', t0), false, 'Daily IAA cap must block excess ads');
  // Next day resets cap cleanly
  const nextDay = t0 + 86_400_000;
  assert.equal(getAdRemainingToday(profile, 'lab_speedup', nextDay), cap);
}

// ============================================================================
// 16. Active Tactical Suite: Shrines, Guard Break, 4Hz Silent Burn, Thermal Shatter & Stress
// ============================================================================
{
  const rng = makeDetRng(8848);
  const profile = createDefaultMtProfile(1_700_000_000_000);
  profile.skillLevels.flame_ring = 2;
  profile.skillLevels.frost_dome = 2;
  profile.skillLevels.sky_meteor = 2;
  profile.skillLevels.chain_nova = 2;
  const m = new MageTowerModel();
  m.startRun(profile, 0, rng);

  assert.equal(m.targetPriority, 'closest');
  assert.equal(m.cycleTargetPriority(), 'strongest');
  m.setTargetPriority('boss');
  assert.equal(m.targetPriority, 'boss');

  const crystal = m.spawnFieldCrystal(rng);
  m.ultMeteorCd = 10;
  m.ultFrostCd = 10;
  const goldBefore = m.gold;
  const res = m.castManualSmiteAt(crystal.x, crystal.z, profile, rng);
  assert.equal(res.hitCrystal, true);
  assert.ok(m.gold > goldBefore);
  assert.ok(m.ultMeteorCd <= 5.6 && m.ultFrostCd <= 5.6);
  assert.ok(m.overdriveTimer >= 5.0);

  // 4Hz silent burn tick must NOT pin flashTimer/hitSquash
  m.enemies.length = 0;
  const bTarget = makeTestEnemy({ id: 9901, kind: 'golem', x: 6.5, z: 0, hp: 4000, maxHp: 4000, burnTimer: 2.0 });
  m.enemies.push(bTarget);
  m.shootCooldown = 99;
  for (let i = 0; i < 20; i++) m.step(MT_FIXED_DT, profile, rng);
  assert.ok(bTarget.hp < 4000, '4Hz burn cadence must deal DoT damage');
  assert.equal(bTarget.flashTimer, 0, 'Silent burn ticks must NOT bleach enemy flashTimer');
  assert.equal(bTarget.hitSquash, 0, 'Silent burn ticks must NOT pin enemy hitSquash');

  // 2x Tap-Smite cracks Boss Slam windup guard + Thermal Shatter on chilled target
  m.enemies.length = 0;
  const boss = makeTestEnemy({
    id: 9902,
    kind: 'boss',
    bossArchetype: 'behemoth',
    x: 2.5,
    z: 0,
    hp: 9000,
    maxHp: 9000,
    bossSlamCounter: 3,
    bossSlamWindup: 0.8,
  });
  m.enemies.push(boss);
  m.manualSmiteCd = 0;
  m.castManualSmiteAt(2.5, 0, profile, rng);
  m.manualSmiteCd = 0;
  m.castManualSmiteAt(2.5, 0, profile, rng);
  assert.equal(boss.bossSlamWindup, 0, '2x Tap-Smite must crack Boss Slam windup guard');

  boss.chillTimer = 3.0;
  m.ultMeteorCd = 0;
  m.events.length = 0;
  assert.equal(m.castUltMeteor(rng), true);
  assert.ok(m.events.some((ev) => ev.type === 'shatter'), 'Meteor hitting chilled target must trigger Thermal Shatter');

  // Non-mutating next-level preview & valid share record code
  const curLv = m.upgradeLevels.damage;
  assert.notEqual(m.formatUpgradeValue('damage'), m.formatUpgradeNextValue('damage', 1));
  assert.equal(m.upgradeLevels.damage, curLv);
  const sum = m.finishRun(profile);
  assert.match(sum.recordCode, /^AS-(W\d+|D|BR)-V\d+-B\d+-(SS|S|A|B)$/);
}

console.log('[test-mage-tower] ALL 16 COMMERCIAL VERIFICATION, P0 REGRESSION & BALANCE SUITES PASSED (0 failures)!');
