#!/usr/bin/env node
/**
 * Deterministic headless verification suite for 《星穹魔塔 / Arcane Spire: Idle Defense》 (`projects/sb-mage-tower`).
 * Verifies core combat math, 18 in-run upgrades, 3-column RPG Skill Tree, Rune Gacha & Enemy Balance,
 * real-time Lab Research + Assistant slot, Boss Phase 2 + Leaderboard, Roguelite 3-Choice Boons,
 * Last-Stand Guts cooldown, Voluntary TapTap IAA Revival & 2x Souls, and offline earnings.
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

const cfg = await loadTsModule('projects/sb-mage-tower/src/game/MageTowerConfig.ts', 'test_mt_cfg');
const mod = await loadTsModule('projects/sb-mage-tower/src/game/MageTowerModel.ts', 'test_mt_mod');

const {
  createDefaultMtProfile,
  canUpgradeSkill,
  getSkillSoulCost,
  isWorldUnlocked,
  MT_UPGRADES,
  MT_SKILLS,
  MT_RUNES,
  MT_LABS,
  MT_BOONS,
  MT_WORLDS,
} = cfg;

const {
  MageTowerModel,
  MT_FIXED_DT,
  upgradeSkillTreeNode,
  pullRunesGacha,
  toggleEquipRune,
  unlockNextRuneSlot,
  startLabResearch,
  tickLabQueue,
  unlockLabAssistant,
  claimDailyQuest,
  buyOrEquipSkin,
  computeOfflineSouls,
  buildBossLeaderboard,
} = mod;

// 1. Catalog Integrity Checks
assert.equal(MT_WORLDS.length, 4, 'Should define 4 biomes/worlds');
assert.equal(MT_UPGRADES.length, 18, 'Should define 18 in-run upgrades (6 per tab)');
assert.equal(MT_SKILLS.length, 12, 'Should define 12 skills across 3 columns');
assert.equal(MT_RUNES.length, 10, 'Should define 10 runes');
assert.equal(MT_LABS.length, 6, 'Should define 6 lab researches');
assert.equal(MT_BOONS.length, 12, 'Should define 12 roguelite boons');

// 2. Combat, Wave Clearing, Gold Upgrades, Auto-Skills & Roguelite Boons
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
  assert.ok(m.gold >= 24, 'Starting gold should be granted');
  assert.ok(m.orbs.length >= 2, 'Arcane Orbs skill should spawn rotating orbs');

  // Buy Attack & Utility upgrades in-run
  const prevDmg = m.stats.damage;
  const bought = m.buyUpgrade('damage', profile);
  assert.equal(bought, 1);
  assert.ok(m.stats.damage > prevDmg, 'Buying damage upgrade must increase derived damage');

  // Step combat forward across multiple waves using clamped fixed dt
  for (let i = 0; i < 60 * 35; i++) {
    m.step(MT_FIXED_DT, profile, rng);
    if (m.pendingBoons.length > 0) {
      assert.equal(m.pendingBoons.length, 3, 'Roguelite draft should present 3 boons');
      const roles = new Set(m.pendingBoons.map((b) => b.role));
      assert.equal(roles.size, 3, 'Draft must obey 1 amplify + 1 twist + 1 safety dealing rule');
      assert.equal(m.chooseBoon(m.pendingBoons[0].id), true);
    }
    if (m.gold >= 25) {
      m.buyUpgrade('damage', profile);
      m.buyUpgrade('atkSpeed', profile);
    }
  }
  assert.ok(m.enemiesSlain >= 10, `Expected active auto-combat kills, got ${m.enemiesSlain}`);
  assert.ok(m.totalGoldEarned > 40, 'Kills and waves should generate Gold');
  assert.ok(m.soulsEarned > 0, 'Kills/waves should earn persistent Souls');

  // Active Ultimates [Q] Meteor & [E] Frost Aegis
  assert.equal(m.castUltMeteor(rng), true, 'Q Meteor Storm should cast when off CD');
  assert.equal(m.castUltMeteor(rng), false, 'Q Meteor Storm must respect cooldown');
  const prevShield = m.shield;
  assert.equal(m.castUltFrost(), true, 'E Frost Aegis should cast and grant shield');
  assert.ok(m.shield > prevShield, 'Frost Aegis must grant shield HP');
}

// 3. Boss Spawn, Phase 2 Enrage, Boss Kill Gems & Leaderboard Ranking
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

  // Fast-forward directly into Wave 5 Boss spawn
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
  const board = buildBossLeaderboard(profile);
  assert.ok(board.some((r) => r.isPlayer && r.bossKills === profile.totalBossKills), 'Player should appear on Boss Leaderboard');

  // Voluntary TapTap IAA Double Souls is single-use idempotent
  const beforeSouls = profile.souls;
  const bonus = m.applyAdDoubleSouls(profile);
  assert.ok(bonus > 0 && profile.souls === beforeSouls + bonus);
  assert.equal(m.applyAdDoubleSouls(profile), 0, '2x Souls reward must not double-trigger');
  assert.equal(summary.doubledByAd, true);
}

// 4. 3-Column RPG Skill Tree Gates, Soul Bargaining Discount & World Unlocking
{
  const profile = createDefaultMtProfile(1_700_000_000_000);
  profile.souls = 1000;
  // Row 2 skill (arcane_orbs) requires tierGate = 3 points in attack branch
  assert.equal(canUpgradeSkill(profile, 'arcane_orbs').ok, false, 'Tier gate 3 should lock arcane_orbs initially');
  assert.equal(upgradeSkillTreeNode(profile, 'flame_ring').ok, true);
  assert.equal(upgradeSkillTreeNode(profile, 'sky_meteor').ok, true);
  assert.equal(canUpgradeSkill(profile, 'arcane_orbs').ok, true, '3 total attack points should unlock arcane_orbs');

  const costBeforeBargain = getSkillSoulCost(profile, 'arcane_orbs');
  profile.labLevels.lab_bargain = 4; // -20% discount
  const costAfterBargain = getSkillSoulCost(profile, 'arcane_orbs');
  assert.ok(costAfterBargain < costBeforeBargain, 'Soul Bargaining lab must reduce skill tree Soul cost');

  // World 2 unlocks once World 1 best wave reaches 8
  assert.equal(isWorldUnlocked(profile, 1), false);
  profile.bestWaveByWorld[0] = 8;
  assert.equal(isWorldUnlocked(profile, 1), true);
}

// 5. Rune Gacha, Duplicate Auto-Leveling, Slot Unlock & Enemy Balance Rune
{
  const rng = makeDetRng(777);
  const profile = createDefaultMtProfile(1_700_000_000_000);
  profile.gems = 600;

  const pull = pullRunesGacha(profile, 5, rng);
  assert.equal(pull.ok, true);
  assert.equal(pull.results.length, 5);

  const slotRes = unlockNextRuneSlot(profile);
  assert.equal(slotRes.ok, true);
  assert.equal(profile.unlockedRuneSlots, 4, 'Slot 4 should unlock for 120 Gems');

  // Enemy Balance Rune increases enemy count AND Gold/Soul multipliers
  const m = new MageTowerModel();
  m.startRun(profile, 0, rng);
  const baseGoldMult = m.stats.goldKillMult;
  profile.runeLevels.rune_enemy_balance = 2;
  profile.equippedRunes = ['rune_enemy_balance'];
  m.markStatsDirty();
  assert.equal(m.stats.enemyCountMult, 1.35);
  assert.ok(m.stats.goldKillMult > baseGoldMult * 1.6, 'Enemy Balance rune should significantly boost Gold yield');

  const unequip = toggleEquipRune(profile, 'rune_enemy_balance');
  assert.equal(unequip.ok, true);
  assert.equal(unequip.equipped, false);
}

// 6. Real-Time Lab Research Queue, Offline Catch-up, Assistant Slot, Quests & Skins
{
  const t0 = 1_700_000_000_000;
  const profile = createDefaultMtProfile(t0);
  profile.souls = 500;
  profile.gems = 300;

  assert.equal(startLabResearch(profile, 'lab_compound', t0).ok, true);
  assert.equal(startLabResearch(profile, 'lab_vault', t0).ok, false, 'Only 1 lab slot unlocked initially');

  assert.equal(unlockLabAssistant(profile).ok, true, 'Assistant should unlock 2nd parallel slot for 180 Gems');
  assert.equal(startLabResearch(profile, 'lab_vault', t0).ok, true, '2nd parallel lab research should now start');

  // Simulate 120 seconds offline -> both researches finish
  const done = tickLabQueue(profile, t0 + 120_000);
  assert.equal(done.length, 2);
  assert.equal(profile.labLevels.lab_compound, 1);
  assert.equal(profile.labLevels.lab_vault, 1);

  // Offline souls computation
  profile.bestWaveByWorld[0] = 10;
  const off = computeOfflineSouls(profile, t0 + 3600_000); // 60 mins offline
  assert.equal(off.elapsedMin, 60);
  assert.ok(off.souls > 100);

  // Daily Quest claiming & Skin purchase
  profile.dailyQuests[0].progress = profile.dailyQuests[0].target;
  const qRes = claimDailyQuest(profile, 'q_slay');
  assert.equal(qRes.ok, true);
  assert.ok(qRes.gems > 0);
  assert.equal(buyOrEquipSkin(profile, 'solar_archmage').ok, true);
  assert.equal(profile.equippedSkin, 'solar_archmage');
}

// 7. Last-Stand Guts Protection + Voluntary TapTap IAA Revival (anti-immortality check!)
{
  const rng = makeDetRng(909);
  const profile = createDefaultMtProfile(1_700_000_000_000);
  const m = new MageTowerModel();
  m.startRun(profile, 0, rng);
  m.wave = 3;
  // Spawn a super lethal boss right at tower edge
  m.enemies.push({
    id: 9999,
    kind: 'boss',
    x: 1.8,
    z: 0,
    prevX: 1.8,
    prevZ: 0,
    vx: 0,
    vz: 0,
    yawRad: -Math.PI * 0.5,
    hp: 999999,
    maxHp: 999999,
    speed: 1,
    damage: 99999,
    radius: 1.2,
    attackRange: 3.0,
    attackCd: 0.2,
    attackTimer: 0.01,
    attackWindup: 0,
    goldReward: 10,
    soulReward: 5,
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
  });

  // First fatal hit triggers Guts 1-HP protection + invuln + cooldown
  for (let i = 0; i < 10; i++) m.step(MT_FIXED_DT, profile, rng);
  assert.equal(m.gutsUsedCount, 1, 'Guts must save from first fatal blow');
  assert.ok(m.gutsCooldown > 40, 'Guts must enter long cooldown (no immortality bug)');
  assert.ok(m.hp >= 1);

  // Move boss back after invuln expires -> second fatal blow triggers Voluntary Revival prompt
  m.gutsInvulnTimer = 0;
  m.enemies[0].x = 1.8;
  m.enemies[0].vx = 0;
  m.enemies[0].attackTimer = 0.01;
  m.step(MT_FIXED_DT, profile, rng);
  assert.equal(m.awaitingRevive, true, 'Second fatal blow should offer 1x TapTap voluntary revival');

  assert.equal(m.reviveWithShield(), true);
  assert.equal(m.hp, m.maxHp);
  assert.ok(m.shield > 0);
  assert.equal(m.reviveUsed, true);
}

// 8. Phase 6 Polish Suite: Boss Slam Counterplay, Grimoire Synergies, Next-Level Preview, Share Code & Multi-Wave Balance Stress Test
{
  const rng = makeDetRng(2026);
  const profile = createDefaultMtProfile(1_700_000_000_000);
  profile.skillLevels.flame_ring = 3;
  profile.skillLevels.frost_dome = 2;
  profile.skillLevels.arcane_orbs = 3;
  profile.skillLevels.sky_meteor = 3;
  profile.labLevels.lab_compound = 2;

  const m = new MageTowerModel();
  m.startRun(profile, 0, rng);

  // Grimoire Synergy activation (Flame + Frost = 冰火裂变)
  assert.ok(m.activeSynergyTags.some((t) => t.includes('冰火裂变')), 'Flame+Frost should activate Grimoire Synergy');

  // Non-mutating next-level upgrade preview
  const curLv = m.upgradeLevels.damage;
  const curDmgStr = m.formatUpgradeValue('damage');
  const nextDmgStr = m.formatUpgradeNextValue('damage', 1);
  assert.notEqual(curDmgStr, nextDmgStr, 'Next-level preview must differ from current stat');
  assert.equal(m.upgradeLevels.damage, curLv, 'Preview must never mutate upgradeLevels');

  // Boss Slam Counterplay: [E] Frost Ward interrupts bossSlamWindup!
  m.enemies.push({
    id: 8888,
    kind: 'boss',
    x: 2.0,
    z: 0,
    prevX: 2.0,
    prevZ: 0,
    vx: 0,
    vz: 0,
    yawRad: -Math.PI * 0.5,
    hp: 5000,
    maxHp: 5000,
    speed: 1,
    damage: 10,
    radius: 1.2,
    attackRange: 3.0,
    attackCd: 1.5,
    attackTimer: 0.5,
    attackWindup: 0.6,
    goldReward: 20,
    soulReward: 10,
    flashTimer: 0,
    hitSquash: 0,
    chillTimer: 0,
    burnTimer: 0,
    orbHitCd: 0,
    phase2: false,
    elite: false,
    bossSlamCounter: 3,
    bossSlamWindup: 0.65,
    alive: true,
    wobblePhase: 0,
  });
  m.ultFrostCd = 0;
  assert.equal(m.castUltFrost(), true);
  assert.equal(m.enemies[m.enemies.length - 1].bossSlamWindup, 0, '[E] Frost Ward must interrupt Boss Slam telegraph!');
  assert.ok(m.enemies[m.enemies.length - 1].chillTimer >= 4.5, 'Interrupted Boss should receive extended deep freeze');
  m.enemies.pop();

  // Wave 3 Mini-Elite Soul Burst spawn verification
  m.hitstopTimer = 0;
  m.wave = 3;
  m.waveTimer = 3.3;
  m.eliteSpawnedThisWave = false;
  m.step(MT_FIXED_DT, profile, rng);
  assert.equal(m.eliteSpawnedThisWave, true, 'Wave 3 should spawn a Mini-Elite Soul Burst Champion');
  assert.ok(m.enemies.some((e) => e.elite), 'At least one enemy should be flagged elite');

  // Long multi-wave economy & numerical stability stress check (zero NaN / Infinity)
  m.startRun(profile, 0, rng);
  for (let tick = 0; tick < 60 * 90; tick++) {
    m.step(MT_FIXED_DT, profile, rng);
    if (m.pendingBoons.length > 0) m.chooseBoon(m.pendingBoons[0].id);
    if (m.awaitingRevive) m.reviveWithShield();
    if (m.runOver) break;
    if (tick % 30 === 0 && m.gold >= 15) {
      const picks = ['damage', 'atkSpeed', 'maxHp', 'thorns', 'goldKill', 'interest'];
      m.buyUpgrade(picks[(tick / 30) % picks.length], profile);
    }
    assert.ok(Number.isFinite(m.hp) && Number.isFinite(m.gold) && Number.isFinite(m.stats.damage), 'All combat numbers must remain finite');
  }
  const sum = m.finishRun(profile);
  assert.match(sum.recordCode, /^AS-W\d+-V\d+-B\d+-(SS|S|A|B)$/, 'Summary must emit valid TapTap Share Record Code');
}

// 9. 100+ Fun Active Tactical Suite: Target Priority, Focus Lock, Manual Tap-Smite, 3D Mana Shrines, Overdrive & Deterministic RNG
{
  const rng = makeDetRng(8848);
  const profile = createDefaultMtProfile(1_700_000_000_000);
  const m = new MageTowerModel();
  m.startRun(profile, 0, rng);

  // Target Priority cycling & Focus Lock
  assert.equal(m.targetPriority, 'closest');
  assert.equal(m.cycleTargetPriority(), 'strongest');
  m.setTargetPriority('boss');
  assert.equal(m.targetPriority, 'boss');

  // Spawn an interactive 3D Arcane Mana Shrine and shatter it via manual tap
  const crystal = m.spawnFieldCrystal(rng);
  assert.equal(m.crystals.length, 1);
  m.ultMeteorCd = 10;
  m.ultFrostCd = 10;
  const goldBefore = m.gold;
  const res = m.castManualSmiteAt(crystal.x, crystal.z, profile, rng);
  assert.equal(res.hitCrystal, true, 'Tapping near a 3D Mana Shrine must shatter it');
  assert.equal(m.crystalsShatteredRun, 1);
  assert.ok(m.gold > goldBefore, 'Shattering a Mana Shrine must award instant Gold');
  assert.ok(m.ultMeteorCd <= 5.6 && m.ultFrostCd <= 5.6, 'Shattering a Mana Shrine must shave 4.5s off both Ultimate CDs');
  assert.ok(m.overdriveTimer >= 5.0, 'Shattering a Mana Shrine must ignite Arcane Overdrive Frenzy');

  // Manual Tap-Smite + Focus Lock on an enemy
  m.enemies.push({
    id: 7771,
    kind: 'golem',
    x: 4.5,
    z: 0,
    prevX: 4.5,
    prevZ: 0,
    vx: 0,
    vz: 0,
    yawRad: -Math.PI * 0.5,
    hp: 320,
    maxHp: 320,
    speed: 1.0,
    damage: 10,
    radius: 0.85,
    attackRange: 2.2,
    attackCd: 1.2,
    attackTimer: 1.0,
    attackWindup: 0,
    goldReward: 12,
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
  });
  const hpBefore = m.enemies[m.enemies.length - 1].hp;
  const smiteRes = m.castManualSmiteAt(4.5, 0, profile, rng);
  assert.equal(smiteRes.smote, true);
  assert.equal(smiteRes.focusedId, 7771, 'Tapping an enemy must lock Focus Target');
  assert.ok(m.enemies[m.enemies.length - 1].hp < hpBefore, 'Tap-Smite must deal instant spell damage');
  assert.ok(m.manualSmiteCd > 0.3, 'Tap-Smite must enter short cooldown');

  // Step forward so rolling liveDps updates cleanly
  for (let i = 0; i < 40; i++) m.step(MT_FIXED_DT, profile, rng);
  assert.ok(m.liveDps > 0, 'Rolling live DPS meter must track active combat DPS');

  // Deterministic RNG invariance (two identical seeded runs produce exact identical results)
  const pA = createDefaultMtProfile(1_700_000_000_000);
  const pB = createDefaultMtProfile(1_700_000_000_000);
  pA.skillLevels.sky_meteor = 2;
  pB.skillLevels.sky_meteor = 2;
  pA.skillLevels.frost_dome = 2;
  pB.skillLevels.frost_dome = 2;
  const rngA = makeDetRng(5555);
  const rngB = makeDetRng(5555);
  const mA = new MageTowerModel();
  const mB = new MageTowerModel();
  mA.startRun(pA, 0, rngA);
  mB.startRun(pB, 0, rngB);
  for (let i = 0; i < 60 * 15; i++) {
    mA.step(MT_FIXED_DT, pA, rngA);
    mB.step(MT_FIXED_DT, pB, rngB);
  }
  assert.equal(mA.gold, mB.gold, 'Deterministic seeded runs must yield identical Gold');
  assert.equal(mA.enemiesSlain, mB.enemiesSlain, 'Deterministic seeded runs must yield identical Kills');
  assert.equal(Math.round(mA.dmgFromSpells), Math.round(mB.dmgFromSpells), 'Deterministic seeded runs must yield identical Spell Damage');
}

// 10. 100x Fun Polish Suite: 4Hz Silent Burn, Thermal Shatter, Wave 2 Starter Boon & 2x Tap-Smite Boss Guard Break
{
  const rng = makeDetRng(8848);
  const profile = createDefaultMtProfile(1_700_000_000_000);
  profile.skillLevels.flame_ring = 2;
  profile.skillLevels.frost_dome = 2;
  profile.skillLevels.sky_meteor = 2;
  profile.skillLevels.chain_nova = 2;
  const m = new MageTowerModel();
  m.startRun(profile, 0, rng);

  // 4Hz silent burn tick must NOT pin flashTimer/hitSquash on burning enemies
  m.enemies.push({
    id: 9901, kind: 'golem', x: 6.5, z: 0, prevX: 6.5, prevZ: 0, vx: 0, vz: 0, yawRad: 0,
    hp: 4000, maxHp: 4000, speed: 0.2, damage: 5, radius: 0.7, attackRange: 2.0,
    attackCd: 1.5, attackTimer: 1.0, attackWindup: 0.4, goldReward: 10, soulReward: 2,
    flashTimer: 0, hitSquash: 0, chillTimer: 0, burnTimer: 2.0, orbHitCd: 0,
    phase2: false, elite: false, bossSlamCounter: 0, bossSlamWindup: 0, alive: true, wobblePhase: 0,
  });
  const bTarget = m.enemies[m.enemies.length - 1];
  const hp0 = bTarget.hp;
  for (let i = 0; i < 20; i++) m.step(MT_FIXED_DT, profile, rng);
  assert.ok(bTarget.hp < hp0, '4Hz burn cadence must deal DoT damage');
  assert.equal(bTarget.flashTimer, 0, 'Silent burn ticks must NOT bleach enemy flashTimer');
  assert.equal(bTarget.hitSquash, 0, 'Silent burn ticks must NOT pin enemy hitSquash');

  // 2x Tap-Smite cracks Boss Slam windup guard
  m.enemies.length = 0;
  m.enemies.push({
    id: 9902, kind: 'boss', x: 2.5, z: 0, prevX: 2.5, prevZ: 0, vx: 0, vz: 0, yawRad: 0,
    hp: 9000, maxHp: 9000, speed: 0.5, damage: 10, radius: 1.2, attackRange: 3.0,
    attackCd: 1.5, attackTimer: 1.0, attackWindup: 0.5, goldReward: 20, soulReward: 10,
    flashTimer: 0, hitSquash: 0, chillTimer: 0, burnTimer: 0, orbHitCd: 0,
    phase2: false, elite: false, bossSlamCounter: 3, bossSlamWindup: 0.8, alive: true, wobblePhase: 0,
  });
  m.manualSmiteCd = 0;
  m.castManualSmiteAt(2.5, 0, profile, rng);
  m.manualSmiteCd = 0;
  m.castManualSmiteAt(2.5, 0, profile, rng);
  assert.equal(m.enemies[0].bossSlamWindup, 0, '2x Tap-Smite must crack Boss Slam windup guard');

  // Thermal Shatter when Sky Meteor hits a chilled enemy
  m.enemies[0].chillTimer = 3.0;
  m.ultMeteorCd = 0;
  m.events.length = 0;
  assert.equal(m.castUltMeteor(rng), true);
  assert.ok(m.events.some((ev) => ev.type === 'shatter'), 'Meteor hitting chilled target must trigger Thermal Shatter event');
}

console.log('[test-mage-tower] ALL 10 DETERMINISTIC VERIFICATION & BALANCE STRESS SUITES PASSED (0 failures)!');
