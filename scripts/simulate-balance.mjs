#!/usr/bin/env node
/**
 * 25-Run Active Incremental Balance & Pacing Simulator for all 3 LayaAir games.
 * Simulates Runs 1..25 + 5-Stage Boss TTK + Prestige Ascension using each game's
 * real pure-TS SkillTreeModel, configs, and wave/boss generators.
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
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'three-in-one-sim-'));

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

function estimateEffectiveDps(gameId, stats) {
  const critAvg = 1 + stats.critChance * (stats.critMultiplier - 1);
  const aoeFactor = 1 + stats.aoeRadius / 150;
  const focusAvg = 1.18; // Typical player mixes drag & focus hold/burst
  if (gameId === 'ink-sword') {
    const swords = Math.min(24, stats.autoCount);
    const swordDps = swords * (stats.damage * (stats.flags.has('double_slash') ? 1.42 : 1)) * Math.min(4.8, stats.autoSpeed * 0.65);
    const auraDps = stats.damage * 0.58 * stats.attackRate * 2.2;
    return (swordDps + auraDps) * critAvg * aoeFactor * focusAvg;
  }
  if (gameId === 'core-mining') {
    const drones = Math.min(18, stats.autoCount);
    const droneDps = drones * stats.damage * Math.min(4.2, stats.autoSpeed * 0.85);
    const ringDps = stats.damage * 0.85 * stats.attackRate * (1.8 + stats.auraRadius / 65);
    return (droneDps + ringDps) * critAvg * aoeFactor * focusAvg;
  }
  // neon-arc
  const beams = Math.min(8, stats.autoCount);
  const chains = Math.min(16, Math.max(1, stats.chainCount));
  const chainEffective = 1 + (chains - 1) * 0.68;
  return beams * chainEffective * stats.damage * stats.attackRate * critAvg * aoeFactor * focusAvg;
}

function simulateRunHarvest(gameId, stats, runNumber, genWave) {
  const duration = stats.runDurationBonus + (gameId === 'core-mining' ? 26 : 24) + stats.comboExtendSec * 12;
  const dps = estimateEffectiveDps(gameId, stats);
  let damageBudget = dps * duration * 0.72; // 72% uptime accounting for cursor travel
  let earnedP = 0;
  let earnedS = 0;
  let earnedR = 0;
  let broken = 0;

  for (let wave = 0; wave < 12 && damageBudget > 0; wave++) {
    const targets = genWave(stats, runNumber, wave);
    for (const t of targets) {
      if (damageBudget <= 0) break;
      if (damageBudget >= t.hp) {
        damageBudget -= t.hp;
        broken++;
        earnedP += t.primaryValue * stats.dropMultiplier;
        earnedS += t.secondaryValue * stats.dropMultiplier;
        earnedR += t.rareChance * 0.85; // Expected rare drops
      } else {
        damageBudget = 0;
      }
    }
  }

  // Account for mid/late In-Run random event bonus (~+18% primary/secondary, +0.4 rare)
  const eventMult = stats.flags.has('rich_events') ? 1.26 : 1.16;
  return {
    duration,
    dps,
    broken,
    earnedP: Math.round(earnedP * eventMult),
    earnedS: Math.round(earnedS * eventMult),
    earnedR: Math.round(earnedR + (runNumber >= 2 ? 0.55 : 0.2)),
  };
}

function estimateBossTtk(gameId, stats, bossSpec) {
  const dps = estimateEffectiveDps(gameId, stats) * 0.65; // Single-target / sub-node concentration
  const shieldCount = bossSpec.talismanCount ?? bossSpec.armorCount ?? bossSpec.relayCount ?? 4;
  const shieldUnitHp = bossSpec.talismanHp ?? bossSpec.armorHp ?? bossSpec.relayHp ?? 120;
  const coreHp = bossSpec.coreMaxHp ?? bossSpec.motherMaxHp ?? 550;
  const pierce =
    stats.flags.has('boss_pierce') || stats.flags.has('armor_pierce') || stats.flags.has('tether_pierce')
      ? 1.4
      : 1.0;
  const totalHp = shieldCount * shieldUnitHp + coreHp;
  return totalHp / Math.max(1, dps * pierce);
}

try {
  const { SkillTreeModel } = await importTs('packages/incremental/models/SkillTreeModel.ts');
  const inkCfg = await importTs('projects/ink-sword/src/game/configs/InkSwordConfig.ts');
  const inkModel = await importTs('projects/ink-sword/src/game/models/InkSwordRunModel.ts');
  const mineCfg = await importTs('projects/core-mining/src/game/configs/CoreMiningConfig.ts');
  const mineModel = await importTs('projects/core-mining/src/game/models/CoreMiningRunModel.ts');
  const neonCfg = await importTs('projects/neon-arc/src/game/configs/NeonArcConfig.ts');
  const neonModel = await importTs('projects/neon-arc/src/game/models/NeonArcRunModel.ts');

  const suites = [
    {
      id: 'ink-sword',
      label: '题材 A · 飞剑破阵',
      nodes: inkCfg.INK_SWORD_SKILL_NODES,
      base: inkCfg.INK_SWORD_BASE_STATS,
      genWave: inkModel.InkSwordRunModel.generateFormation,
      genBoss: inkModel.InkSwordRunModel.createBaguaBoss,
    },
    {
      id: 'core-mining',
      label: '题材 B · 破核采矿',
      nodes: mineCfg.CORE_MINING_SKILL_NODES,
      base: mineCfg.CORE_MINING_BASE_STATS,
      genWave: mineModel.CoreMiningRunModel.generateHoneycombVein,
      genBoss: mineModel.CoreMiningRunModel.createPrismBoss,
    },
    {
      id: 'neon-arc',
      label: '题材 C · 连锁电弧',
      nodes: neonCfg.NEON_ARC_SKILL_NODES,
      base: neonCfg.NEON_ARC_BASE_STATS,
      genWave: neonModel.NeonArcRunModel.generateNetworkClusters,
      genBoss: neonModel.NeonArcRunModel.createMatrixBoss,
    },
  ];

  const checkpoints = [1, 3, 5, 10, 15, 20, 25];
  const failures = [];

  for (const s of suites) {
    console.log(`\n==================== ${s.label} (${s.nodes.length} nodes) ====================`);
    console.log('Run | Stage            | DPS     | Earned(P/S/R)      | Lvls | BossT | BossTTK');
    console.log('----+------------------+---------+--------------------+------+-------+--------');

    const tree = new SkillTreeModel(s.nodes, s.base);
    let run1Upgrades = 0;
    let firstBossClearRun = -1;
    let maxBossCleared = 0;

    for (let run = 1; run <= 25; run++) {
      tree.runCount = run;
      const stats = tree.computeStats();
      const bossSpec = s.genBoss(tree.bossTier);
      const runDur = s.base.baseRunDuration + stats.runDurationBonus;
      const bossTtk = estimateBossTtk(s.id, stats, bossSpec);

      let earnedP = 0;
      let earnedS = 0;
      let earnedR = 0;

      // If Boss is ready and beatable within 82% of run duration, challenge Boss!
      if (tree.isBossReady() && tree.bossTier <= 5 && bossTtk <= runDur * 0.82) {
        earnedP = Math.round(bossSpec.rewardPrimary * stats.dropMultiplier);
        earnedS = Math.round(bossSpec.rewardSecondary * stats.dropMultiplier);
        earnedR = bossSpec.rewardRare;
        tree.addRunRewards(earnedP, earnedS, earnedR);
        maxBossCleared = Math.max(maxBossCleared, tree.bossTier);
        if (firstBossClearRun < 0) firstBossClearRun = run;
        tree.bossTier += 1;
      } else {
        const res = simulateRunHarvest(s.id, stats, run, s.genWave);
        earnedP = res.earnedP;
        earnedS = res.earnedS;
        earnedR = res.earnedR;
        tree.addRunRewards(earnedP, earnedS, earnedR);
      }

      const bought = tree.buyAllAffordable();
      if (run === 1) run1Upgrades = bought.length;

      if (checkpoints.includes(run)) {
        const stLabel = tree.getStageLabel().slice(0, 16).padEnd(16);
        const dpsStr = Math.round(estimateEffectiveDps(s.id, tree.computeStats())).toString().padStart(7);
        const earnStr = `${earnedP}/${earnedS}/${earnedR}`.padEnd(18);
        const lvlsStr = String(tree.getTotalUpgradeLevels()).padStart(4);
        const btStr = `T${Math.min(5, tree.bossTier)}`.padStart(5);
        const ttkStr = `${bossTtk.toFixed(1)}s`;
        console.log(`${String(run).padStart(3)} | ${stLabel} | ${dpsStr} | ${earnStr} | ${lvlsStr} | ${btStr} | ${ttkStr}`);
      }
    }

    // Verify prestige readiness and permanent node purchase
    const prestigeReady = tree.canPrestige();
    const previewCores = tree.computePrestigeGain();
    console.log(
      `Summary: Run1 buys=${run1Upgrades}, FirstBossClear=Run#${firstBossClearRun}, MaxBoss=T${maxBossCleared}, PrestigeReady=${prestigeReady} (+${previewCores} cores)`
    );

    // Pacing KPI Assertions (matching document.md 4-stage curve!)
    if (run1Upgrades < 1 || run1Upgrades > 6) {
      failures.push(`${s.id}: Run 1 buys should be 1..6 (got ${run1Upgrades})`);
    }
    if (firstBossClearRun < 4 || firstBossClearRun > 15) {
      failures.push(`${s.id}: Boss T1 should fall in Runs 4-15 (got Run #${firstBossClearRun})`);
    }
    if (maxBossCleared < 2) {
      failures.push(`${s.id}: By Run 25 player should clear at least Boss T2 (got T${maxBossCleared})`);
    }
    if (!prestigeReady || previewCores < 3) {
      failures.push(`${s.id}: Prestige must be unlocked & rewarding by Run 25 (+${previewCores})`);
    }

    // Simulate Ascension + Permanent Prestige Node persistence!
    const gained = tree.ascend();
    const permNodes = s.nodes.filter((n) => n.permanent);
    assert.ok(permNodes.length >= 7, `${s.id}: must have 7+ permanent prestige nodes (got ${permNodes.length})`);
    assert.ok(tree.buy(permNodes[0].id), `${s.id}: should be able to buy permanent prestige node after ascending (+${gained})`);
    const permLvlBefore = tree.getLevel(permNodes[0].id);
    tree.bossTier = 2;
    tree.addRunRewards(8000, 2000, 10);
    tree.ascend();
    assert.equal(tree.getLevel(permNodes[0].id), permLvlBefore, `${s.id}: permanent prestige node MUST survive subsequent ascension`);
  }

  if (failures.length > 0) {
    console.error('\n[simulate-balance] KPI calibration needed:\n - ' + failures.join('\n - '));
    process.exit(1);
  }
  console.log('\n[simulate-balance] ALL 3 GAMES PASSED 25-RUN GOLDEN PACING & BOSS/PRESTIGE KPI CHECKS!');
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
