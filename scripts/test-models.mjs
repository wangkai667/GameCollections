#!/usr/bin/env node
/**
 * Headless Node unit & balance verification for pure-TS models and configs
 * across packages/framework, packages/incremental, and all 3 games.
 * Enforces AGENT.md iron law: models & configs must run with ZERO Laya runtime dependency.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const require = createRequire(import.meta.url);
const esbuild = require('/Applications/LayaAirIDE.app/Contents/Resources/node_modules/esbuild');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'three-in-one-test-'));

async function importTs(relPath) {
  const abs = path.join(ROOT, relPath);
  const outFile = path.join(tmpDir, relPath.replace(/[\\/]/g, '_') + '.mjs');
  await esbuild.build({
    entryPoints: [abs],
    outfile: outFile,
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'es2020',
  });
  return import(pathToFileURL(outFile).href);
}

try {
  // Confirm NO Laya global exists in Node!
  assert.equal(typeof globalThis.Laya, 'undefined', 'Pure TS model test must run without Laya global');

  const { SkillTreeModel } = await importTs('packages/incremental/models/SkillTreeModel.ts');
  const { MetaProgressModel, createStandardAchievements } = await importTs('packages/incremental/models/MetaProgressModel.ts');
  const {
    STANDARD_RUN_MUTATIONS,
    STANDARD_BOUNTIES,
    STANDARD_CHALLENGE_MODIFIERS,
    rollThreeMutations,
  } = await importTs('packages/incremental/models/GameplayDepthTypes.ts');
  const { SaveModel } = await importTs('packages/incremental/models/SaveModel.ts');
  const { TimeManager } = await importTs('packages/framework/core/TimeManager.ts');
  const { EventBus } = await importTs('packages/framework/core/EventBus.ts');
  const { ObjectPool } = await importTs('packages/framework/pool/ObjectPool.ts');
  const { PlatformManager } = await importTs('packages/framework/platform/PlatformManager.ts');
  const { SteamAdapter } = await importTs('packages/framework/platform/adapters/SteamAdapter.ts');
  const { WebMockAdapter } = await importTs('packages/framework/platform/adapters/WebMockAdapter.ts');

  const inkCfg = await importTs('projects/ink-sword/src/game/configs/InkSwordConfig.ts');
  const inkModel = await importTs('projects/ink-sword/src/game/models/InkSwordRunModel.ts');
  const mineCfg = await importTs('projects/core-mining/src/game/configs/CoreMiningConfig.ts');
  const mineModel = await importTs('projects/core-mining/src/game/models/CoreMiningRunModel.ts');
  const neonCfg = await importTs('projects/neon-arc/src/game/configs/NeonArcConfig.ts');
  const neonModel = await importTs('projects/neon-arc/src/game/models/NeonArcRunModel.ts');

  // 1. Framework Core Checks
  const tm = new TimeManager();
  tm.triggerHitStop(0.1, 0.1);
  const step1 = tm.step(0.04);
  assert.ok(step1.dt < step1.unscaledDt, 'TimeManager hit-stop must slow dt');

  const bus = new EventBus();
  let received = 0;
  const off = bus.on('ping', (v) => { received += v; });
  bus.emit('ping', 42);
  off();
  bus.emit('ping', 100);
  assert.equal(received, 42, 'EventBus off() must unsubscribe cleanly');

  let spawns = 0;
  const pool = new ObjectPool(() => ({ onSpawn() { spawns++; }, onDespawn() {} }), 4, 10);
  const obj = pool.acquire();
  pool.release(obj);
  assert.equal(pool.freeCount, 4, 'ObjectPool must recycle cleanly');
  assert.equal(spawns, 1);

  // 2. Dual-Platform Decoupling Checks (IAA vs Steam)
  const iaaPlat = new PlatformManager(new WebMockAdapter('minigame-iaa'));
  const steamPlat = new PlatformManager(new SteamAdapter());
  assert.equal(iaaPlat.isIaaMode, true);
  assert.equal(steamPlat.isSteamMode, true);
  assert.equal(await steamPlat.requestRewardAd('run_double'), false, 'Steam mode must NEVER trigger reward ads');

  // 2.5 Gameplay Depth Checks (Mutations, Modifiers & Bounties)
  assert.ok(STANDARD_RUN_MUTATIONS.length >= 18, 'Must define at least 18 Roguelite mid-run mutations');
  assert.ok(STANDARD_CHALLENGE_MODIFIERS.length >= 4, 'Must define at least 4 stackable challenge modifiers');
  assert.ok(STANDARD_BOUNTIES.length >= 10, 'Must define at least 10 rotating bounties');
  const draft3 = rollThreeMutations(new Set(['mut_frenzy']), 4);
  assert.equal(draft3.length, 3, 'rollThreeMutations must return 3 distinct choices');
  assert.equal(new Set(draft3.map((m) => m.id)).size, 3, 'Draft mutation IDs must be unique');
  assert.ok(!draft3.some((m) => m.id === 'mut_frenzy'), 'Draft must exclude already picked mutations');

  // 3. Validate all 3 Games' Skill Trees, Zones & Models (DAG integrity, purchase, stat scaling, snapshot, prestige)
  const gameSuites = [
    {
      id: 'ink-sword',
      nodes: inkCfg.INK_SWORD_SKILL_NODES,
      base: inkCfg.INK_SWORD_BASE_STATS,
      zones: inkCfg.INK_SWORD_ZONES,
      checkWorld: (stats) => {
        const wave = inkModel.InkSwordRunModel.generateFormation(stats, 1, 0);
        assert.ok(wave.length >= 8, 'Ink Sword wave 1 should spawn blocks');
        const highZoneWave = inkModel.InkSwordRunModel.generateFormation(stats, 4, 0, 18, 18, 0.25);
        assert.ok(highZoneWave.some((b) => b.hp > wave[0].hp * 5), 'High Zone should scale Ink Sword HP');
        const boss = inkModel.InkSwordRunModel.createBaguaBoss(1);
        assert.equal(boss.talismanCount, 4, 'Bagua Boss must have 4 vermilion talisman nodes');
      },
    },
    {
      id: 'core-mining',
      nodes: mineCfg.CORE_MINING_SKILL_NODES,
      base: mineCfg.CORE_MINING_BASE_STATS,
      zones: mineCfg.CORE_MINING_ZONES,
      checkWorld: (stats) => {
        const vein = mineModel.CoreMiningRunModel.generateHoneycombVein(stats, 1, 0);
        assert.ok(vein.some((h) => h.kind === 'crimson'), 'Core Mining vein must have central crimson core');
        const highZoneVein = mineModel.CoreMiningRunModel.generateHoneycombVein(stats, 4, 0, 18, 18, 0.25);
        assert.ok(highZoneVein.some((h) => h.hp > vein[0].hp * 5), 'High Zone should scale Core Mining HP');
        const boss = mineModel.CoreMiningRunModel.createPrismBoss(1);
        assert.equal(boss.armorCount, 6, 'Prism Boss must have 6 hexagonal armor plates');
      },
    },
    {
      id: 'neon-arc',
      nodes: neonCfg.NEON_ARC_SKILL_NODES,
      base: neonCfg.NEON_ARC_BASE_STATS,
      zones: neonCfg.NEON_ARC_ZONES,
      checkWorld: (stats) => {
        const early = neonModel.NeonArcRunModel.generateNetworkClusters(stats, 1, 0);
        assert.equal(early.length, 16, 'Neon Arc early stage 1 should spawn ~16 restrained nodes');
        const highZoneNet = neonModel.NeonArcRunModel.generateNetworkClusters(stats, 4, 0, 18, 18, 0.25);
        assert.ok(highZoneNet.some((n) => n.hp > early[0].hp * 5), 'High Zone should scale Neon Arc HP');
        const boss = neonModel.NeonArcRunModel.createMatrixBoss(1);
        assert.equal(boss.relayCount, 3, 'Matrix Boss must have 3 outer relay towers');
      },
    },
  ];

  for (const suite of gameSuites) {
    assert.equal(suite.zones.length, 8, `${suite.id}: must define 8 unlockable Zones`);
    for (let zi = 0; zi < suite.zones.length; zi++) {
      assert.equal(suite.zones[zi].index, zi, `${suite.id}: zone index mismatch`);
      assert.equal(suite.zones[zi].unlockBossTier, zi, `${suite.id}: zone unlockBossTier mismatch`);
      if (zi > 0) {
        assert.ok(suite.zones[zi].rewardMult > suite.zones[zi - 1].rewardMult, `${suite.id}: zone rewardMult must increase`);
      }
    }
    assert.ok(suite.nodes.length >= 52, `${suite.id}: must have expanded 52+ node 5-ring + prestige skill tree`);
    const ids = new Set(suite.nodes.map((n) => n.id));
    for (const n of suite.nodes) {
      for (const pid of n.parents) {
        assert.ok(ids.has(pid), `${suite.id}: missing parent "${pid}" on node "${n.id}"`);
      }
    }

    const tree = new SkillTreeModel(suite.nodes, suite.base);
    const initialStats = tree.computeStats();
    suite.checkWorld(initialStats);

    // Grant resources and buy tier-1 upgrades across all 4 quadrants
    tree.addRunRewards(5000, 1200, 20);
    let purchased = 0;
    for (let pass = 0; pass < 4; pass++) {
      for (const n of suite.nodes) {
        if (tree.buy(n.id)) purchased++;
      }
    }
    assert.ok(purchased >= 12, `${suite.id}: should be able to climb skill tree smoothly (bought ${purchased})`);

    const upgradedStats = tree.computeStats();
    assert.ok(upgradedStats.damage > initialStats.damage, `${suite.id}: damage must scale up`);
    assert.ok(upgradedStats.magnetRadius > initialStats.magnetRadius, `${suite.id}: magnet must scale up`);

    // Snapshot roundtrip
    const snap = tree.toSnapshot();
    const restored = new SkillTreeModel(suite.nodes, suite.base);
    restored.loadSnapshot(snap);
    assert.equal(restored.getTotalUpgradeLevels(), tree.getTotalUpgradeLevels(), `${suite.id}: save roundtrip mismatch`);

    // Prestige flow
    tree.bossTier = 2;
    assert.equal(tree.canPrestige(), true, `${suite.id}: should allow prestige after clearing Boss`);
    const gained = tree.ascend();
    assert.ok(gained >= 1, `${suite.id}: prestige must award permanent cores`);
    const afterPrestigeStats = tree.computeStats();
    assert.ok(afterPrestigeStats.prestigeMultiplier > 1, `${suite.id}: prestige must grant permanent multiplier`);

    // Verify MetaProgressModel (Achievements +3%/ea, Relics, SaveModel Base64 Export/Import)
    const relics =
      suite.id === 'ink-sword'
        ? inkCfg.INK_SWORD_RELICS
        : suite.id === 'core-mining'
        ? mineCfg.CORE_MINING_RELICS
        : neonCfg.NEON_ARC_RELICS;
    assert.equal(relics.length, 8, `${suite.id}: must define 8 selectable build relics`);
    const meta = new MetaProgressModel(createStandardAchievements(suite.id), relics);
    assert.equal(meta.achievements.length, 20, `${suite.id}: must define 20 achievements`);
    meta.endlessMode = true;
    meta.recordRun(600000, 12000, 160, 8, 8);
    meta.recordPrestige();
    meta.recordPrestige();
    meta.recordPrestige();
    const unlockedAchs = meta.evaluateAchievements(85);
    assert.ok(unlockedAchs.length >= 18, `${suite.id}: high stats should unlock 18+ achievements (got ${unlockedAchs.length})`);
    assert.ok(meta.codexMasteryMultiplier > 1.25, `${suite.id}: codex must grant permanent mastery bonus`);
    assert.ok(meta.achievementBonusMultiplier > 1.5, `${suite.id}: achievements + codex must grant strong permanent bonus`);
    assert.equal(meta.equipRelic(relics[2].id, 35), true, `${suite.id}: should equip Boss-unlocked relic`);

    const statsWithMeta = tree.computeStats(meta);
    assert.ok(statsWithMeta.damage > afterPrestigeStats.damage, `${suite.id}: achievement + relic must boost damage`);

    meta.selectedZoneIndex = 6;
    meta.bountyIndex = 3;
    meta.bountiesCompleted = 3;
    meta.toggleModifier('mod_elites');
    assert.ok(meta.getActiveModifierEffect().rewardMult > 1.5, `${suite.id}: modifier must boost reward multiplier`);

    const saveModel = new SaveModel(suite.id, iaaPlat);
    const code = saveModel.exportSaveCode(tree, meta);
    const freshTree = new SkillTreeModel(suite.nodes, suite.base);
    const freshMeta = new MetaProgressModel(createStandardAchievements(suite.id), relics);
    assert.equal(saveModel.importSaveCode(code, freshTree, freshMeta), true, `${suite.id}: Base64 save import must succeed`);
    assert.equal(freshMeta.equippedRelicId, relics[2].id, `${suite.id}: imported save must preserve equipped relic`);
    assert.equal(freshMeta.unlockedAchievements.size, meta.unlockedAchievements.size, `${suite.id}: imported save must preserve achievements`);
    assert.equal(freshMeta.selectedZoneIndex, 6, `${suite.id}: imported save must preserve selected zone`);
    assert.equal(freshMeta.bountiesCompleted, 3, `${suite.id}: imported save must preserve bounty progress`);
    assert.equal(freshMeta.activeModifiers.has('mod_elites'), true, `${suite.id}: imported save must preserve active challenge modifiers`);

    console.log(`[test-models] PASS: ${suite.id} (${suite.nodes.length} nodes, ${suite.zones.length} zones, ${relics.length} relics, ${unlockedAchs.length} achievements verified, +${gained} prestige cores)`);
  }

  console.log('[test-models] ALL PURE-TS FRAMEWORK & 3-GAME MODEL TESTS PASSED!');
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
