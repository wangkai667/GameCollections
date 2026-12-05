#!/usr/bin/env node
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

async function loadModule(relPath, tag) {
  const tmpFile = path.join(os.tmpdir(), `${tag}_${Date.now()}.mjs`);
  await esbuild.build({
    entryPoints: [path.join(ROOT, relPath)],
    outfile: tmpFile,
    bundle: true,
    format: 'esm',
    target: 'es2020',
  });
  const mod = await import(pathToFileURL(tmpFile).href);
  fs.rmSync(tmpFile, { force: true });
  return mod;
}

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, v),
};

console.log('[test-runway-2048] Testing JellyRunModel...');
const { JellyRunModel, format2048, JELLY_SKINS } = await loadModule('projects/wc-jelly-run/src/game/JellyRunModel.ts', 'jelly');
assert.equal(JELLY_SKINS.length, 4);
assert.equal(format2048(1024), '1024');
assert.equal(format2048(2048), '2K');
assert.equal(format2048(131072), '128K');
assert.equal(JellyRunModel.splitValue(1024), 512);
assert.equal(JellyRunModel.combineSplitValues(512, 512), 1024);

const jm = new JellyRunModel();
jm.runCash = 100;
const jp = jm.settleStageWin(2048, 5);
assert.ok(jp > 500 && jm.level === 2);
jm.coins = 500;
assert.equal(jm.buyOrEquipSkin('watermelon'), 'bought');
const jm2 = new JellyRunModel();
jm2.load();
assert.equal(jm2.equippedSkin, 'watermelon');
assert.equal(jm2.level, 2);

console.log('[test-runway-2048] Testing ManRunnerModel (Gates, Weapon Tiers, Weakpoint Crit & Hat Shop)...');
const { ManRunnerModel, applyGateOp, resolveWeaponTier, RUNNER_HATS } = await loadModule('projects/wc-man-runner/src/game/ManRunnerModel.ts', 'man');
assert.equal(RUNNER_HATS.length, 5);
assert.equal(resolveWeaponTier(64).tier, 'cannon');
assert.equal(resolveWeaponTier(512).tier, 'bazooka');
assert.equal(resolveWeaponTier(2048).tier, 'nuke');
assert.equal(applyGateOp(64, { op: 'mul', value: 4, label: '×4', isPositive: true }), 256);
assert.equal(applyGateOp(64, { op: 'div', value: 2, label: '÷2', isPositive: false }), 32);
assert.equal(applyGateOp(64, { op: 'add', value: 64, label: '+64', isPositive: true }), 128);

const mm = new ManRunnerModel();
assert.equal(mm.startPower, 2);
const bodyDmg = mm.calcShotDamage(1024, 'body');
const critDmg = mm.calcShotDamage(1024, 'weakpoint');
assert.ok(critDmg >= bodyDmg * 2.4, 'Weakpoint crit deals 2.5x damage');

mm.coins = 500;
mm.diamonds = 60;
assert.equal(mm.upgradeStartPower(), true);
assert.equal(mm.startPower, 4);
assert.equal(mm.upgradeCannon(), true);
assert.equal(mm.cannonLevel, 2);
assert.equal(mm.buyOrEquipHat('cowboy'), 'bought');
assert.equal(mm.critBonusMult, 3.0, 'Cowboy hat boosts weakpoint crit to 3.0x');

const mp = mm.settleBossResult(true, 2048);
assert.ok(mp > 200 && mm.island === 2 && mm.bestPower === 2048);

const mm2 = new ManRunnerModel();
mm2.load();
assert.equal(mm2.island, 2);
assert.equal(mm2.startLevel, 2);
assert.equal(mm2.cannonLevel, 2);
assert.equal(mm2.equippedHat, 'cowboy');

console.log('[test-runway-2048] ALL JELLY RUN 2048 & MAN RUNNER 2048 TESTS PASSED!');
